import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { redirect, useLoaderData, useFetcher, useNavigate } from "react-router";
import { useState, useEffect, useRef } from "react";
import { authenticate } from "../shopify.server";

import { SECTIONS } from "../data/sections";
import {
  upsertSubscription,
  getShopPlan,
  revokePaidSections,
  syncSectionMetafieldsForPlan,
} from "../subscription.server";
import {
  planCanAccess,
  PLAN_PRICES,
  PLAN_LABELS,
  type Plan,
} from "../data/plans";
import db from "../db.server";
import { getCached, setCached } from "../utils/cache.server";
import { Page, Card, Button, Banner, BlockStack, Text, Badge, Frame, Toast } from "@shopify/polaris";
import { useTranslation } from "react-i18next";
import { useMemo } from "react";
import LanguageSwitcher from "../components/LanguageSwitcher";
import { translateSectionName } from "../utils/sectionI18n";

const RETURN_URL_PATH = "/app/billing";

// --- PLAN CONFIG ---------------------------------------------------------------
const PLANS: { id: Plan; name: string; price: number; description: string; highlight?: boolean }[] = [
  { id: "free",       name: "Free",       price: 0,   description: "Essential sections to get started" },
  { id: "starter",    name: "Starter",    price: 9,   description: "Remove footer branding & unlock basic features" },
  { id: "growth",     name: "Growth",     price: 18,  description: "Advanced animations, reels feeds & monthly claims", highlight: true },
  { id: "all_access",  name: "All Access", price: 100, description: "All premium sections, custom requests & dedicated support" },
];

const PLAN_UNLOCKS: Record<Plan, { label: string; premium?: boolean }[]> = {
  free: [
    { label: "Loved By Customers" },
    { label: "Trust Badges Bar" },
    { label: "FAQ Accordion" },
    { label: "Hero Split Banner" },
    { label: "Newsletter Signup" },
    { label: "Works with any Shopify 2.0 theme" },
  ],
  starter: [
    { label: "Remove footer branding badge" },
    { label: "Everything in Free" },
    { label: "Priority support" },
  ],
  growth: [
    { label: "Everything in Starter" },
    { label: "Collection Arch Slider", premium: true },
    { label: "Instagram Reels Feed", premium: true },
    { label: "Advanced animations" },
    { label: "Early access to new sections" },
  ],
  all_access: [
    { label: "Everything in Growth" },
    { label: "All current & future sections", premium: true },
    { label: "Custom section requests" },
    { label: "Dedicated support" },
  ],
};

const PLAN_STYLES: Record<Plan, { icon: string; tagBg: string; tagColor: string }> = {
  free:       { icon: "", tagBg: "#dcfce7", tagColor: "#166534" },
  starter:    { icon: "", tagBg: "#dbeafe", tagColor: "#1e40af" },
  growth:     { icon: "", tagBg: "#f3e8ff", tagColor: "#6d28d9" },
  all_access: { icon: "", tagBg: "#ffedd5", tagColor: "#9a3412" },
};

