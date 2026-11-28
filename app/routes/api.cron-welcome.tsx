// Trigger Vercel build redeployment
import { type LoaderFunctionArgs } from "react-router";
import db from "../db.server";
import { sendWelcomeEmail } from "../services/email.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  // Authorization header check to protect public cron endpoint
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return new Response(JSON.stringify({ error: "CRON_SECRET environment variable is not configured" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const authHeader = request.headers.get("authorization");
  const url = new URL(request.url);
  const isAuthorized =
    authHeader === `Bearer ${cronSecret}` ||
    request.headers.get("x-cron-secret") === cronSecret ||
    url.searchParams.get("secret") === cronSecret;

  if (!isAuthorized) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Query shops where:
  // - welcomeEmailSent is false
  // - install was at least 8 minutes ago (to reliably hit within the 10-minute window of install)
  const eightMinutesAgo = new Date(Date.now() - 8 * 60 * 1000);

  try {
    const pendingShops = await db.shopSubscription.findMany({
      where: {
        welcomeEmailSent: false,
        createdAt: {
          lte: eightMinutesAgo,
        },
        merchantEmail: {
          not: null,
        },
      },
    });

    // Logs removed

    const results = [];
    for (const shopRecord of pendingShops) {
      try {
        // Preparing to send
        const mailRes = await sendWelcomeEmail({
          email: shopRecord.merchantEmail!,
          ownerName: shopRecord.merchantName || "there",
          shopName: shopRecord.shopName || "your store",
        });
        // Send result handled

        if (mailRes.success) {
          await db.shopSubscription.update({
            where: { id: shopRecord.id },
            data: { welcomeEmailSent: true },
          });
          results.push({ shop: shopRecord.shop, status: "sent" });
        } else {
          results.push({ shop: shopRecord.shop, status: "failed", error: mailRes.error });
        }
      } catch (err: any) {
        console.error(`[Cron Welcome Email] Failed for shop ${shopRecord.shop}:`, err);
        results.push({ shop: shopRecord.shop, status: "error", error: err?.message || err });
      }
    }

    return new Response(JSON.stringify({ success: true, processed: results }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (globalErr: any) {
    console.error("[Cron Welcome Email] Global error in cron loader:", globalErr);
    return new Response(JSON.stringify({ success: false, error: globalErr?.message || globalErr }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
