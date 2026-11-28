import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  try {
    const { session } = await authenticate.admin(request);
    const shop = session.shop;
    const formData = await request.formData();
    const actionType = formData.get("actionType") as string;

    if (actionType === "enableApp") {
      // Use Prisma upsert instead of raw SQL to avoid column mismatch issues
      await db.shopSubscription.upsert({
        where: { shop },
        create: {
          shop,
          plan: "free",
          status: "active",
          appEnabled: true,
        },
        update: {
          appEnabled: true,
        },
      });
      return { success: true };
    }
    return { error: "Invalid action" };
  } catch (err: any) {
    console.error("app.enable-app error:", err);
    return { error: err.message || "Failed to enable app" };
  }
};