// --- ACTION --------------------------------------------------------------------
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const shop = session.shop;
  const accessToken = session.accessToken as string;
  const formData = await request.formData();
  const actionType = formData.get("actionType") as string;

  if (actionType === "subscribe") {
    const planId = formData.get("planId") as Plan;
    const plan = PLANS.find((p) => p.id === planId);
    if (!plan) return { error: "Invalid plan" };

    const returnTo = (formData.get("returnTo") as string) || RETURN_URL_PATH;

    // --- DEVELOPER BYPASS FOR TESTING ------------------------------------------
    // Set to true to bypass Shopify billing confirmation screens and switch instantly.
    // Automatically enabled for registered developer stores or in development mode.
    const { DEVELOPER_SHOPS } = await import("../subscription.server");
    const USE_DEV_BYPASS = DEVELOPER_SHOPS.includes(shop) || process.env.NODE_ENV !== "production";

    if (USE_DEV_BYPASS) {
      if (planId === "free") {
        const sub = await (db as any).shopSubscription.findUnique({ where: { shop } });
        if (sub?.chargeId && sub.chargeId !== "dev-bypass") {
          try {
            await admin.graphql(`
              mutation appSubscriptionCancel($id: ID!) {
                appSubscriptionCancel(id: $id) { appSubscription { id status } userErrors { field message } }
              }
            `, { variables: { id: sub.chargeId } });
          } catch (_) {}
        }
        await upsertSubscription(shop, "free", "dev-bypass", "cancelled");
        await revokePaidSections(shop, admin, accessToken);
        return { success: true, redirectUrl: `${returnTo}?plan_changed=1` };
      } else {
        await upsertSubscription(shop, planId, "dev-bypass", "active");
        await syncSectionMetafieldsForPlan(shop, admin, planId);
        return { success: true, redirectUrl: `${returnTo}?subscribed=1` };
      }
    }

    if (planId === "free") {
      const sub = await (db as any).shopSubscription.findUnique({ where: { shop } });
      if (sub?.chargeId && sub.chargeId !== "dev-bypass") {
        await admin.graphql(`
          mutation appSubscriptionCancel($id: ID!) {
            appSubscriptionCancel(id: $id) { appSubscription { id status } userErrors { field message } }
          }
        `, { variables: { id: sub.chargeId } });
      }
      await upsertSubscription(shop, "free", sub?.chargeId || "", "cancelled");
      await revokePaidSections(shop, admin, accessToken);
      return { success: true, redirectUrl: `${returnTo}?plan_changed=1` };
    }

    const hostHeader = request.headers.get("x-forwarded-host") || request.headers.get("host");
    const proto = request.headers.get("x-forwarded-proto") || "https";
    const headerOrigin = hostHeader ? `${proto}://${hostHeader}` : "";
    const appUrl = process.env.HOST || process.env.SHOPIFY_APP_URL || headerOrigin || "";
    const returnUrl = `${appUrl}${RETURN_URL_PATH}?plan_changed=1&plan_id=${planId}&return_to=${encodeURIComponent(returnTo)}`;

    // Check if store is a development store (test charges required by Shopify)
    let isTest = process.env.NODE_ENV !== "production" || process.env.TEST_CHARGES === "true";
    if (!isTest) {
      try {
        const shopRes = await admin.graphql(`query { shop { plan { partnerDevelopment } } }`);
        const shopData = await shopRes.json() as any;
        if (shopData?.data?.shop?.plan?.partnerDevelopment) {
          isTest = true;
        }
      } catch {
        // Fallback
      }
    }

    const res = await admin.graphql(`
      mutation appSubscriptionCreate($name: String!, $lineItems: [AppSubscriptionLineItemInput!]!, $returnUrl: URL!, $test: Boolean) {
        appSubscriptionCreate(name: $name, lineItems: $lineItems, returnUrl: $returnUrl, test: $test) {
          appSubscription { id status }
          confirmationUrl
          userErrors { field message }
        }
      }
    `, {
      variables: {
        name: PLAN_LABELS[planId],
        returnUrl,
        test: isTest,
        lineItems: [{ plan: { appRecurringPricingDetails: { price: { amount: plan.price, currencyCode: "USD" }, interval: "EVERY_30_DAYS" } } }],
      },
    });
    let json = await res.json() as any;
    let { confirmationUrl, userErrors } = json?.data?.appSubscriptionCreate || {};

    if (userErrors?.some((e: any) => e.message?.toLowerCase().includes("test") || e.message?.toLowerCase().includes("development store"))) {
      const retryRes = await admin.graphql(`
        mutation appSubscriptionCreate($name: String!, $lineItems: [AppSubscriptionLineItemInput!]!, $returnUrl: URL!, $test: Boolean) {
          appSubscriptionCreate(name: $name, lineItems: $lineItems, returnUrl: $returnUrl, test: $test) {
            appSubscription { id status }
            confirmationUrl
            userErrors { field message }
          }
        }
      `, {
        variables: {
          name: PLAN_LABELS[planId],
          returnUrl,
          test: true,
          lineItems: [{ plan: { appRecurringPricingDetails: { price: { amount: plan.price, currencyCode: "USD" }, interval: "EVERY_30_DAYS" } } }],
        },
      });
      json = await retryRes.json() as any;
      confirmationUrl = json?.data?.appSubscriptionCreate?.confirmationUrl;
      userErrors = json?.data?.appSubscriptionCreate?.userErrors;
    }

    if (userErrors?.length) return { error: userErrors[0].message };
    if (!confirmationUrl) return { error: "Could not create subscription" };
    return { success: true, confirmationUrl };
  }

  if (actionType === "purchase_section") {
    const sectionId = formData.get("sectionId") as string;
    const price = formData.get("price") as string;
    const sectionName = formData.get("sectionName") as string;
    if (!sectionId || !price) return { error: "Missing section details" };

    const { DEVELOPER_SHOPS } = await import("../subscription.server");
    const USE_DEV_BYPASS = DEVELOPER_SHOPS.includes(shop) || process.env.NODE_ENV !== "production";

    if (USE_DEV_BYPASS) {
      await db.sectionPurchase.upsert({
        where: { shop_sectionId: { shop, sectionId } },
        create: { shop, sectionId, chargeId: "dev-bypass-purchase", status: "active" },
        update: { chargeId: "dev-bypass-purchase", status: "active" },
      });
      
      const { setPaidSectionMetafield } = await import("../subscription.server");
      await setPaidSectionMetafield(admin, sectionId, true);

      return { success: true, purchased: true, sectionId, sectionName };
    }

    const hostHeader = request.headers.get("x-forwarded-host") || request.headers.get("host");
    const proto = request.headers.get("x-forwarded-proto") || "https";
    const headerOrigin = hostHeader ? `${proto}://${hostHeader}` : "";
    const appUrl = process.env.HOST || process.env.SHOPIFY_APP_URL || headerOrigin || "";
    const returnUrl = `${appUrl}${RETURN_URL_PATH}?one_time=1&section_id=${sectionId}`;

    let isTest = process.env.NODE_ENV !== "production" || process.env.TEST_CHARGES === "true";
    if (!isTest) {
      try {
        const shopRes = await admin.graphql(`query { shop { plan { partnerDevelopment } } }`);
        const shopData = await shopRes.json() as any;
        if (shopData?.data?.shop?.plan?.partnerDevelopment) {
          isTest = true;
        }
      } catch {
        // Fallback
      }
    }

    const res = await admin.graphql(`
      mutation appPurchaseOneTimeCreate($name: String!, $price: MoneyInput!, $returnUrl: URL!, $test: Boolean) {
        appPurchaseOneTimeCreate(name: $name, price: $price, returnUrl: $returnUrl, test: $test) {
          appPurchaseOneTime { id status }
          confirmationUrl
          userErrors { field message }
        }
      }
    `, {
      variables: {
        name: `Prime Section Hub - ${sectionName}`,
        price: { amount: parseFloat(price), currencyCode: "USD" },
        returnUrl,
        test: isTest,
      },
    });

    let json = await res.json() as any;
    let { confirmationUrl, userErrors } = json?.data?.appPurchaseOneTimeCreate || {};

    // Auto-retry with test: true if shopify rejected due to development store test requirements
    if (userErrors?.some((e: any) => e.message?.toLowerCase().includes("test") || e.message?.toLowerCase().includes("development store"))) {
      const retryRes = await admin.graphql(`
        mutation appPurchaseOneTimeCreate($name: String!, $price: MoneyInput!, $returnUrl: URL!, $test: Boolean) {
          appPurchaseOneTimeCreate(name: $name, price: $price, returnUrl: $returnUrl, test: $test) {
            appPurchaseOneTime { id status }
            confirmationUrl
            userErrors { field message }
          }
        }
      `, {
        variables: {
          name: `Prime Section Hub - ${sectionName}`,
          price: { amount: parseFloat(price), currencyCode: "USD" },
          returnUrl,
          test: true,
        },
      });
      json = await retryRes.json() as any;
      confirmationUrl = json?.data?.appPurchaseOneTimeCreate?.confirmationUrl;
      userErrors = json?.data?.appPurchaseOneTimeCreate?.userErrors;
    }

    if (userErrors?.length) return { error: userErrors[0].message };
    if (!confirmationUrl) return { error: "Could not create one-time purchase" };
    return { success: true, confirmationUrl };
  }

  return { error: "Invalid action" };
};

