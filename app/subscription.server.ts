import db from "./db.server";
import { SECTIONS } from "./data/sections";
import {
  type Plan,
  PLAN_PRICES,
  PLAN_LABELS,
  planCanAccess,
} from "./data/plans";
import { invalidateShopCache } from "./utils/cache.server";

export type { Plan };
export { PLAN_PRICES, PLAN_LABELS, planCanAccess };

/** List of Shopify shop domains with admin panel visibility */
export const DEVELOPER_SHOPS = [
  "prime-section-hub-dev.myshopify.com", // Primary development store
];

/** Get current plan for a shop — Prime Section Hub is 100% Free Forever, so all merchants get full access. */
export async function getShopPlan(_shop: string): Promise<Plan> {
  return "all_access";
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

/** Set metafields based on installed sections — all sections are free forever */
export async function syncSectionMetafieldsForPlan(shop: string, admin: any, _plan?: Plan) {
  const allSections = SECTIONS;
  const installed = await db.installedSection.findMany({
    where: { shop, isActive: true },
    select: { sectionId: true },
  });
  const installedIds = new Set(installed.map((s: any) => s.sectionId));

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
    return {
      ownerId: appInstallId,
      namespace: "purchases",
      key: s.id.replace(/-/g, "_"),
      value: isInstalled ? "true" : "false",
      type: "boolean",
    };
  });

  // Also include the free-branding metafield (always false — free forever without branding lock)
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

      await mutationRes.json();
    }
  } catch (err: any) {
    const errMsg = `[syncSectionMetafieldsForPlan] mutation metafieldsSet EXCEPTION: ${err?.message || err}\n${err?.stack || ""}`;
    console.error(errMsg);
  }
}


/**
 * No-op retained for webhook/legacy compatibility.
 * Prime Section Hub is 100% Free Forever — installed sections are never revoked.
 */
export async function revokePaidSections(
  _shop: string,
  _admin: any,
  _accessToken: string
) {
  return;
}
