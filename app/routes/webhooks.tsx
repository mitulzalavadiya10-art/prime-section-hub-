import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { syncSectionMetafieldsForPlan } from "../subscription.server";
import { sendUninstallEmail } from "../services/email.server";

async function deleteAllShopData(shop: string) {
  const operations = [
    db.session.deleteMany({ where: { shop } }),
    db.installedSection.deleteMany({ where: { shop } }),
    db.savedSection.deleteMany({ where: { shop } }),
    (db as any).sectionPurchase.deleteMany({ where: { shop } }),
    (db as any).shopSubscription.deleteMany({ where: { shop } }),
    (db as any).generatedCopy?.deleteMany?.({ where: { shop } }),
    (db as any).pushSubscription?.deleteMany?.({ where: { shop } }),
    (db as any).sectionVote?.deleteMany?.({ where: { shop } }),
    (db as any).storeShowcase?.deleteMany?.({ where: { shop } }),
    (db as any).customSectionRequest?.deleteMany?.({ where: { shop } }),
    (db as any).customStoreEnquiry?.deleteMany?.({ where: { shop } }),
  ].filter(Boolean);

  const results = await Promise.allSettled(operations);
  const rejected = results.filter((r) => r.status === "rejected");
  if (rejected.length > 0) {
    console.warn(`[webhooks.tsx deleteAllShopData] ${rejected.length} delete operations failed for ${shop}`);
  }
}

async function processWebhook({
  topic,
  shop,
  session,
  admin,
  payload,
}: {
  topic: string;
  shop: string;
  session?: any;
  admin?: any;
  payload: any;
}) {
  try {
    switch (topic) {
      case "APP_UNINSTALLED": {
        // 1. Send uninstall email to merchant
        try {
          const shopDetails = await (db as any).shopSubscription.findUnique({
            where: { shop },
          });

          const email = shopDetails?.merchantEmail || (payload as any)?.email;
          const ownerName = shopDetails?.merchantName || (payload as any)?.shop_owner || "there";
          const shopName = shopDetails?.shopName || (payload as any)?.name || shop;

          if (email) {
            await sendUninstallEmail({
              email,
              ownerName,
              shopName,
            }).catch((err) => {
              console.error("[webhooks.tsx APP_UNINSTALLED] Failed to send email:", err);
            });
          }
        } catch (err) {
          console.error("[webhooks.tsx APP_UNINSTALLED] Error fetching merchant details:", err);
        }

        // 2. Hard delete all shop data
        try {
          await deleteAllShopData(shop);
        } catch (err) {
          console.error("[webhooks.tsx APP_UNINSTALLED] DB cleanup error:", err);
        }
        break;
      }

      case "APP_SUBSCRIPTIONS_UPDATE": {
        // Prime Section Hub is 100% Free Forever — never revoke installed sections on legacy subscription updates.
        if (admin) {
          await syncSectionMetafieldsForPlan(shop, admin, "all_access");
        }
        break;
      }

      case "CUSTOMERS_DATA_REQUEST":
      case "CUSTOMERS_REDACT":
        // Compliance: No customer personal data stored in DB
        break;

      case "SHOP_REDACT":
        // GDPR Compliance: Purge all shop data
        try {
          await deleteAllShopData(shop);
        } catch (err) {
          console.error("[webhooks.tsx SHOP_REDACT] DB cleanup error:", err);
        }
        break;

      default:
        console.warn(`[webhooks.tsx] Unhandled webhook topic received: ${topic}`);
        break;
    }
  } catch (err) {
    console.error(`[webhooks.tsx] Error processing webhook topic ${topic} for ${shop}:`, err);
  }
}

export const loader = async () => {
  return new Response("Webhook endpoint active", { status: 200 });
};

export const action = async ({ request, context }: ActionFunctionArgs) => {
  let webhookContext: any;
  try {
    webhookContext = await authenticate.webhook(request);
  } catch (error) {
    if (error instanceof Response) {
      throw error;
    }
    console.error("[webhooks.tsx] Webhook authentication error:", error);
    return new Response("Unauthorized", { status: 401 });
  }

  const { topic, shop, session, admin, payload } = webhookContext;

  // Process work in background without delaying HTTP response to Shopify
  const backgroundWork = processWebhook({ topic, shop, session, admin, payload }).catch((err) => {
    console.error(`[webhooks.tsx] Uncaught background error for ${topic} (${shop}):`, err);
  });

  if (typeof (context as any)?.waitUntil === "function") {
    (context as any).waitUntil(backgroundWork);
  } else if (typeof (globalThis as any).waitUntil === "function") {
    (globalThis as any).waitUntil(backgroundWork);
  }

  // Return immediate 200 OK (< 100ms) to satisfy Shopify's 5-second timeout window
  return new Response("OK", { status: 200 });
};
