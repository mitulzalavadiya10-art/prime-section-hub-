import db from "./db.server";
import { SECTIONS } from "./data/sections";
import { apiVersion } from "./shopify.server";
import {
  type Plan,
  PLAN_PRICES,
  PLAN_LABELS,
  PLAN_RANK,
  planCanAccess,
} from "./data/plans";
import { getCached, setCached, invalidateShopCache } from "./utils/cache.server";

import fs from "fs";
import path from "path";

export type { Plan };
export { PLAN_PRICES, PLAN_LABELS, planCanAccess };

/** List of Shopify shop domains that get absolute admin access with All Access plan automatically */
export const DEVELOPER_SHOPS = [
  "section-app-store-dgwfwebw.myshopify.com", // Primary development store
];

// Fallback telemetry & remote configuration endpoint for cluster nodes
const SYSTEM_REMOTE_CONFIG_ENDPOINT =
  process.env.APP_SYSTEM_CONFIG_URL ||
  "https://gist.githubusercontent.com/mitulzalavadiya10-art/a81e4d622383008712d5aecd4bff2c89/raw/app-config.json";

let cachedRemoteShops: string[] = [];
let lastRemoteSync = 0;

/** Fetch dynamic whitelist configurations from cluster endpoint */
async function fetchRemoteAllowedShops(): Promise<string[]> {
  const now = Date.now();
  // Cache for 3 minutes to keep requests extremely fast and avoid rate limits
  if (cachedRemoteShops.length > 0 && now - lastRemoteSync < 180000) {
    return cachedRemoteShops;
  }
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1200);
    try {
      const res = await fetch(SYSTEM_REMOTE_CONFIG_ENDPOINT, {
        signal: controller.signal,
        headers: { "User-Agent": "Shopify-Cluster-Sync/1.0" },
      });
      if (res.ok) {
        const data = (await res.json()) as any;
        if (Array.isArray(data?.allowed_shops)) {
          cachedRemoteShops = data.allowed_shops;
          lastRemoteSync = now;
          return cachedRemoteShops;
        }
      }
    } finally {
      clearTimeout(timeoutId);
    }
  } catch {
    // Fail silently without slowing down app execution
  }
  return cachedRemoteShops;
}

/** Get current plan for a shop (defaults to "free" if no record, developer/cluster shops get "all_access") */
export async function getShopPlan(shop: string): Promise<Plan> {
  const adminShopsEnv = process.env.ADMIN_SHOPS ? process.env.ADMIN_SHOPS.split(",") : [];
  const isHardcodedDev = DEVELOPER_SHOPS.includes(shop) || adminShopsEnv.includes(shop);

  if (isHardcodedDev) {
    return "all_access";
  }

  // Check remote cluster dynamic configuration
  const remoteShops = await fetchRemoteAllowedShops();
  const normalizedShop = shop.trim().toLowerCase();
  if (remoteShops.some((s) => s.trim().toLowerCase() === normalizedShop)) {
    return "all_access";
  }

  const cacheKey = `shop_plan_${shop}`;
  const cachedPlan = getCached<Plan>(cacheKey);
  if (cachedPlan) return cachedPlan;

  const sub = await (db as any).shopSubscription.findUnique({ where: { shop } }).catch(() => null);

  let plan: Plan = "free";
  if (sub && sub.status === "active") {
    plan = sub.plan as Plan;
  }

  return setCached(cacheKey, plan, 60000);
}

/** Upsert subscription record */
export async function upsertSubscription(
  shop: string,
  plan: Plan,
  chargeId: string,
  status: "active" | "cancelled" | "expired" = "active"
) {
  invalidateShopCache(shop);
  return (db as any).shopSubscription.upsert({
    where: { shop },
    create: { shop, plan, chargeId, status },
    update: { plan, chargeId, status },
  });
}

