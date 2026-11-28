import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { Outlet, useLoaderData, useRouteError, useNavigation, isRouteErrorResponse, useRevalidator, useFetcher, useNavigate } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import AppErrorPage from "../components/AppErrorPage";

import { AppProvider as ShopifyAppProvider } from "@shopify/shopify-app-react-router/react";
import { lazy, Suspense, useState, useEffect, useRef } from "react";
import polarisStyles from "@shopify/polaris/build/esm/styles.css?url";
import { Page, Card, Button, Banner, BlockStack, InlineStack, Text, Box, Badge, AppProvider as PolarisAppProvider } from "@shopify/polaris";
import enTranslations from "@shopify/polaris/locales/en.json";
import deTranslations from "@shopify/polaris/locales/de.json";
import frTranslations from "@shopify/polaris/locales/fr.json";
import esTranslations from "@shopify/polaris/locales/es.json";
import itTranslations from "@shopify/polaris/locales/it.json";
import ptTranslations from "@shopify/polaris/locales/pt-PT.json";
import nlTranslations from "@shopify/polaris/locales/nl.json";
import { useTranslation } from "react-i18next";
import "../locales/i18n";
import { authenticate } from "../shopify.server";
import appLogo from "../assets/logo/prime-section-hub-logo.png";
import appLoadingLogo from "../assets/logo/prime-section-hub-logo-loading.png";
import db from "../db.server";
import { getCached, setCached } from "../utils/cache.server";

const POLARIS_LOCALES: Record<string, any> = {
  en: enTranslations,
  de: deTranslations,
  fr: frTranslations,
  es: esTranslations,
  it: itTranslations,
  pt: ptTranslations,
  nl: nlTranslations,
};

export const links = () => [{ rel: "stylesheet", href: polarisStyles }];

declare global {
  namespace JSX {
    interface IntrinsicElements {
      "s-app-nav": any;
      "s-link": any;
    }
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { admin, session } = await authenticate.admin(request);
    const shop = session.shop;

    const cacheKey = `app_layout_${shop}`;
    const cachedLayout = getCached<any>(cacheKey);
    if (cachedLayout) {
      return cachedLayout;
    }

    // Fetch existing shop subscription details
    const existingSub = await withTimeout(db.shopSubscription.findUnique({ where: { shop } }).catch(() => null), 3500, null);
    const isNewInstall = !existingSub;
    const appEnabled = existingSub?.appEnabled || false;

    // Sync merchant contact details in background if missing in DB (non-blocking for ultra-fast initial render)
    if (!existingSub?.merchantEmail) {
      void (async () => {
        try {
          const shopInfoRes = await admin.graphql(`
            query {
              shop {
                name
                email
              }
            }
          `);
          const shopInfoJson = (await shopInfoRes.json()) as any;
          const shopData = shopInfoJson?.data?.shop;
          if (shopData) {
            await db.shopSubscription.upsert({
              where: { shop },
              create: {
                shop,
                merchantEmail: shopData.email,
                merchantName: shopData.name,
                shopName: shopData.name,
              } as any,
              update: {
                merchantEmail: shopData.email,
                merchantName: shopData.name,
                shopName: shopData.name,
              },
            });
          }
        } catch (dbErr) {
          console.error("[app.tsx loader] Failed to sync merchant details in background:", dbErr);
        }
      })();
    }

    // Non-blocking sync of 7-day trial status & metafield
    void (async () => {
      try {
        const { syncShopTrialMetafield } = await import("../utils/trialHelper.server");
        await syncShopTrialMetafield(admin, shop);
      } catch (trialErr) {
        console.error("[app.tsx loader] Failed to sync trial metafield in background:", trialErr);
      }
    })();

    const { DEVELOPER_SHOPS } = await import("../subscription.server");
    const adminShopsEnv = process.env.ADMIN_SHOPS ? process.env.ADMIN_SHOPS.split(",") : [];
    const isAdmin = DEVELOPER_SHOPS.includes(shop) || adminShopsEnv.includes(shop);

    // Parallel DB lookups for push subscription and latest broadcast
    const [pushSub, rawBroadcast] = await Promise.all([
      (db as any).pushSubscription.findFirst({ where: { shop } }).catch(() => null),
      (db as any).latestBroadcast.findFirst({ orderBy: { createdAt: "desc" } }).catch(() => null),
    ]);

    const isPushSubscribed = !!pushSub;
    const latestBroadcast = rawBroadcast ? {
      id: rawBroadcast.id,
      title: rawBroadcast.title,
      body: rawBroadcast.body,
      url: rawBroadcast.url,
      timestamp: new Date(rawBroadcast.createdAt).getTime(),
    } : null;

    const result = {
      apiKey: process.env.SHOPIFY_API_KEY || "",
      isAdmin,
      isPushSubscribed,
      latestBroadcast,
      shop,
      isNewInstall,
      appEnabled,
      isInstagramReelsInstalled: false,
      serverError: null,
    };

    return setCached(cacheKey, result, 60000);
  } catch (err: any) {
    if (err instanceof Response) {
      throw err;
    }
    return {
      apiKey: process.env.SHOPIFY_API_KEY || "",
      isAdmin: false,
      isPushSubscribed: false,
      latestBroadcast: null,
      shop: "",
      isNewInstall: false,
      appEnabled: false,
      isInstagramReelsInstalled: false,
      serverError: {
        message: err.message || "Unknown error",
        stack: err.stack || ""
      }
    };
  }
};