// --- LOADER --------------------------------------------------------------------
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const shop = session.shop;
  const url = new URL(request.url);
  const chargeId = url.searchParams.get("charge_id");
  const planIdFromUrl = url.searchParams.get("plan_id");

  const oneTime = url.searchParams.get("one_time");
  const sectionIdFromUrl = url.searchParams.get("section_id");

  const subscribeParam = url.searchParams.get("subscribe");
  if (subscribeParam === "1") {
    const { DEVELOPER_SHOPS } = await import("../subscription.server");
    const USE_DEV_BYPASS = DEVELOPER_SHOPS.includes(shop) || process.env.NODE_ENV !== "production";

    const returnTo = url.searchParams.get("return_to") || "/app/sections";

    if (USE_DEV_BYPASS) {
      await upsertSubscription(shop, "starter", "dev-bypass", "active");
      await syncSectionMetafieldsForPlan(shop, admin, "starter");
      return redirect(`${returnTo}?subscribed=1`);
    }

    const hostHeader = request.headers.get("x-forwarded-host") || request.headers.get("host");
    const proto = request.headers.get("x-forwarded-proto") || "https";
    const headerOrigin = hostHeader ? `${proto}://${hostHeader}` : "";
    const appUrl = process.env.HOST || process.env.SHOPIFY_APP_URL || headerOrigin || "";
    const returnUrl = `${appUrl}${RETURN_URL_PATH}?plan_changed=1&plan_id=starter&return_to=${encodeURIComponent(returnTo)}`;

    let isTest = process.env.NODE_ENV !== "production" || process.env.TEST_CHARGES === "true";
    if (!isTest) {
      try {
        const shopRes = await admin.graphql(`query { shop { plan { partnerDevelopment } } }`);
        const shopData = await shopRes.json() as any;
        if (shopData?.data?.shop?.plan?.partnerDevelopment) {
          isTest = true;
        }
      } catch {
        // Fallback
      }
    }

    const res = await admin.graphql(`
      mutation appSubscriptionCreate($name: String!, $lineItems: [AppSubscriptionLineItemInput!]!, $returnUrl: URL!, $test: Boolean) {
        appSubscriptionCreate(name: $name, lineItems: $lineItems, returnUrl: $returnUrl, test: $test) {
          appSubscription { id status }
          confirmationUrl
          userErrors { field message }
        }
      }
    `, {
      variables: {
        name: PLAN_LABELS["starter"],
        returnUrl,
        test: isTest,
        lineItems: [{ plan: { appRecurringPricingDetails: { price: { amount: 9.00, currencyCode: "USD" }, interval: "EVERY_30_DAYS" } } }],
      },
    });
    const json = await res.json() as any;
    const { confirmationUrl, userErrors } = json?.data?.appSubscriptionCreate || {};
    if (userErrors?.length) {
      throw new Error(userErrors[0].message);
    }
    if (confirmationUrl) {
      return redirect(confirmationUrl);
    }
  }

  if (oneTime === "1" && chargeId && sectionIdFromUrl) {
    const res = await admin.graphql(`
      query getOneTimeCharge($id: ID!) {
        node(id: $id) {
          ... on AppPurchaseOneTime {
            id
            status
          }
        }
      }
    `, { variables: { id: `gid://shopify/AppPurchaseOneTime/${chargeId}` } });
    
    const json = await res.json() as any;
    const status = json?.data?.node?.status;
    
    if (status === "ACTIVE") {
      await db.sectionPurchase.upsert({
        where: { shop_sectionId: { shop, sectionId: sectionIdFromUrl } },
        create: { shop, sectionId: sectionIdFromUrl, chargeId: `gid://shopify/AppPurchaseOneTime/${chargeId}`, status: "active" },
        update: { chargeId: `gid://shopify/AppPurchaseOneTime/${chargeId}`, status: "active" },
      });
      
      const { setPaidSectionMetafield } = await import("../subscription.server");
      await setPaidSectionMetafield(admin, sectionIdFromUrl, true);
      
      if (sectionIdFromUrl === "instagram-feed-dashboard") {
        return redirect(`/app/instagram?purchased=1`);
      }
      if (sectionIdFromUrl.startsWith("template_")) {
        return redirect(`/app/homepage-templates?purchased=1&purchased_id=${sectionIdFromUrl}`);
      }
      return redirect(`/app/sections?purchased=1&purchased_id=${sectionIdFromUrl}`);
    }
    if (sectionIdFromUrl === "instagram-feed-dashboard") {
      return redirect(`/app/instagram?declined=1`);
    }
    if (sectionIdFromUrl.startsWith("template_")) {
      return redirect(`/app/homepage-templates?declined=1`);
    }
    return redirect(`/app/sections?declined=1`);
  }

  if (chargeId) {
    const res = await admin.graphql(`
      query getSubscription($id: ID!) { node(id: $id) { ... on AppSubscription { id status } } }
    `, { variables: { id: `gid://shopify/AppSubscription/${chargeId}` } });
    const json = await res.json() as any;
    const status = json?.data?.node?.status;
    if (status === "ACTIVE") {
      const activatedPlan: Plan = (planIdFromUrl as Plan) || "growth";
      await upsertSubscription(shop, activatedPlan, `gid://shopify/AppSubscription/${chargeId}`);
      await syncSectionMetafieldsForPlan(shop, admin, activatedPlan);
      
      const returnTo = url.searchParams.get("return_to") || "/app/sections";
      return redirect(`${returnTo}?subscribed=1`);
    }
    const returnTo = url.searchParams.get("return_to") || RETURN_URL_PATH;
    return redirect(`${returnTo}?plan_changed=0`);
  }

  const planChanged = url.searchParams.get("plan_changed");
  const preselect = url.searchParams.get("preselect");

  const cacheKey = `billing_loader_${shop}`;
  const cachedData = getCached<any>(cacheKey);
  if (cachedData && !planChanged && !preselect) {
    return cachedData;
  }

  const currentPlan = await getShopPlan(shop);
  const result = { currentPlan, plans: PLANS, planChanged, preselect };
  if (!planChanged && !preselect) {
    setCached(cacheKey, result, 60000);
  }
  return result;
};