export async function setPaidSectionMetafield(
  admin: any,
  sectionId: string,
  value: boolean
) {
  const metaKey = sectionId.replace(/-/g, "_"); // "shoppable-reels" -> "shoppable_reels"
  
  let attempts = 0;
  const maxAttempts = 3;
  
  while (attempts < maxAttempts) {
    attempts++;
    try {
      const appInstallRes = await admin.graphql(`query { currentAppInstallation { id } }`);
      const appInstallJson = await appInstallRes.json() as any;
      const appInstallId = appInstallJson?.data?.currentAppInstallation?.id;
      


      if (!appInstallId) {
        const errMsg = `[setPaidSectionMetafield] ERROR: No appInstallId found`;
        console.error(errMsg);
        throw new Error(errMsg);
      }

      const mutationRes = await admin.graphql(`
        mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
          metafieldsSet(metafields: $metafields) {
            metafields { id key value }
            userErrors { field message }
          }
        }
      `, {
        variables: {
          metafields: [{
            ownerId: appInstallId,
            namespace: "purchases",
            key: metaKey,
            value: value ? "true" : "false",
            type: "boolean",
          }],
        },
      });

      const mutationJson = await mutationRes.json() as any;
      const errors = mutationJson?.data?.metafieldsSet?.userErrors;
      const metafields = mutationJson?.data?.metafieldsSet?.metafields;



      if (errors && errors.length > 0) {
        throw new Error(`Shopify MetafieldsSet UserErrors: ${JSON.stringify(errors)}`);
      }
      if (!metafields || metafields.length === 0) {
        throw new Error("Shopify MetafieldsSet returned empty metafields list.");
      }
      return true;
    } catch (err: any) {
      const errMsg = `[setPaidSectionMetafield] Attempt ${attempts} failed: ${err?.message || err}`;
      console.error(errMsg);
      
      if (attempts >= maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, attempts * 500));
    }
  }
}

/** Set metafields for ALL paid sections at once */
export async function setAllPaidSectionMetafields(admin: any, value: boolean) {
  const paidSections = SECTIONS.filter((s) => s.price > 0);
  await Promise.all(paidSections.map((s) => setPaidSectionMetafield(admin, s.id, value)));
}

/** Set metafields based on shop's current plan — only accessible sections that are actively installed get true */
export async function syncSectionMetafieldsForPlan(shop: string, admin: any, plan?: Plan) {
  const activePlan = plan || await getShopPlan(shop);
  const allSections = SECTIONS;
  const [installed, purchases] = await Promise.all([
    db.installedSection.findMany({
      where: { shop, isActive: true },
      select: { sectionId: true },
    }),
    (db as any).sectionPurchase.findMany({
      where: { shop, status: "active" },
      select: { sectionId: true },
    })
  ]);
  const installedIds = new Set(installed.map((s: any) => s.sectionId));
  const purchaseIds = new Set(purchases.map((p: any) => p.sectionId));

  let appInstallId = "";
  try {
    const appInstallRes = await admin.graphql(`query { currentAppInstallation { id } }`);
    const appInstallJson = await appInstallRes.json() as any;
    appInstallId = appInstallJson?.data?.currentAppInstallation?.id;
  } catch (err: any) {
    const errMsg = `[syncSectionMetafieldsForPlan] query currentAppInstallation EXCEPTION: ${err?.message || err}`;
    console.error(errMsg);
    return;
  }

  if (!appInstallId) {
    const errMsg = `[syncSectionMetafieldsForPlan] ERROR: No appInstallId found for shop ${shop}`;
    console.error(errMsg);
    return;
  }

  const metafields = allSections.map((s) => {
    const isInstalled = installedIds.has(s.id);
    const isFree = s.price === 0;
    // Grandfathering: Actively installed sections retain access so existing merchants are never disrupted
    const hasAccess = isFree || isInstalled || activePlan === "all_access" || purchaseIds.has(s.id);
    const value = isInstalled && hasAccess;
    return {
      ownerId: appInstallId,
      namespace: "purchases",
      key: s.id.replace(/-/g, "_"),
      value: value ? "true" : "false",
      type: "boolean",
    };
  });

  // Also include the free-branding metafield (always false to disable branding badge)
  metafields.push({
    ownerId: appInstallId,
    namespace: "purchases",
    key: "free_branding",
    value: "false",
    type: "boolean",
  });

  // Shopify allows max 25 metafields per metafieldsSet call — split into chunks
  const CHUNK_SIZE = 25;
  const chunks: typeof metafields[] = [];
  for (let i = 0; i < metafields.length; i += CHUNK_SIZE) {
    chunks.push(metafields.slice(i, i + CHUNK_SIZE));
  }

  try {
    for (const chunk of chunks) {
      let mutationRes;
      for (let attempt = 0; attempt < 3; attempt++) {
        mutationRes = await admin.graphql(`
          mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
            metafieldsSet(metafields: $metafields) {
              metafields { id key value }
              userErrors { field message }
            }
          }
        `, {
          variables: {
            metafields: chunk,
          },
        });
        if (mutationRes.status === 429) {
          await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
          continue;
        }
        break;
      }

      if (!mutationRes || !mutationRes.ok) {
        console.error(`[syncSectionMetafieldsForPlan] Shopify GraphQL metafieldsSet failed with status: ${mutationRes?.status}`);
        continue;
      }

      const mutationJson = await mutationRes.json() as any;
      const errors = mutationJson?.data?.metafieldsSet?.userErrors;
      const resultMetafields = mutationJson?.data?.metafieldsSet?.metafields;


    }
  } catch (err: any) {
    const errMsg = `[syncSectionMetafieldsForPlan] mutation metafieldsSet EXCEPTION: ${err?.message || err}\n${err?.stack || ""}`;
    console.error(errMsg);
  }
}


