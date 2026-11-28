// ============================================================
// Shopify embedded app index route router
// In Shopify Admin / inside iframe / internal nav -> redirects to /app
// Direct external web visitors / Vercel preview -> redirects to /auth/login
// ============================================================

import type { LoaderFunctionArgs } from "react-router";
import { redirect } from "react-router";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  const referer = request.headers.get("referer") || "";
  const secFetchDest = request.headers.get("sec-fetch-dest") || "";
  const host = request.headers.get("host") || url.host || "";

  // 1. Any query parameter from Shopify or router
  const hasParams =
    url.searchParams.has("shop") ||
    url.searchParams.has("host") ||
    url.searchParams.has("embedded") ||
    url.searchParams.has("hmac") ||
    url.searchParams.has("id_token") ||
    url.searchParams.has("session") ||
    url.searchParams.has("timestamp") ||
    url.searchParams.has("locale") ||
    url.searchParams.has("_data");

  // 2. Embedded inside iframe
  const isIframe = secFetchDest === "iframe";

  // 3. Referer is from Shopify Admin OR internal app navigation
  const isShopifyReferer =
    referer.includes("shopify.com") ||
    referer.includes("myshopify.com") ||
    referer.includes("admin.shopify.com");

  const isInternalReferer = host && referer.includes(host);

  // If ANY of these indicate Shopify, iframe, or internal app navigation -> Go to /app
  if (hasParams || isIframe || isShopifyReferer || isInternalReferer) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }

  // Pure standalone external visitor outside Shopify / Vercel preview -> Redirect to app login
  throw redirect("/auth/login");
};

export default function Index() {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `
          if (typeof window !== "undefined" && window.self !== window.top) {
            var search = window.location.search || sessionStorage.getItem("shopify_search") || "";
            window.location.replace("/app" + search);
          }
        `,
      }}
    />
  );
}