// --- UI ------------------------------------------------------------------------
function getPlanLabel(planId: Plan, t: (key: string) => string) {
  return t(`billing.plan_${planId === "all_access" ? "all_access" : planId}`);
}

export default function PricingPage() {
  const { t, i18n } = useTranslation();
  const { currentPlan, plans, planChanged, preselect } = useLoaderData<typeof loader>();

  const localizedPlans = useMemo(
    () =>
      plans.map((plan: (typeof PLANS)[number]) => ({
        ...plan,
        name: getPlanLabel(plan.id, t),
        description: t(`billing.plan_${plan.id === "all_access" ? "all_access" : plan.id}_desc`),
      })),
    [plans, t, i18n.language]
  );

  const planUnlocks = useMemo(() => {
    const premium = t("billing.premium_unlocks", { returnObjects: true }) as string[];
    return (Object.keys(PLAN_UNLOCKS) as Plan[]).reduce(
      (acc, planId) => {
        const labels = t(`billing.unlocks.${planId}`, { returnObjects: true }) as string[];
        acc[planId] = (Array.isArray(labels) ? labels : []).map((label, i) => ({
          label,
          premium: premium.includes(label),
        }));
        return acc;
      },
      {} as Record<Plan, { label: string; premium?: boolean }[]>
    );
  }, [t, i18n.language]);
  const navigate = useNavigate();
  const fetcher = useFetcher<any>();
  const [confirmPlan, setConfirmPlan] = useState<Plan | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const [isUnlockedOpen, setIsUnlockedOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const isLoading = fetcher.state !== "idle";
  const submittingPlan = fetcher.formData?.get("planId") as string | undefined;
  const currentPrice = PLAN_PRICES[currentPlan as Plan] ?? 0;


  useEffect(() => {
    if (planChanged === "1") {
      showToast(t("billing.plan_updated_toast", { plan: getPlanLabel(currentPlan as Plan, t) }), "success");
    } else if (planChanged === "0") {
      showToast(t("toasts.payment_declined"), "error");
    }
  }, [planChanged, currentPlan]);

  useEffect(() => {
    if (fetcher.data) {
      if (fetcher.data.error) {
        showToast(fetcher.data.error, "error");
      }
      const targetUrl = fetcher.data.redirectUrl || fetcher.data.confirmationUrl;
      if (targetUrl) {
        if (targetUrl.startsWith("http")) {
          if (typeof window !== "undefined") {
            if (window.top) {
              window.top.location.href = targetUrl;
            } else {
              window.location.href = targetUrl;
            }
          }
        } else {
          const search = typeof window !== "undefined" && window.location.search ? window.location.search : "";
          if (search) {
            const sep = targetUrl.includes("?") ? "&" : "?";
            navigate(`${targetUrl}${sep}${search.slice(1)}`);
          } else {
            navigate(targetUrl);
          }
        }
      }
    }
  }, [fetcher.data, navigate]);

  function showToast(msg: string, type: "success" | "error" = "success") {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4500);
  }

  function handlePlanClick(planId: Plan) {
    setConfirmPlan(planId);
  }

  function confirmSubscribe() {
    if (!confirmPlan) return;
    const planId = confirmPlan;
    setConfirmPlan(null);
    fetcher.submit({ actionType: "subscribe", planId }, { method: "POST" });
  }

  const unlockedSections = SECTIONS.filter(s => planCanAccess(currentPlan as Plan, s.tier));

  const saveBarRef = useRef<any>(null);
  const isBillingDirty = confirmPlan !== null;

  useEffect(() => {
    const saveBar = saveBarRef.current;
    if (saveBar) {
      const onSave = (e: Event) => { e.preventDefault(); confirmSubscribe(); };
      const onDiscard = (e: Event) => { e.preventDefault(); setConfirmPlan(null); };
      saveBar.addEventListener("submit", onSave);
      saveBar.addEventListener("discard", onDiscard);
      return () => {
        saveBar.removeEventListener("submit", onSave);
        saveBar.removeEventListener("discard", onDiscard);
      };
    }
  }, [isBillingDirty]);

  return (
    <Page fullWidth>
      {isBillingDirty && (
        // @ts-ignore
        <ui-save-bar ref={saveBarRef} id="billing-plan-save-bar">
          <button variant="primary" id="save-button">{t("billing.confirm_plan_change")}</button>
          <button id="discard-button">{t("common.cancel")}</button>
        </ui-save-bar>
      )}
      <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* TOAST */}
      {toast && (
        <div className={`bp-toast bp-toast--${toast.type}`}>
          <span>{toast.msg}</span>
          <button className="bp-toast-x" onClick={() => setToast(null)}></button>
        </div>
      )}

      {/* CONFIRM MODAL */}
      {confirmPlan && (
        <div className="bp-overlay" onClick={() => setConfirmPlan(null)}>
          <div className="bp-modal" onClick={e => e.stopPropagation()}>
            <div className="bp-modal-icon">
              {confirmPlan === "free" ? "" : PLAN_STYLES[confirmPlan].icon}
            </div>
            <div className="bp-modal-title">
              {confirmPlan === "free"
                ? t("billing.cancel_plan_question")
                : t("billing.switch_plan_question", { plan: getPlanLabel(confirmPlan, t) })}
            </div>
            <div className="bp-modal-body">
              {confirmPlan === "free"
                ? t("billing.downgrade_warning")
                : PLAN_PRICES[confirmPlan] > currentPrice
                  ? t("billing.upgrade_unlock_desc", {
                      plan: getPlanLabel(confirmPlan, t),
                      price: PLAN_PRICES[confirmPlan],
                    })
                  : t("billing.downgrade_remove_desc", { plan: getPlanLabel(confirmPlan, t) })}
            </div>
            <div className="bp-modal-btns">
              <button className="bp-modal-back" onClick={() => setConfirmPlan(null)}>{t("billing.go_back")}</button>
              <button
                className={`bp-modal-ok${confirmPlan === "free" ? " bp-modal-ok--danger" : ""}`}
                onClick={confirmSubscribe}
                disabled={isLoading}
              >
                {isLoading ? <><span className="bp-spin" /> {t("billing.processing")}</> : t("billing.confirm")}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bp-page">
        <div style={{ marginBottom: "20px" }}>
          <button
            type="button"
            onClick={() => {
              const search = typeof window !== "undefined" ? window.location.search : "";
              navigate(`/app/sections${search}`);
            }}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              fontSize: "14px",
              fontWeight: 700,
              color: "#6d7175",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 12px",
              borderRadius: "8px",
              transition: "all 0.2s"
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = "#202223";
              e.currentTarget.style.backgroundColor = "#e1e3e5";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "#6d7175";
              e.currentTarget.style.backgroundColor = "transparent";
            }}
          >
            {t("billing.back_to_dashboard")}
          </button>
        </div>

        {/* HERO */}
        <div className="bp-hero">
          <div style={{ display: "flex", justifyContent: "flex-end", width: "100%", marginBottom: "8px" }}>
            <LanguageSwitcher compact />
          </div>
          <div className="bp-hero-anim" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 90, marginBottom: 12 }}>
            <div style={{
              width: 72,
              height: 72,
              borderRadius: "20px",
              background: "linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 8px 24px rgba(79, 70, 229, 0.35)",
              fontSize: "32px",
            }}>
              👑
            </div>
          </div>
          <h1 className="bp-title">{t("billing.title")}</h1>
          <p className="bp-subtitle">{t("billing.subtitle")}</p>
        </div>

        {/* YOUR PLAN SUMMARY */}