const GROWTH_QUOTE_KEYS = [
  "app.growth_quote_1",
  "app.growth_quote_2",
  "app.growth_quote_3",
  "app.growth_quote_4",
  "app.growth_quote_5",
  "app.growth_quote_6",
] as const;

export const shouldRevalidate = ({ formMethod, actionResult }: any) => {
  if (formMethod && formMethod !== "GET") return true;
  if (actionResult) return true;
  return false;
};

export default function App() {
  const { apiKey, isAdmin, isPushSubscribed, latestBroadcast, shop, isNewInstall, appEnabled: initialAppEnabled, isInstagramReelsInstalled, serverError } = useLoaderData<typeof loader>();
  const navigation = useNavigation();
  const navigate = useNavigate();
  const isNavigating = navigation.state === "loading" || navigation.state === "submitting";
  const revalidator = useRevalidator();
  const fetcher = useFetcher();
  const [appEnabled, setAppEnabled] = useState(initialAppEnabled);
  const [quoteIndex, setQuoteIndex] = useState(0);
  const { t, i18n } = useTranslation();

  const currentLangCode = i18n.language ? i18n.language.split("-")[0] : "en";
  const activePolarisLocale = POLARIS_LOCALES[currentLangCode] || enTranslations;

  useEffect(() => {
    if (!isNavigating) return;
    setQuoteIndex(Math.floor(Math.random() * GROWTH_QUOTE_KEYS.length));
    const interval = setInterval(() => {
      setQuoteIndex((prev) => (prev + 1) % GROWTH_QUOTE_KEYS.length);
    }, 2200);
    return () => clearInterval(interval);
  }, [isNavigating]);

  useEffect(() => {
    setAppEnabled(initialAppEnabled);
  }, [initialAppEnabled]);

  // Save Shopify URL params to sessionStorage for top-level sidebar navigation fallback redirects
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      if (params.get("shop") && params.get("host")) {
        sessionStorage.setItem("shopify_search", window.location.search);
      }
    }
  }, [shop]);

  useEffect(() => {
    if (fetcher.data && (fetcher.data as any).success) {
      setAppEnabled(true);
      // Also revalidate to sync DB state so the enabled status persists across navigations
      revalidator.revalidate();
    }
  }, [fetcher.data]);

  // Revalidate on window focus only when app embed is not enabled yet and throttled to max once per 5 minutes
  const lastRevalidateRef = useRef(0);
  useEffect(() => {
    const handleFocus = () => {
      const now = Date.now();
      if (!appEnabled && now - lastRevalidateRef.current > 300000) {
        lastRevalidateRef.current = now;
        revalidator.revalidate();
      }
    };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [appEnabled]);

  // Listen for postMessage from subscription popup
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "PRIME_SECTION_HUB_PUSH_SUBSCRIBED") {
        localStorage.setItem("prime-section-hub_push_subscribed", "true");
        revalidator.revalidate();
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [revalidator]);

  // Trigger native notification if a new broadcast is received in global memory
  useEffect(() => {
    if (latestBroadcast && isPushSubscribed) {
      const lastShownId = localStorage.getItem("prime-section-hub_last_broadcast_id");
      if (lastShownId !== latestBroadcast.id) {
        localStorage.setItem("prime-section-hub_last_broadcast_id", latestBroadcast.id);
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification(latestBroadcast.title, {
            body: latestBroadcast.body,
          });
        }
      }
    }
  }, [latestBroadcast, isPushSubscribed]);

  // ── Tawk.to Live Human Support Chat ──────────────────────────────
  useEffect(() => {
    if (typeof window === "undefined" || !shop) return;

    (window as any).Tawk_API = (window as any).Tawk_API || {};
    (window as any).Tawk_LoadStart = new Date();

    // Auto-identify merchant so Mitul sees shop name in Tawk dashboard
    (window as any).Tawk_API.onLoad = function () {
      try {
        (window as any).Tawk_API.setAttributes(
          {
            name: shop,
            email: "",
            shop: shop,
          },
          function (_err: any) {}
        );
      } catch (_) {}
    };

    // Inject script only once
    if (!document.querySelector('script[src*="embed.tawk.to"]')) {
      const s1 = document.createElement("script");
      s1.async = true;
      s1.src = "https://embed.tawk.to/6a51c0c299e61d1d501ed3cd/1jt7lhu5n";
      s1.charset = "UTF-8";
      s1.setAttribute("crossorigin", "*");
      document.head.appendChild(s1);
    }
  }, [shop]);
  // ─────────────────────────────────────────────────────────────────

  if (serverError) {
    return (
      <AppErrorPage
        type="error"
        error={serverError}
        title={t("app.service_error_title")}
        message={serverError?.message || t("app.service_error_message")}
      />
    );
  }

  // Define URL to the shop's Shopify Admin theme customizer Context Apps section
  const blockHandle = "app-embed";
  const customizerUrl = `https://${shop}/admin/themes/current/editor?context=apps&activateAppId=${encodeURIComponent(`${apiKey}/${blockHandle}`)}`;

  return (
    <ShopifyAppProvider embedded apiKey={apiKey}>
      <PolarisAppProvider i18n={activePolarisLocale}>
        <style>{`
          @keyframes asFadeInOverlay {
            from { opacity: 0; transform: scale(0.96); }
            to { opacity: 1; transform: scale(1); }
          }
          @keyframes logo3DSpin {
            0% { transform: perspective(500px) rotateY(0deg); }
            50% { transform: perspective(500px) rotateY(180deg); }
            100% { transform: perspective(500px) rotateY(360deg); }
          }
          @keyframes quoteSlideFade {
            0% { opacity: 0; transform: translateY(10px) scale(0.96); }
            100% { opacity: 1; transform: translateY(0px) scale(1); }
          }
          .Polaris-Page {
            max-width: 100% !important;
            padding-left: 12px !important;
            padding-right: 12px !important;
          }
          .Polaris-Page__Content {
            max-width: 100% !important;
          }
        `}</style>

        {/* @ts-ignore */}
        <s-app-nav>
          {/* @ts-ignore */}
          <s-link href="/app/sections">{t("nav.explore")}</s-link>
          {/* @ts-ignore */}
          <s-link href="/app/homepage-templates">{t("nav.homepage_templates")}</s-link>
          {/* @ts-ignore */}
          <s-link href="/app/ai-studio">{t("nav.ai_studio")}</s-link>
          {/* @ts-ignore */}
          <s-link href="/app/grow">{t("nav.grow")}</s-link>
          {isInstagramReelsInstalled && (
            // @ts-ignore
            <s-link href="/app/instagram">{t("nav.instagram")}</s-link>
          )}
          {/* @ts-ignore */}
          <s-link href="/app/help">{t("nav.help")}</s-link>
          {isAdmin && (
            // @ts-ignore
            <s-link href="/app/admin">{t("nav.admin")}</s-link>
          )}
        </s-app-nav>

        <Suspense
          fallback={
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                minHeight: "65vh",
                gap: "16px",
              }}
            >
              <div
                style={{
                  width: 76,
                  height: 76,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  animation: "logo3DSpin 3.5s linear infinite",
                }}
              >
                <img
                  src={appLoadingLogo}
                  alt={t("app.logo_alt")}
                  style={{ width: "100%", height: "100%", objectFit: "contain", filter: "drop-shadow(0 4px 12px rgba(79, 70, 229, 0.35))" }}
                />
              </div>
              <Text as="p" variant="bodyMd" tone="subdued">
                {t("app.loading")}
              </Text>
            </div>
          }
        >
          <div
            style={{
              opacity: 1,
              minHeight: "100vh",
            }}
          >
            <Outlet context={{ isNewInstall }} />
          </div>
        </Suspense>
      </PolarisAppProvider>
    </ShopifyAppProvider>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  console.error("App Route ErrorBoundary caught error:", error);

  let type: "error" | "404" = "error";
  let message: string | undefined;

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      type = "404";
    } else {
      message = error.data?.message || error.statusText || `HTTP ${error.status} Error`;
    }
  } else if (error instanceof Error) {
    message = error.message;
  } else if (typeof error === "string") {
    message = error;
  }

  return <AppErrorPage type={type} error={error} message={message} />;
}

export const headers = (headersArgs: any) => {
  return boundary.headers(headersArgs);
};
