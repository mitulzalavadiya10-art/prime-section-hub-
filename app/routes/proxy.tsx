import type { LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  let shop = url.searchParams.get("shop") || "";

  // Authenticate app proxy request if possible
  try {
    const { session } = await authenticate.public.appProxy(request);
    if (session?.shop) {
      shop = session.shop;
    }
  } catch (_) {
    // If HMAC validation fails or request is invalid, fail safely
  }

  const isDomainValid = /^[a-zA-Z0-9][a-zA-Z0-9-]*\.myshopify\.com$/.test(shop);
  const sectionId = url.searchParams.get("sectionId") || "";

  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "private, no-cache",
  };

  if (!shop || !isDomainValid || !sectionId) {
    return new Response(JSON.stringify({ purchased: false }), { headers });
  }

  try {
    const purchase = await (db as any).sectionPurchase.findFirst({
      where: { shop, sectionId, status: "active" },
    });
    return new Response(JSON.stringify({ purchased: !!purchase }), { headers });
  } catch {
    return new Response(JSON.stringify({ purchased: false }), { headers });
  }
};