{currentPlan !== "free" && (
  <div className="bp-your-plan">
    <div className="bp-yp-top">
      <span className="bp-yp-icon">
        {PLAN_STYLES[currentPlan as Plan]?.icon}
      </span>

      <div className="bp-yp-info">
        <div className="bp-yp-title">
          {t("billing.your_plan")}{" "}
          <strong>{getPlanLabel(currentPlan as Plan, t)}</strong>
        </div>

        <div className="bp-yp-sub">
          {t("billing.per_month_short", { price: PLAN_PRICES[currentPlan as Plan] })}
        </div>
      </div>

      <div className="bp-yp-badge">{t("billing.active")}</div>
    </div>

    <div className="bp-yp-divider" />

    {/* ACCORDION */}
    <div
      className={`bp-accordion ${
        isUnlockedOpen ? "bp-accordion--open" : ""
      }`}
    >
      <button
        type="button"
        className="bp-accordion-head"
        onClick={() => setIsUnlockedOpen(!isUnlockedOpen)}
      >
        <div className="bp-accordion-left">
          <div className="bp-accordion-title-wrap">
            <div className="bp-accordion-title">
              {t("billing.sections_unlocked_title")}
            </div>

            <div className="bp-accordion-sub">
              {t("billing.sections_unlocked_sub")}
            </div>
          </div>

          <span className="bp-accordion-count">
            {unlockedSections.length}
          </span>
        </div>

        <div
          className={`bp-accordion-icon ${
            isUnlockedOpen ? "bp-accordion-icon--open" : ""
          }`}
        >
          
        </div>
      </button>

      <div
        className={`bp-accordion-body ${
          isUnlockedOpen ? "bp-accordion-body--open" : ""
        }`}
      >
        <div className="bp-yp-chips">
          {unlockedSections.map((s) => (
            <div key={s.id} className="bp-yp-chip">
              <span
                className="bp-yp-dot"
                style={{
                  background:
                    s.price === 0 ? "#000000" : "#8b5cf6",
                }}
              />

              {translateSectionName(s, t)}

              <span
                className={`bp-yp-tag${
                  s.price > 0 ? " bp-yp-tag--paid" : ""
                }`}
              >
                {s.price === 0 ? t("common.free") : `$${s.price}`}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>

    {/* CSS */}
    <style>{`
      .bp-accordion {
        border-radius: 18px !important;
        overflow: hidden !important;
        background: #ffffff !important;
        border: 1.5px solid #babfc3 !important;
        transition: all 0.35s ease !important;
      }

      .bp-accordion:hover {
        border-color: #202223 !important;
        box-shadow: 0 10px 30px rgba(0,0,0,0.04) !important;
      }

      .bp-accordion--open {
        background: #ffffff !important;
        border-color: #202223 !important;
        box-shadow: 0 16px 40px rgba(0,0,0,0.06) !important;
      }

      .bp-accordion-head {
        width: 100% !important;
        border: none !important;
        background: transparent !important;
        cursor: pointer !important;
        padding: 16px 20px !important;

        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;

        transition: all 0.25s ease !important;
      }

      .bp-accordion-left {
        display: flex !important;
        align-items: center !important;
        gap: 12px !important;
      }

      .bp-accordion-title-wrap {
        display: flex !important;
        flex-direction: column !important;
        align-items: flex-start !important;
      }

      .bp-accordion-title {
        font-size: 12px !important;
        font-weight: 800 !important;
        text-transform: uppercase !important;
        letter-spacing: 0.08em !important;
        color: #202223 !important;
      }

      .bp-accordion-sub {
        font-size: 11px !important;
        color: #6d7175 !important;
        margin-top: 2px !important;
      }

      .bp-accordion-count {
        background: #f6f6f7 !important;
        color: #202223 !important;
        border: 1.5px solid #babfc3 !important;
        border-radius: 999px !important;
        padding: 4px 11px !important;
        font-size: 11px !important;
        font-weight: 800 !important;
      }

      .bp-accordion-icon {
        width: 34px !important;
        height: 34px !important;
        border-radius: 50% !important;
        background: #f6f6f7 !important;
        color: #202223 !important;
        border: 1.5px solid #babfc3 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        font-size: 10px !important;
        font-weight: 800 !important;
        flex-shrink: 0 !important;
        transition: all 0.35s cubic-bezier(0.34,1.56,0.64,1) !important;
      }

      .bp-accordion-icon--open {
        transform: rotate(180deg) scale(1.05) !important;
        background: #202223 !important;
        color: #ffffff !important;
        border-color: #202223 !important;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15) !important;
      }

      .bp-accordion-body {
        max-height: 0 !important;
        overflow: hidden !important;
        opacity: 0 !important;
        transform: translateY(-8px) !important;
        transition:
          max-height 0.55s cubic-bezier(0.34,1.56,0.64,1),
          opacity 0.35s ease,
          transform 0.35s ease,
          padding 0.35s ease !important;
        padding: 0 20px !important;
      }

      .bp-accordion-body--open {
        max-height: 600px !important;
        opacity: 1 !important;
        transform: translateY(0) !important;
        padding: 6px 20px 20px !important;
      }
    `}</style>
  </div>
)}

        {/* PLAN CARDS */}
        <div className="bp-grid">
          {localizedPlans.map((plan: any) => {
            const isCurrent = currentPlan === plan.id;
            const isUpgrade = currentPrice < plan.price;
            const isSubmitting = isLoading && submittingPlan === plan.id;
            const isPreselected = preselect === plan.id;
            const s = PLAN_STYLES[plan.id as Plan] || { icon: "📦", tagBg: "#f1f5f9", tagColor: "#334155" };

            return (
              <div key={plan.id} className={`bp-card${isCurrent ? " bp-card--active" : ""}${isPreselected ? " bp-card--preselected" : plan.highlight ? " bp-card--pop" : ""}`}>
                <div className="bp-bar" />
                {isCurrent && <div className="bp-ribbon">{t("billing.current_plan")}</div>}
                {isPreselected && !isCurrent && <div className="bp-ribbon" style={{ background: "linear-gradient(90deg, #8b5cf6, #a855f7)", color: "#fff" }}>{t("billing.required_for_section")}</div>}
                {plan.highlight && !isCurrent && !isPreselected && <div className="bp-ribbon">{t("billing.most_popular")}</div>}

                <div className="bp-card-body">
                  <div className="bp-card-head">
                    <span className="bp-icon">{s.icon}</span>
                    <div className="bp-name-wrap">
                      <div className="bp-plan-name">{plan.name}</div>
                      <span className="bp-tag">{plan.price === 0 ? t("billing.always_free") : t("billing.per_month", { price: plan.price })}</span>
                    </div>
                    <div className="bp-price">
                      {plan.price === 0 ? t("common.free") : `$${plan.price}`}
                      {plan.price > 0 && <span className="bp-mo">/mo</span>}
                    </div>
                  </div>

                  <p className="bp-desc">{plan.description}</p>
                  <div className="bp-divider" />
                  <div className="bp-includes">{t("billing.whats_included")}</div>
                  <ul className="bp-features">
                    {(planUnlocks[plan.id as Plan] || []).map((f: any) => (
                      <li key={f.label} className={`bp-feat${f.premium ? " bp-feat--premium" : ""}`}>
                        <span className="bp-chk"></span>{f.label}
                      </li>
                    ))}
                  </ul>

                  {isCurrent ? (
                    plan.id === "free" ? (
                      <button className="bp-btn bp-btn--current" disabled>{t("billing.current_plan")}</button>
                    ) : (
                      <button className="bp-btn bp-btn--cancel" disabled={isLoading} onClick={() => handlePlanClick("free")}>
                        {isSubmitting ? <><span className="bp-spin" /> {t("billing.processing")}</> : t("billing.cancel_plan")}
                      </button>
                    )
                  ) : isUpgrade ? (
                    <button className="bp-btn" disabled={isLoading} onClick={() => handlePlanClick(plan.id)}>
                      {isSubmitting ? <><span className="bp-spin" /> {t("billing.processing")}</> : `${s.icon} ${t("billing.upgrade_to", { plan: plan.name })}`}
                    </button>
                  ) : (
                    <button className="bp-btn bp-btn--switch" disabled={isLoading} onClick={() => handlePlanClick(plan.id)}>
                      {isSubmitting ? <><span className="bp-spin" /> {t("billing.processing")}</> : t("billing.switch_to", { plan: plan.name })}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <p className="bp-note">{t("billing.footer_note")}</p>
      </div>
      </>
    </Page>
  );
}

const CSS = `
*, *::before, *::after { box-sizing: border-box; }

.bp-page {
  padding: 28px 24px 80px;
  background: #f6f6f7;
  min-height: 100vh;
}

.bp-hero, .bp-your-plan, .bp-grid, .bp-note {
  max-width: 1350px;
  margin-left: auto;
  margin-right: auto;
}

/* TOAST */
.bp-toast {
  position: fixed; top: 20px; right: 20px; z-index: 9999;
  display: flex; align-items: center; gap: 10px;
  padding: 14px 18px; border-radius: 14px;
  font-size: 14px; font-weight: 600;
  box-shadow: 0 8px 32px rgba(0,0,0,0.15);
  animation: bpSlideIn 0.35s cubic-bezier(0.34,1.56,0.64,1);
  max-width: 380px;
}
.bp-toast--success { background: #dcfce7; color: #14532d; border: 1px solid #86efac; }
.bp-toast--error   { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
.bp-toast-x { background: none; border: none; cursor: pointer; font-size: 14px; color: inherit; opacity: 0.6; padding: 0; margin-left: auto; flex-shrink: 0; }
.bp-toast-x:hover { opacity: 1; }
@keyframes bpSlideIn { from { transform: translateX(120%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }

/* MODAL OVERLAY */
.bp-overlay {
  position: fixed; inset: 0; z-index: 9998;
  background: rgba(0,0,0,0.45);
  backdrop-filter: blur(6px);
  display: flex; align-items: center; justify-content: center;
  animation: bpFadeIn 0.2s ease;
}
@keyframes bpFadeIn { from { opacity: 0; } to { opacity: 1; } }

/* MODAL */
.bp-modal {
  background: rgba(255,255,255,0.96);
  backdrop-filter: blur(20px);
  border: 1.5px solid #babfc3;
  border-radius: 24px;
  padding: 36px 32px 28px;
  max-width: 420px; width: 90%;
  text-align: center;
  box-shadow: 0 24px 64px rgba(0,0,0,0.18);
  animation: bpPopIn 0.3s cubic-bezier(0.34,1.56,0.64,1);
}
@keyframes bpPopIn { from { transform: scale(0.82); opacity: 0; } to { transform: scale(1); opacity: 1; } }
.bp-modal-icon { font-size: 52px; margin-bottom: 14px; }
.bp-modal-title { font-size: 20px; font-weight: 800; color: #202223; margin-bottom: 10px; }
.bp-modal-body { font-size: 14px; color: #6d7175; line-height: 1.65; margin-bottom: 24px; }
.bp-modal-btns { display: flex; gap: 10px; }
.bp-modal-back {
  flex: 1; padding: 13px; border-radius: 12px;
  background: #f6f6f7; color: #202223;
  border: 1.5px solid #babfc3; font-size: 14px; font-weight: 600; cursor: pointer;
  transition: background 0.15s;
}
.bp-modal-back:hover { background: #e1e3e5; }
.bp-modal-ok {
  flex: 1; padding: 13px; border-radius: 12px;
  background: #202223; color: #fff;
  border: none; font-size: 14px; font-weight: 700; cursor: pointer;
  display: flex; align-items: center; justify-content: center; gap: 6px;
  box-shadow: 0 4px 16px rgba(0,0,0,0.15); transition: opacity 0.15s;
}
.bp-modal-ok:hover { opacity: 0.88; }
.bp-modal-ok:disabled { opacity: 0.6; cursor: not-allowed; }
.bp-modal-ok--danger { background: linear-gradient(135deg, #ef4444, #dc2626); box-shadow: 0 4px 16px rgba(239,68,68,0.3); }

/* YOUR PLAN */
.bp-your-plan {
  background: rgba(255, 255, 255, 0.8);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 24px;
  padding: 28px;
  margin-bottom: 40px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.03);
}
.bp-yp-top { display: flex; align-items: center; gap: 16px; }
.bp-yp-icon { font-size: 34px; flex-shrink: 0; }
.bp-yp-info { flex: 1; }
.bp-yp-title { font-size: 17px; font-weight: 600; color: #202223; }
.bp-yp-title strong { font-weight: 800; }
.bp-yp-sub { font-size: 13px; color: #6d7175; margin-top: 4px; }
.bp-yp-badge {
  background: #108043;
  color: #ffffff;
  border: none;
  border-radius: 999px;
  padding: 6px 16px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.5px;
  box-shadow: 0 4px 12px rgba(16, 128, 67, 0.2);
  white-space: nowrap;
}
.bp-yp-divider { height: 1px; background: #e1e3e5; margin: 24px 0 20px; }
.bp-yp-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #6d7175; margin-bottom: 10px; }
.bp-yp-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.bp-yp-chip { display: flex; align-items: center; gap: 6px; background: #f6f6f7; border: 1.5px solid #babfc3; border-radius: 999px; padding: 5px 12px; font-size: 12.5px; font-weight: 500; color: #202223; }
.bp-yp-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.bp-yp-tag { background: #f6f6f7; color: #202223; border-radius: 999px; padding: 1px 7px; font-size: 10px; font-weight: 700; }
.bp-yp-tag--paid { background: #202223; color: #ffffff; }

/* HERO */
.bp-hero {
  text-align: center; padding: 24px 24px 40px;
  background: transparent;
  box-shadow: none;
  margin-bottom: 32px; position: relative;
}
.bp-title { font-size: 38px; font-weight: 800; color: #202223; margin: 0 0 12px; letter-spacing: -1.2px; }
.bp-subtitle { font-size: 16px; color: #6d7175; font-weight: 500; }
.bp-hero-anim { display: flex; justify-content: center; margin-bottom: 16px; position: relative; z-index: 1; }

/* GRID */
.bp-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 24px;
  align-items: stretch;
}

/* CARD */
.bp-card {
  background: #ffffff;
  border: 1px solid #e1e3e5; border-radius: 24px; overflow: visible;
  display: flex; flex-direction: column;
  position: relative;
  transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.4s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.3s;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.02), 0 2px 4px rgba(0, 0, 0, 0.01);
}
.bp-card:hover {
  transform: translateY(-8px) scale(1.01);
  border-color: #202223;
  box-shadow: 0 30px 60px rgba(0, 0, 0, 0.08), 0 12px 24px rgba(0, 0, 0, 0.03);
}
.bp-card--active {
  border-color: #202223;
  border-width: 2px;
  box-shadow: 0 0 0 4px rgba(0, 0, 0, 0.05), 0 20px 50px rgba(0, 0, 0, 0.08);
}
.bp-card--active::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 22px;
  pointer-events: none;
  border: 1.5px dashed rgba(0, 0, 0, 0.15);
}
.bp-card--pop { border-color: #babfc3; }
.bp-card--preselected { border-color: #8b5cf6 !important; box-shadow: 0 0 0 3px rgba(139, 92, 246, 0.25), 0 12px 36px rgba(139, 92, 246, 0.18) !important; animation: bpPulseGlow 2.2s infinite ease-in-out; }
@keyframes bpPulseGlow { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.015); } }
.bp-bar { display: none; }
.bp-ribbon {
  position: absolute;
  top: -12px;
  right: 24px;
  color: #fff;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 5px 14px;
  border-radius: 99px;
  background: #202223;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  white-space: nowrap;
  z-index: 10;
}
.bp-card-body { padding: 28px 24px; display: flex; flex-direction: column; flex: 1; }
.bp-card-head { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; margin-bottom: 20px; }
.bp-icon { font-size: 32px; margin-bottom: -4px; flex-shrink: 0; }
.bp-name-wrap { display: flex; align-items: center; justify-content: space-between; width: 100%; }
.bp-plan-name { font-size: 20px; font-weight: 800; color: #202223; letter-spacing: -0.4px; }
.bp-tag { font-size: 11px; font-weight: 700; padding: 4px 12px; border-radius: 999px; background: #f6f6f7; color: #202223; border: 1.5px solid #babfc3; }
.bp-price { font-size: 38px; font-weight: 800; color: #202223; letter-spacing: -1.5px; margin-top: 6px; }
.bp-mo { font-size: 14px; color: #6d7175; font-weight: 600; letter-spacing: 0; margin-left: 2px; }
.bp-desc { font-size: 13.5px; color: #6d7175; margin: 0 0 20px; line-height: 1.6; }
.bp-divider { height: 1px; background: #e1e3e5; margin-bottom: 20px; }
.bp-includes { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; color: #6d7175; margin-bottom: 12px; }
.bp-features { list-style: none; padding: 0; margin: 0 0 28px; display: flex; flex-direction: column; gap: 10px; flex: 1; }
.bp-feat { font-size: 13.5px; color: #202223; display: flex; align-items: flex-start; gap: 8px; line-height: 1.5; }
.bp-feat--premium { font-weight: 700; color: #000000; }
.bp-chk { font-weight: 800; flex-shrink: 0; color: #108043; font-size: 14px; margin-top: -1px; }

/* BUTTONS */
.bp-btn {
  width: 100%; padding: 14px; border-radius: 14px; font-size: 13.5px; font-weight: 700; border: none; cursor: pointer;
  color: #fff; background: #202223;
  display: flex; align-items: center; justify-content: center; gap: 8px;
  transition: all 0.25s;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15); margin-top: auto;
}
.bp-btn:disabled { opacity: 0.55; cursor: not-allowed; box-shadow: none; }
.bp-btn:not(:disabled):hover { opacity: 0.9; transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.25); }
.bp-btn--current { background: #f6f6f7; color: #8c9196; box-shadow: none; border: 1.5px solid #babfc3; }
.bp-btn--cancel { background: rgba(254,226,226,0.85); color: #dc2626; box-shadow: none; border: 1px solid rgba(252,165,165,0.5); }
.bp-btn--switch { background: #ffffff; color: #202223; box-shadow: none; border: 1.5px solid #babfc3; }
.bp-btn--switch:hover { background: #f6f6f7; border-color: #000000; }

.bp-spin { width: 13px; height: 13px; border: 2px solid rgba(255,255,255,0.35); border-top-color: #fff; border-radius: 50%; animation: spin 0.7s linear infinite; display: inline-block; }
@keyframes spin { to { transform: rotate(360deg); } }
.bp-note { text-align: center; font-size: 13px; color: #8c9196; margin-top: 32px; }

/* -- RESPONSIVE FIXES -- */
@media (max-width: 1024px) {
  .bp-page { padding: 20px 16px 60px; }
  .bp-title { font-size: 28px; letter-spacing: -0.8px; }
  .bp-subtitle { font-size: 14px; }
  .bp-grid { gap: 16px; }
  .bp-your-plan { padding: 20px; }
}
@media (max-width: 768px) {
  .bp-page { padding: 16px 14px 48px; }
  .bp-title { font-size: 24px; letter-spacing: -0.5px; }
  .bp-grid { grid-template-columns: 1fr; max-width: 480px; margin-left: auto; margin-right: auto; }
  .bp-yp-top { flex-wrap: wrap; gap: 10px; }
  .bp-yp-badge { margin-left: auto; }
  .bp-price { font-size: 30px; }
}
@media (max-width: 480px) {
  .bp-page { padding: 12px 12px 40px; }
  .bp-hero { padding: 16px 0 28px; }
  .bp-title { font-size: 22px; }
  .bp-modal { padding: 24px 20px 20px; }
  .bp-modal-btns { flex-direction: column; }
  .bp-card-body { padding: 20px 18px; }
}
`;