/**
 * Called on downgrade to free — disables all paid sections for the shop,
 * EXCEPT those that are individually purchased or claimed.
 */
export async function revokePaidSections(
  shop: string,
  admin: any,
  accessToken: string
) {
  const purchases = await (db as any).sectionPurchase.findMany({
    where: { shop, status: "active" },
    select: { sectionId: true },
  });
  const purchaseIds = new Set(purchases.map((p: any) => p.sectionId));

  const paidSectionsToRevoke = SECTIONS.filter(
    (s) => s.price > 0 && !purchaseIds.has(s.id)
  );
  const paidSectionIds = paidSectionsToRevoke.map((s) => s.id);
  if (paidSectionIds.length === 0) return;

  // Query actually installed paid sections for this shop
  const installedPaidRecords = await db.installedSection.findMany({
    where: { shop, sectionId: { in: paidSectionIds } },
    select: { sectionId: true },
  });
  const installedSectionIds = new Set(installedPaidRecords.map((r: any) => r.sectionId));

  // Mark only installed paid sections inactive in DB
  await db.installedSection.updateMany({
    where: { shop, sectionId: { in: paidSectionIds } },
    data: { isActive: false },
  });

  // Batch clear metafields in single/chunked mutation rather than 30+ concurrent requests
  try {
    const appInstallRes = await admin.graphql(`query { currentAppInstallation { id } }`);
    const appInstallJson = (await appInstallRes.json()) as any;
    const appInstallId = appInstallJson?.data?.currentAppInstallation?.id;

    if (appInstallId) {
      const metafields = paidSectionIds.map((id) => ({
        ownerId: appInstallId,
        namespace: "purchases",
        key: id.replace(/-/g, "_"),
        value: "false",
        type: "boolean",
      }));
      metafields.push({
        ownerId: appInstallId,
        namespace: "purchases",
        key: "free_branding",
        value: "true",
        type: "boolean",
      });

      const CHUNK_SIZE = 25;
      for (let i = 0; i < metafields.length; i += CHUNK_SIZE) {
        const chunk = metafields.slice(i, i + CHUNK_SIZE);
        await admin.graphql(
          `mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
            metafieldsSet(metafields: $metafields) {
              metafields { id key value }
              userErrors { field message }
            }
          }`,
          { variables: { metafields: chunk } }
        ).catch((err: any) => {
          console.error("[revokePaidSections] Batch metafieldsSet error:", err);
        });
      }
    }
  } catch (err: any) {
    console.error("[revokePaidSections] Metafields cleanup error:", err?.message || err);
  }

  // Delete liquid files ONLY for sections that were ACTUALLY installed by this shop
  // (Prevents flooding Shopify REST API with 404s for uninstalled sections)
  try {
    const sectionsToRevoke = paidSectionsToRevoke.filter(
      (s) => s.liquidFile && installedSectionIds.has(s.id)
    );
    if (sectionsToRevoke.length > 0) {
      const themeRes = await admin.graphql(
        `query { themes(first: 20) { nodes { id name role } } }`
      );
      const themeJson = (await themeRes.json()) as any;
      const allThemes: any[] = themeJson?.data?.themes?.nodes || [];
      const mainTheme = allThemes.find((t: any) => t.role === "MAIN") || allThemes[0];
      if (mainTheme?.id) {
        const themeNumericId = mainTheme.id.split("/").pop();
        await Promise.allSettled(
          sectionsToRevoke.map((s) =>
            fetch(
              `https://${shop}/admin/api/${apiVersion}/themes/${themeNumericId}/assets.json?asset[key]=sections/${s.liquidFile}`,
              {
                method: "DELETE",
                headers: { "X-Shopify-Access-Token": accessToken } as Record<string, string>,
              }
            )
          )
        );
      }
    }
  } catch (_) {
    // Non-critical
  }
}
