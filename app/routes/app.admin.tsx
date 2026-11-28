import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { redirect, useLoaderData, useSubmit, useNavigation, useActionData } from "react-router";
import { useState, Fragment, useEffect, useRef } from "react";
import shopify, { authenticate } from "../shopify.server";
import db from "../db.server";
import {
  upsertSubscription,
  revokePaidSections,
  syncSectionMetafieldsForPlan,
  DEVELOPER_SHOPS,
} from "../subscription.server";
import { PLAN_PRICES, PLAN_LABELS, type Plan } from "../data/plans";
import { SECTIONS } from "../data/sections";
import { TEMPLATE_CATEGORIES } from "../data/templatesData";
import { getCached, setCached, invalidateShopCache } from "../utils/cache.server";
import { getFreeSectionConfig, updateFreeSectionSettings, getSectionDetails } from "../utils/freeSectionHelper.server";
import { withTimeout } from "../utils/timeout.server";



// Assets imports
import searchIcon from "../assets/images/search.svg";
import infoIcon from "../assets/images/info.svg";
import adminPhoto from "../assets/images/admin-photo.jpeg";
import { Page, Card, Button, Banner, BlockStack, Text, Badge, Frame, Toast } from "@shopify/polaris";

// Verify access logic
function verifyAdminAccess(shop: string) {
  const adminShopsEnv = process.env.ADMIN_SHOPS ? process.env.ADMIN_SHOPS.split(",") : [];
  return DEVELOPER_SHOPS.includes(shop) || adminShopsEnv.includes(shop);
}

export const shouldRevalidate = ({ formMethod, actionResult, defaultShouldRevalidate }: any) => {
  if (formMethod && formMethod !== "GET") return true;
  if (actionResult) return true;
  return defaultShouldRevalidate;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const currentShop = session.shop;

  const isAdmin = await verifyAdminAccess(currentShop);
  if (!isAdmin) {
    throw new Response("Forbidden", { status: 403 });
  }

  // Always load live database tables for Super Admin (no stale cache)
  let sessions: any[] = [];
  let uniqueShops: string[] = [];
  let subscriptions: any[] = [];
  let subMap = new Map();
  let installedSections: any[] = [];
  let savedSections: any[] = [];
  let customRequests: any[] = [];
  let showcaseSubmissions: any[] = [];
  let sectionIdeas: any[] = [];
  let sectionPurchases: any[] = [];
  let storeEnquiries: any[] = [];
  let generatedCopiesGrouped: any[] = [];
  let pushSubscriptions: any[] = [];
  let broadcastHistory: any[] = [];
  let trialSettings: any[] = [];
  let trialMap = new Map<string, any>();

  try {
    const [
      dbSessions,
      dbSubscriptions,
      dbInstalledSections,
      dbSavedSections,
      dbCustomRequests,
      dbShowcaseSubmissions,
      dbSectionIdeas,
      dbSectionPurchases,
      dbStoreEnquiries,
      dbGeneratedCopiesGrouped,
      dbPushSubscriptions,
      dbBroadcastHistory,
      dbTrialSettings,
    ] = await withTimeout(
      Promise.all([
        db.session.findMany().catch(() => []),
        (db as any).shopSubscription.findMany({ orderBy: { createdAt: "desc" } }).catch(() => []),
        db.installedSection.findMany({ orderBy: { installedAt: "desc" } }).catch(() => []),
        db.savedSection.findMany({ orderBy: { savedAt: "desc" } }).catch(() => []),
        db.customSectionRequest.findMany({ orderBy: { createdAt: "desc" } }).catch(() => []),
        db.storeShowcase.findMany({ orderBy: { createdAt: "desc" } }).catch(() => []),
        db.sectionIdea.findMany({
          orderBy: { votes: "desc" },
          include: { SectionVote: { orderBy: { createdAt: "asc" } } },
        }).catch(() => []),
        db.sectionPurchase.findMany({ orderBy: { purchasedAt: "desc" } }).catch(() => []),
        db.customStoreEnquiry.findMany({ orderBy: { createdAt: "desc" } }).catch(() => []),
        (db as any).generatedCopy.groupBy({ by: ["shop"], _count: { _all: true } }).catch(() => []),
        (db as any).pushSubscription.findMany().catch(() => []),
        (db as any).latestBroadcast.findMany({ orderBy: { createdAt: "desc" }, take: 50 }).catch(() => []),
        db.systemSetting.findMany({ where: { key: { startsWith: "trial_start_" } } }).catch(() => []),
      ]),
      4500,
      [[], [], [], [], [], [], [], [], [], [], [], [], []]
    );

    sessions = dbSessions || [];
    subscriptions = dbSubscriptions || [];
    subMap = new Map(subscriptions.map((sub: any) => [sub.shop, sub]));

    installedSections = dbInstalledSections || [];
    savedSections = dbSavedSections || [];
    customRequests = dbCustomRequests || [];
    showcaseSubmissions = dbShowcaseSubmissions || [];
    sectionIdeas = dbSectionIdeas || [];
    sectionPurchases = dbSectionPurchases || [];
    storeEnquiries = dbStoreEnquiries || [];
    generatedCopiesGrouped = dbGeneratedCopiesGrouped || [];
    pushSubscriptions = dbPushSubscriptions || [];
    broadcastHistory = dbBroadcastHistory || [];
    trialSettings = dbTrialSettings || [];

    const TRIAL_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
    trialMap = new Map<string, {
      trialState: "NOT_STARTED" | "ACTIVE" | "EXPIRED";
      startedAt: string | null;
      endsAt: string | null;
      timeRemainingLabel: string;
      daysRemaining: number;
    }>();

    trialSettings.forEach((setting: any) => {
      const shopDomain = setting.key.replace("trial_start_", "");
      const startTime = new Date(setting.value).getTime();
      if (!isNaN(startTime)) {
        const endsTime = startTime + TRIAL_DURATION_MS;
        const now = Date.now();
        const diffMs = endsTime - now;
        const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));
        const d = Math.floor(totalSeconds / 86400);
        const h = Math.floor((totalSeconds % 86400) / 3600);
        const m = Math.floor((totalSeconds % 3600) / 60);

        const isExpired = diffMs <= 0;
        const timeLabel = isExpired
          ? "Expired"
          : d > 0
          ? `${d}d ${h}h Left`
          : `${h}h ${m}m Left`;

        trialMap.set(shopDomain, {
          trialState: isExpired ? "EXPIRED" : "ACTIVE",
          startedAt: new Date(startTime).toISOString(),
          endsAt: new Date(endsTime).toISOString(),
          timeRemainingLabel: timeLabel,
          daysRemaining: d,
        });
      }
    });

    // CRITICAL: Gather all unique shops from EVERY single table so no merchant action is ever hidden!
    uniqueShops = Array.from(
      new Set([
        ...installedSections.map((is: any) => is.shop),
        ...savedSections.map((ss: any) => ss.shop),
        ...sectionPurchases.map((sp: any) => sp.shop),
        ...subscriptions.map((sub: any) => sub.shop),
        ...sessions.map((s: any) => s.shop),
        ...customRequests.map((r: any) => r.shop),
        ...storeEnquiries.map((e: any) => e.shop),
        ...showcaseSubmissions.map((sc: any) => sc.shop),
        ...Array.from(trialMap.keys()),
      ])
    ).filter(Boolean);
  } catch (err) {
    console.error("[admin loader] DB unreachable  -  returning fallback data:", err);
  }

  // ── Build Homepage Templates Lookup & List ──
  const templateVariantMap = new Map<string, any>();
  TEMPLATE_CATEGORIES.forEach((cat) => {
    cat.variants?.forEach((v) => {
      templateVariantMap.set(v.id, {
        name: v.name,
        categoryName: cat.name,
        sectionsCount: v.sections?.length || 0,
        previewImage: v.previewImage || "",
        badge: v.badge || "Free",
      });
    });
  });

  // ── Build Master List of ALL Section & Template Installs Across All Stores ──
  const allInstalledList = installedSections.map((is: any) => {
    const sId = is.sectionId || "";
    const isTemplate = is.category === "homepage_template" || sId.startsWith("template_");
    const variantId = sId.replace("template_", "");
    const variantInfo = templateVariantMap.get(variantId);
    const sectionDef = SECTIONS.find((sec) => sec.id === is.sectionId);

    const displayName = isTemplate
      ? (variantInfo?.name || is.sectionName || variantId)
      : (sectionDef?.name || is.sectionName || is.sectionId);

    const categoryName = isTemplate
      ? (variantInfo?.categoryName || "Homepage Template")
      : (is.category || sectionDef?.category || "Design Section");

    return {
      id: is.id,
      shop: is.shop,
      sectionId: is.sectionId,
      sectionName: displayName,
      category: categoryName,
      isTemplate,
      sectionsCount: isTemplate ? (variantInfo?.sectionsCount || 0) : 1,
      isActive: is.isActive !== false,
      themeId: is.themeId || null,
      installedAt: is.installedAt,
    };
  });

  const installedTemplatesList = allInstalledList.filter((item) => item.isTemplate);

  const allSavedList = savedSections.map((ss: any) => {
    const sectionDef = SECTIONS.find((sec) => sec.id === ss.sectionId);
    return {
      id: ss.id,
      shop: ss.shop,
      sectionId: ss.sectionId,
      sectionName: sectionDef?.name || ss.sectionName || ss.sectionId,
      category: ss.category || sectionDef?.category || "Design Section",
      savedAt: ss.savedAt,
    };
  });

  const allPurchasedList = sectionPurchases.map((sp: any) => {
    const sectionDef = SECTIONS.find((sec) => sec.id === sp.sectionId);
    return {
      id: sp.id,
      shop: sp.shop,
      sectionId: sp.sectionId,
      sectionName: sectionDef?.name || sp.sectionId,
      amount: sp.amount || 9,
      purchasedAt: sp.purchasedAt,
    };
  });

  const templatesMap = new Map<string, any[]>();
  installedTemplatesList.forEach((t) => {
    if (!templatesMap.has(t.shop)) templatesMap.set(t.shop, []);
    templatesMap.get(t.shop)!.push(t);
  });

  const pushSubSet = new Set(pushSubscriptions.map((p: any) => p.shop));
  const aiCopyCountMap = new Map<string, number>();
  generatedCopiesGrouped.forEach((c: any) => {
    if (c.shop) {
      aiCopyCountMap.set(c.shop, c._count?._all || c._count || 0);
    }
  });

  // Map session details to shop
  const sessionMap = new Map();
  sessions.forEach((s) => {
    if (s.shop && (s.email || s.firstName)) {
      sessionMap.set(s.shop, {
        email: s.email || "N/A",
        name: [s.firstName, s.lastName].filter(Boolean).join(" ") || "N/A",
        locale: s.locale || "en",
      });
    }
  });

  // Group installed/saved/claimed sections by shop
  const installedMap = new Map<string, any[]>();
  installedSections.forEach((is) => {
    if (!installedMap.has(is.shop)) installedMap.set(is.shop, []);
    installedMap.get(is.shop)!.push(is);
  });

  const savedMap = new Map<string, any[]>();
  savedSections.forEach((ss) => {
    if (!savedMap.has(ss.shop)) savedMap.set(ss.shop, []);
    savedMap.get(ss.shop)!.push(ss);
  });

  const purchaseMap = new Map<string, any[]>();
  sectionPurchases.forEach((sp) => {
    if (!purchaseMap.has(sp.shop)) purchaseMap.set(sp.shop, []);
    purchaseMap.get(sp.shop)!.push(sp);
  });

  // Merge shops data using local database values to avoid slow Shopify API queries
  const rawShopsData = uniqueShops.map((shop) => {
    const sub = subMap.get(shop) as any;
    const sessionDetails = sessionMap.get(shop) || { email: "N/A", name: "N/A", locale: "en" };
    
    let email = sub?.merchantEmail || sessionDetails.email || "N/A";
    let ownerName = sub?.merchantName || sessionDetails.name || "N/A";
    let locale = sessionDetails.locale || "en";
    let currency = "USD";
    let country = "N/A";
    let isExpired = false;
    let isUnauthorized = false;

    const targetSession = sessions.find((s) => s.shop === shop && s.accessToken);
    if (targetSession) {
      isExpired = !!(targetSession.expires && new Date(targetSession.expires) < new Date());
    } else {
      isUnauthorized = true;
    }

    const subCreatedAt = sub?.createdAt ? new Date(sub.createdAt).getTime() : 0;
    const subUpdatedAt = sub?.updatedAt ? new Date(sub.updatedAt).getTime() : 0;
    const shopInstalledList = installedMap.get(shop) || [];
    const lastInstalledTime = shopInstalledList[0]?.installedAt ? new Date(shopInstalledList[0].installedAt).getTime() : 0;
    const shopPurchasesList = purchaseMap.get(shop) || [];
    const lastPurchasedTime = shopPurchasesList[0]?.purchasedAt ? new Date(shopPurchasesList[0].purchasedAt).getTime() : 0;
    const shopSavedList = savedMap.get(shop) || [];
    const lastSavedTime = shopSavedList[0]?.savedAt ? new Date(shopSavedList[0].savedAt).getTime() : 0;

    const latestActivityAt = Math.max(subCreatedAt, subUpdatedAt, lastInstalledTime, lastPurchasedTime, lastSavedTime);

    return {
      shop,
      plan: (sub?.status === "active" ? sub.plan : "free") as Plan,
      status: sub?.status || "none",
      chargeId: sub?.chargeId || null,
      updatedAt: sub?.updatedAt ? new Date(sub.updatedAt).toLocaleDateString() : "Never",
      email,
      ownerName,
      locale,
      currency,
      country,
      installedCount: installedMap.get(shop)?.length || 0,
      installed: installedMap.get(shop) || [],
      installedTemplates: templatesMap.get(shop) || [],
      installedTemplatesCount: (templatesMap.get(shop) || []).length,
      instagramUsername: sub?.instagramUsername || null,
      instagramReelsCount: sub?.instagramReelsCount || 0,
      hasConversionBlocks: sub?.hasConversionBlocks || false,
      savedCount: savedMap.get(shop)?.length || 0,
      saved: savedMap.get(shop) || [],
      claimedCount: purchaseMap.get(shop)?.length || 0,
      claimedRewards: purchaseMap.get(shop) || [],
      aiCopiesCount: aiCopyCountMap.get(shop) || 0,
      isPushSubscribed: pushSubSet.has(shop),
      requestCount: customRequests.filter((r) => r.shop === shop).length,
      enquiryCount: storeEnquiries.filter((e) => e.shop === shop).length,
      isExpired,
      isUnauthorized,
      latestActivityAt,
      trialState: trialMap.get(shop)?.trialState || "NOT_STARTED",
      trialStartedAt: trialMap.get(shop)?.startedAt || null,
      trialEndsAt: trialMap.get(shop)?.endsAt || null,
      trialTimeRemaining: trialMap.get(shop)?.timeRemainingLabel || "Not Started",
    };
  });

  const shopsData = (rawShopsData.filter(Boolean) as any[]).sort(
    (a, b) => b.latestActivityAt - a.latestActivityAt
  );

  // Calculate metrics
  const totalShops = shopsData.length;
  let activePaidSubs = 0;
  let mrr = 0;
  const planDistribution = {
    free: 0,
    starter: 0,
    growth: 0,
    all_access: 0,
  };

  let activeTrials = 0;
  let expiredTrials = 0;
  let notStartedTrials = 0;

  shopsData.forEach((s) => {
    if (s.status === "active" && s.plan !== "free") {
      activePaidSubs++;
      mrr += PLAN_PRICES[s.plan as Plan] || 0;
    }
    planDistribution[s.plan as Plan] = (planDistribution[s.plan as Plan] || 0) + 1;

    if (s.trialState === "ACTIVE") activeTrials++;
    else if (s.trialState === "EXPIRED") expiredTrials++;
    else notStartedTrials++;
  });

  let purchaseRevenue = 0;
  sectionPurchases.forEach((p) => {
    if (p.status === "active") {
      const sec = SECTIONS.find((sec) => sec.id === p.sectionId);
      if (sec) {
        purchaseRevenue += sec.price;
      }
    }
  });

  const result = {
    shops: shopsData,
    allInstalledList,
    installedTemplatesList,
    allSavedList,
    allPurchasedList,
    metrics: {
      totalShops,
      activePaidSubs,
      mrr,
      purchaseRevenue,
      planDistribution,
      totalInstalledSections: installedSections.length,
      totalInstalledTemplates: installedTemplatesList.length,
      totalRegularSections: allInstalledList.filter((i: any) => !i.isTemplate).length,
      totalSavedSections: savedSections.length,
      pendingCustomRequests: customRequests.filter((r) => r.status === "pending" || r.status === "reviewing").length,
      pendingShowcases: showcaseSubmissions.filter((s) => !s.isApproved).length,
      totalPurchases: sectionPurchases.length,
      pendingStoreEnquiries: storeEnquiries.filter((e) => e.status === "pending" || e.status === "reviewing").length,
      activeTrials,
      expiredTrials,
      notStartedTrials,
      totalTrials: activeTrials + expiredTrials,
    },
    customRequests,
    showcaseSubmissions,
    sectionIdeas,
    sectionPurchases,
    storeEnquiries,
    broadcastHistory,
    freeSectionConfig: await (async () => {
      let config: any = { currentSectionId: "collection-arch-slider", timeLeftSeconds: 0, nextSectionId: "" };
      let activeSectionName = "Collection Arch Slider";
      let activeSectionId = "collection-arch-slider";
      try {
        config = await getFreeSectionConfig();
        activeSectionName = getSectionDetails(config.currentSectionId).name;
        activeSectionId = config.currentSectionId;
      } catch (e) {
        console.error("[admin loader] DB unreachable for free section config:", e);
      }

      const claimedPurchases = sectionPurchases.filter(
        (p) => (p.sectionId === activeSectionId || p.chargeId === "monthly_reward_claim") && p.status === "active"
      );
      const claimsMap = new Map(claimedPurchases.map(p => [p.shop, p.purchasedAt]));
      const shopClaimsList = uniqueShops.map((shopName) => {
        const claimedAt = claimsMap.get(shopName);
        return {
          shop: shopName,
          claimed: !!claimedAt,
          claimedAt: claimedAt ? new Date(claimedAt).toLocaleString() : null
        };
      });
      return {
        ...config,
        activeSectionName,
        shopClaimsList
      };
    })(),
  };

  return result;
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session: currentSession } = await authenticate.admin(request);
  const currentShop = currentSession.shop;
  invalidateShopCache(currentShop);
  setCached(`admin_loader_${currentShop}`, null, 0);

  const isAdmin = await verifyAdminAccess(currentShop);
  if (!isAdmin) {
    return { error: "Unauthorized" };
  }

  const formData = await request.formData();
  const actionType = formData.get("actionType") as string;

  if (actionType === "extend_trial") {
    const targetShop = formData.get("shop") as string;
    if (!targetShop) return { error: "Missing shop parameter" };
    const { activateShopTrial } = await import("../utils/trialHelper.server");
    await activateShopTrial(targetShop);
    invalidateShopCache(targetShop);
    return { success: true, message: `Successfully reset 7-day trial for ${targetShop}` };
  }

  if (actionType === "reset_trial_not_started") {
    const targetShop = formData.get("shop") as string;
    if (!targetShop) return { error: "Missing shop parameter" };
    const { resetTrialToNotStarted } = await import("../utils/trialHelper.server");
    await resetTrialToNotStarted(targetShop);
    invalidateShopCache(targetShop);
    return { success: true, message: `Successfully reset trial to Not Started for ${targetShop}` };
  }

  if (actionType === "updatePlan") {
    const targetShop = formData.get("shop") as string;
    const newPlan = formData.get("plan") as Plan;

    if (!targetShop || !newPlan) {
      return { error: "Missing required fields" };
    }

    try {
      const sessions = await db.session.findMany({ where: { shop: targetShop } });
      const targetSession = sessions.find((s) => s.accessToken);
      
      if (!targetSession) {
        return { error: "No active session found for this shop" };
      }

      const { admin } = await shopify.unauthenticated.admin(targetShop);

      if (newPlan === "free") {
        await upsertSubscription(targetShop, "free", "admin-override", "cancelled");
        await revokePaidSections(targetShop, admin, targetSession.accessToken);
      } else {
        await upsertSubscription(targetShop, newPlan, "admin-override", "active");
        await syncSectionMetafieldsForPlan(targetShop, admin, newPlan);
      }

      return { success: true, message: `Successfully updated ${targetShop} to ${newPlan}` };
    } catch (e: any) {
      return { error: e.message || "Failed to update subscription" };
    }
  }

  if (actionType === "uninstallApp") {
    const targetShop = formData.get("shop") as string;

    if (!targetShop) {
      return { error: "Missing required fields" };
    }

    try {
      const sessions = await db.session.findMany({ where: { shop: targetShop } });
      const targetSession = sessions.find((s) => s.accessToken);

      // 1. Get Shopify offline admin context and trigger appUninstall mutation
      if (targetSession) {
        try {
          const { admin } = await shopify.unauthenticated.admin(targetShop);
          const response = await admin.graphql(`
            mutation {
              appUninstall {
                userErrors {
                  field
                  message
                }
              }
            }
          `);

          const resJson = await response.json() as any;
          const userErrors = resJson?.data?.appUninstall?.userErrors;

          if (userErrors && userErrors.length > 0) {
            console.error(`Shopify appUninstall returned user errors:`, userErrors);
          }
        } catch (shopifyErr: any) {
          console.error(`Failed to trigger shopify appUninstall for ${targetShop}:`, shopifyErr);
        }
      }

      // 2. Perform local cleanup to give immediate UI response and clean data even if webhook delay or fails
      await Promise.all([
        db.session.deleteMany({ where: { shop: targetShop } }),
        db.installedSection.deleteMany({ where: { shop: targetShop } }),
        db.savedSection.deleteMany({ where: { shop: targetShop } }),
        (db as any).sectionPurchase.deleteMany({ where: { shop: targetShop } }),
        (db as any).shopSubscription.deleteMany({ where: { shop: targetShop } }),
      ]);

      return { success: true, message: `Successfully uninstalled Prime Section Hub from ${targetShop}` };
    } catch (e: any) {
      return { error: e.message || "Failed to uninstall app" };
    }
  }

  if (actionType === "approveShowcase") {
    const id = formData.get("id") as string;
    const approve = formData.get("approve") === "true";
    try {
      await db.storeShowcase.update({
        where: { id },
        data: { isApproved: approve },
      });
      return { success: true, message: `Showcase item ${approve ? "approved" : "unapproved"}` };
    } catch (e: any) {
      return { error: e.message || "Failed to update showcase" };
    }
  }

  if (actionType === "bulkApproveShowcases") {
    const idsStr = formData.get("ids") as string;
    const approve = formData.get("approve") === "true";
    const ids = idsStr ? idsStr.split(",").filter(Boolean) : [];
    if (ids.length === 0) return { error: "No showcase items selected" };
    try {
      await db.storeShowcase.updateMany({
        where: { id: { in: ids } },
        data: { isApproved: approve },
      });
      return { success: true, message: `Successfully ${approve ? "approved" : "unapproved"} ${ids.length} showcase items` };
    } catch (e: any) {
      return { error: e.message || "Failed bulk showcase update" };
    }
  }

  if (actionType === "bulkDeleteShowcases") {
    const idsStr = formData.get("ids") as string;
    const ids = idsStr ? idsStr.split(",").filter(Boolean) : [];
    if (ids.length === 0) return { error: "No showcase items selected" };
    try {
      await db.storeShowcase.deleteMany({
        where: { id: { in: ids } },
      });
      return { success: true, message: `Successfully deleted ${ids.length} showcase submissions` };
    } catch (e: any) {
      return { error: e.message || "Failed bulk delete showcases" };
    }
  }

  if (actionType === "updateRequestStatus") {
    const id = formData.get("id") as string;
    const status = formData.get("status") as string;
    try {
      await db.customSectionRequest.update({
        where: { id },
        data: { status },
      });
      return { success: true, message: `Custom request status updated to ${status}` };
    } catch (e: any) {
      return { error: e.message || "Failed to update custom request" };
    }
  }

  if (actionType === "bulkUpdateRequestsStatus") {
    const idsStr = formData.get("ids") as string;
    const status = formData.get("status") as string;
    const ids = idsStr ? idsStr.split(",").filter(Boolean) : [];
    if (ids.length === 0) return { error: "No code requests selected" };
    try {
      await db.customSectionRequest.updateMany({
        where: { id: { in: ids } },
        data: { status },
      });
      return { success: true, message: `Successfully updated ${ids.length} code requests to ${status}` };
    } catch (e: any) {
      return { error: e.message || "Failed bulk update requests" };
    }
  }

  if (actionType === "bulkDeleteRequests") {
    const idsStr = formData.get("ids") as string;
    const ids = idsStr ? idsStr.split(",").filter(Boolean) : [];
    if (ids.length === 0) return { error: "No code requests selected" };
    try {
      await db.customSectionRequest.deleteMany({
        where: { id: { in: ids } },
      });
      return { success: true, message: `Successfully deleted ${ids.length} code requests` };
    } catch (e: any) {
      return { error: e.message || "Failed bulk delete requests" };
    }
  }

  if (actionType === "updateIdeaStatus") {
    const id = formData.get("id") as string;
    const status = formData.get("status") as string;
    try {
      await db.sectionIdea.update({
        where: { id },
        data: { status },
      });
      return { success: true, message: `Idea status updated to ${status}` };
    } catch (e: any) {
      return { error: e.message || "Failed to update idea status" };
    }
  }

  if (actionType === "bulkUpdateIdeasStatus") {
    const idsStr = formData.get("ids") as string;
    const status = formData.get("status") as string;
    const ids = idsStr ? idsStr.split(",").filter(Boolean) : [];
    if (ids.length === 0) return { error: "No ideas selected" };
    try {
      await db.sectionIdea.updateMany({
        where: { id: { in: ids } },
        data: { status },
      });
      return { success: true, message: `Successfully updated ${ids.length} ideas to ${status}` };
    } catch (e: any) {
      return { error: e.message || "Failed bulk update ideas" };
    }
  }

  if (actionType === "bulkDeleteIdeas") {
    const idsStr = formData.get("ids") as string;
    const ids = idsStr ? idsStr.split(",").filter(Boolean) : [];
    if (ids.length === 0) return { error: "No ideas selected" };
    try {
      await db.sectionVote.deleteMany({
        where: { ideaId: { in: ids } },
      });
      await db.sectionIdea.deleteMany({
        where: { id: { in: ids } },
      });
      return { success: true, message: `Successfully deleted ${ids.length} section ideas` };
    } catch (e: any) {
      return { error: e.message || "Failed bulk delete ideas" };
    }
  }

  if (actionType === "addAdminIdea") {
    const title = formData.get("title") as string;
    const description = formData.get("description") as string;
    const initialVotes = parseInt((formData.get("votes") as string) || "1", 10);
    const status = (formData.get("status") as string) || "open";

    if (!title || title.trim() === "") {
      return { error: "Title is required" };
    }

    try {
      await db.sectionIdea.create({
        data: {
          title: title.trim(),
          description: description?.trim() || "",
          votes: isNaN(initialVotes) ? 1 : initialVotes,
          status,
        },
      });
      return { success: true, message: `New section idea "${title.trim()}" created successfully!` };
    } catch (e: any) {
      return { error: e.message || "Failed to create section idea" };
    }
  }

  if (actionType === "deleteIdea") {
    const id = formData.get("id") as string;
    try {
      await db.sectionVote.deleteMany({
        where: { ideaId: id },
      });
      await db.sectionIdea.delete({
        where: { id },
      });
      return { success: true, message: "Section idea deleted successfully" };
    } catch (e: any) {
      return { error: e.message || "Failed to delete section idea" };
    }
  }

  if (actionType === "updateEnquiryStatus") {
    const id = formData.get("id") as string;
    const status = formData.get("status") as string;
    try {
      await db.customStoreEnquiry.update({
        where: { id },
        data: { status },
      });
      return { success: true, message: `Enquiry status updated to ${status}` };
    } catch (e: any) {
      return { error: e.message || "Failed to update enquiry status" };
    }
  }

  if (actionType === "bulkUpdateEnquiriesStatus") {
    const idsStr = formData.get("ids") as string;
    const status = formData.get("status") as string;
    const ids = idsStr ? idsStr.split(",").filter(Boolean) : [];
    if (ids.length === 0) return { error: "No enquiries selected" };
    try {
      await db.customStoreEnquiry.updateMany({
        where: { id: { in: ids } },
        data: { status },
      });
      return { success: true, message: `Successfully updated ${ids.length} store enquiries to ${status}` };
    } catch (e: any) {
      return { error: e.message || "Failed bulk update enquiries" };
    }
  }

  if (actionType === "bulkDeleteEnquiries") {
    const idsStr = formData.get("ids") as string;
    const ids = idsStr ? idsStr.split(",").filter(Boolean) : [];
    if (ids.length === 0) return { error: "No enquiries selected" };
    try {
      await db.customStoreEnquiry.deleteMany({
        where: { id: { in: ids } },
      });
      return { success: true, message: `Successfully deleted ${ids.length} store enquiries` };
    } catch (e: any) {
      return { error: e.message || "Failed bulk delete enquiries" };
    }
  }

  if (actionType === "deleteRequest") {
    const id = formData.get("id") as string;
    try {
      await db.customSectionRequest.delete({ where: { id } });
      return { success: true, message: "Code request deleted successfully" };
    } catch (e: any) {
      return { error: e.message || "Failed to delete request" };
    }
  }

  if (actionType === "deleteEnquiry") {
    const id = formData.get("id") as string;
    try {
      await db.customStoreEnquiry.delete({ where: { id } });
      return { success: true, message: "Store enquiry deleted successfully" };
    } catch (e: any) {
      return { error: e.message || "Failed to delete enquiry" };
    }
  }

  if (actionType === "deleteShowcase") {
    const id = formData.get("id") as string;
    try {
      await db.storeShowcase.delete({ where: { id } });
      return { success: true, message: "Showcase submission deleted successfully" };
    } catch (e: any) {
      return { error: e.message || "Failed to delete showcase" };
    }
  }

  if (actionType === "deleteBroadcast") {
    const id = formData.get("id") as string;
    try {
      await (db as any).latestBroadcast.delete({ where: { id } });
      return { success: true, message: "Broadcast alert deleted successfully" };
    } catch (e: any) {
      return { error: e.message || "Failed to delete broadcast" };
    }
  }

  if (actionType === "admin_broadcast_push") {
    const title = (formData.get("title") as string)?.trim();
    const body = (formData.get("body") as string)?.trim();
    const url = (formData.get("url") as string)?.trim() || null;

    if (!title || !body) {
      return { error: "Notification Title and Message Body are required." };
    }

    try {
      // 1. Always persist broadcast into database first
      // This guarantees all 44 stores receive it in-app and upon app load/focus
      await (db as any).latestBroadcast.create({
        data: { title, body, url: url || undefined },
      });

      // 2. Fetch existing subscriptions from database
      const subscribers = await (db as any).pushSubscription.findMany().catch(() => []);
      const realOneSignalIds = subscribers
        .map((sub: any) => sub.playerId)
        .filter((id: string) => id && !id.startsWith("native_") && id.includes("-"));

      const appId = process.env.ONESIGNAL_APP_ID;
      const apiKey = process.env.ONESIGNAL_REST_API_KEY;

      let oneSignalSent = false;
      let oneSignalRecipients = 0;
      let oneSignalNote = "";

      // 3. Attempt external OneSignal push notification if API keys configured
      if (appId && apiKey) {
        try {
          const basePayload: Record<string, any> = {
            app_id: appId,
            headings: { en: title },
            contents: { en: body },
          };
          if (url) {
            basePayload.url = url;
          }

          // Try targeting explicit subscription IDs if available, else target default segment
          const payloadToSend: Record<string, any> = { ...basePayload };
          if (realOneSignalIds.length > 0) {
            payloadToSend.include_subscription_ids = realOneSignalIds;
          } else {
            payloadToSend.included_segments = ["Total Subscriptions"];
          }

          let res = await fetch("https://onesignal.com/api/v1/notifications", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Key ${apiKey}`,
            },
            body: JSON.stringify(payloadToSend),
          });

          let resJson = (await res.json()) as any;

          // If targeting specific subscription IDs returned errors, retry with default segment
          if (realOneSignalIds.length > 0 && resJson?.errors && !resJson.id) {
            const fallbackPayload = {
              ...basePayload,
              included_segments: ["Total Subscriptions"],
            };
            res = await fetch("https://onesignal.com/api/v1/notifications", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Key ${apiKey}`,
              },
              body: JSON.stringify(fallbackPayload),
            });
            resJson = (await res.json()) as any;
          }

          if (res.ok && resJson.id && !resJson.errors) {
            oneSignalSent = true;
            oneSignalRecipients = resJson.recipients || realOneSignalIds.length || 0;
          } else if (resJson?.errors) {
            const errStr = Array.isArray(resJson.errors) ? resJson.errors.join(", ") : JSON.stringify(resJson.errors);
            console.warn("[admin_broadcast_push] OneSignal advisory:", errStr);
            if (errStr.includes("not subscribed") || errStr.includes("All included players")) {
              oneSignalNote = "0 active external browser subscribers currently registered in OneSignal";
            } else {
              oneSignalNote = `OneSignal note: ${errStr}`;
            }
          }
        } catch (osErr: any) {
          console.warn("[admin_broadcast_push] OneSignal network error:", osErr.message);
          oneSignalNote = "OneSignal push server connection timed out";
        }
      }

      // 4. Return clean, reassuring success feedback
      if (oneSignalSent && oneSignalRecipients > 0) {
        return {
          success: true,
          message: `Broadcast sent! Delivered to ${oneSignalRecipients} browser push subscriber(s) and published in-app for all stores.`,
        };
      } else {
        return {
          success: true,
          message: `Broadcast published successfully! Live in-app for all merchants.${oneSignalNote ? ` (${oneSignalNote})` : ""}`,
        };
      }
    } catch (err: any) {
      console.error("[admin_broadcast_push] Broadcast error:", err);
      return { error: err.message || "Failed to publish broadcast notification." };
    }
  }

  if (actionType === "updateFreeSection") {
    const currentSectionId = (formData.get("currentSectionId") as string) || "";
    const nextSectionId = (formData.get("nextSectionId") as string) || "";
    const resetCycle = formData.get("resetCycle") === "true";
    await updateFreeSectionSettings({ currentSectionId, nextSectionId, resetCycle });
    return { success: true, message: "Free section reward settings successfully updated!" };
  }

  return { error: "Invalid action" };
};

export default function AdminDashboard() {
  const {
    shops,
    allInstalledList = [],
    installedTemplatesList = [],
    allSavedList = [],
    allPurchasedList = [],
    metrics,
    customRequests,
    showcaseSubmissions,
    sectionIdeas,
    sectionPurchases,
    storeEnquiries,
    broadcastHistory,
    freeSectionConfig,
  } = useLoaderData<any>();
  const submit = useSubmit();
  const navigation = useNavigation();
  const actionData = useActionData<typeof action>();

  const [activeTab, setActiveTab] = useState<
    "installs" | "stores" | "templates" | "saved" | "purchased" | "showcases" | "requests" | "ideas" | "enquiries" | "notifications" | "rewards"
  >("installs");
  const [expandedShop, setExpandedShop] = useState<string | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // --- BULK SELECTION STATES ---
  const [selectedShowcases, setSelectedShowcases] = useState<Set<string>>(new Set());
  const [selectedRequests, setSelectedRequests] = useState<Set<string>>(new Set());
  const [selectedIdeas, setSelectedIdeas] = useState<Set<string>>(new Set());
  const [selectedEnquiries, setSelectedEnquiries] = useState<Set<string>>(new Set());

  // --- SUB-TAB SEARCH & FILTER STATES ---
  const [installsSearch, setInstallsSearch] = useState("");
  const [installsTypeFilter, setInstallsTypeFilter] = useState<"all" | "template" | "section" | "active">("all");
  const [pageInstalls, setPageInstalls] = useState<number>(1);

  const [searchQuery, setSearchQuery] = useState("");
  const [storeFilter, setStoreFilter] = useState<"all" | "active" | "trial" | "free" | "expired" | "push">("all");
  const [pageStores, setPageStores] = useState<number>(1);

  const [templateSearch, setTemplateSearch] = useState("");
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<string>("all");
  const [pageTemplates, setPageTemplates] = useState<number>(1);

  const [savedSearch, setSavedSearch] = useState("");
  const [pageSaved, setPageSaved] = useState<number>(1);

  const [purchasedSearch, setPurchasedSearch] = useState("");
  const [pagePurchased, setPagePurchased] = useState<number>(1);

  const [showcaseSearch, setShowcaseSearch] = useState("");
  const [pageShowcases, setPageShowcases] = useState<number>(1);

  const [requestSearch, setRequestSearch] = useState("");
  const [pageRequests, setPageRequests] = useState<number>(1);

  const [ideaSearch, setIdeaSearch] = useState("");
  const [pageIdeas, setPageIdeas] = useState<number>(1);

  const [enquirySearch, setEnquirySearch] = useState("");
  const [pageEnquiries, setPageEnquiries] = useState<number>(1);

  const [claimsSearch, setClaimsSearch] = useState("");
  const [claimsFilter, setClaimsFilter] = useState<"all" | "claimed" | "unclaimed">("all");
  const [pageClaims, setPageClaims] = useState<number>(1);

  // --- PAGINATION STATES ---
  const [pageSize, setPageSize] = useState<number>(15);

  const showToast = (message: string, type: "success" | "error" | "info" = "success") => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = null;
    }
    setToast({ message, type });
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
      toastTimeoutRef.current = null;
    }, 4500);
  };

  const dismissToast = () => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = null;
    }
    setToast(null);
  };

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  // Rewards config states
  const [currentSectionSelect, setCurrentSectionSelect] = useState(freeSectionConfig.currentSectionId || "");
  const [nextSectionSelect, setNextSectionSelect] = useState(freeSectionConfig.nextSectionId || "");
  const [resetCycleChecked, setResetCycleChecked] = useState(false);

  // Broadcast states
  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [broadcastBody, setBroadcastBody] = useState("");
  const [broadcastUrl, setBroadcastUrl] = useState("");

  useEffect(() => {
    setCurrentSectionSelect(freeSectionConfig.currentSectionId || "");
    setNextSectionSelect(freeSectionConfig.nextSectionId || "");
  }, [freeSectionConfig.currentSectionId, freeSectionConfig.nextSectionId]);

  useEffect(() => {
    if (actionData) {
      if (actionData.success && actionData.message) {
        showToast(actionData.message, "success");
        setBroadcastTitle("");
        setBroadcastBody("");
        setBroadcastUrl("");
      } else if (actionData.error) {
        showToast(actionData.error, "error");
      }
    }
  }, [actionData]);

  // --- BULK SELECTION HELPERS ---
  const toggleSelectShowcase = (id: string) => {
    setSelectedShowcases((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllShowcases = (items: any[]) => {
    if (selectedShowcases.size === items.length && items.length > 0) {
      setSelectedShowcases(new Set());
    } else {
      setSelectedShowcases(new Set(items.map((i) => i.id)));
    }
  };

  const toggleSelectRequest = (id: string) => {
    setSelectedRequests((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllRequests = (items: any[]) => {
    if (selectedRequests.size === items.length && items.length > 0) {
      setSelectedRequests(new Set());
    } else {
      setSelectedRequests(new Set(items.map((i) => i.id)));
    }
  };

  const toggleSelectIdea = (id: string) => {
    setSelectedIdeas((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllIdeas = (items: any[]) => {
    if (selectedIdeas.size === items.length && items.length > 0) {
      setSelectedIdeas(new Set());
    } else {
      setSelectedIdeas(new Set(items.map((i) => i.id)));
    }
  };

  const toggleSelectEnquiry = (id: string) => {
    setSelectedEnquiries((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllEnquiries = (items: any[]) => {
    if (selectedEnquiries.size === items.length && items.length > 0) {
      setSelectedEnquiries(new Set());
    } else {
      setSelectedEnquiries(new Set(items.map((i) => i.id)));
    }
  };

  // --- ACTION SUBMISSION HANDLERS ---
  const handleResetTrial = (shop: string) => {
    if (confirm(`Reset 7-Day Free Trial for ${shop} to start fresh from right now?`)) {
      submit({ actionType: "extend_trial", shop }, { method: "post" });
    }
  };

  const handleResetTrialNotStarted = (shop: string) => {
    if (confirm(`Reset trial state for ${shop} back to 'Not Started'?`)) {
      submit({ actionType: "reset_trial_not_started", shop }, { method: "post" });
    }
  };

  const handlePlanChange = (shop: string, newPlan: Plan) => {
    if (confirm(`Are you sure you want to change the plan for ${shop} to ${newPlan}?`)) {
      submit({ actionType: "updatePlan", shop, plan: newPlan }, { method: "post" });
    }
  };

  const handleForceUninstall = (shop: string) => {
    if (confirm(`DANGER: Are you sure you want to FORCE UNINSTALL Prime Section Hub from ${shop}?\n\nThis will revoke the OAuth token, trigger Shopify's internal uninstallation process, and purge all data records for this store from our database.\n\nThis action cannot be undone.`)) {
      submit({ actionType: "uninstallApp", shop }, { method: "post" });
    }
  };

  const handleShowcaseApproval = (id: string, approve: boolean) => {
    submit({ actionType: "approveShowcase", id, approve: String(approve) }, { method: "post" });
  };

  const handleBulkShowcaseApproval = (approve: boolean) => {
    if (selectedShowcases.size === 0) return;
    const ids = Array.from(selectedShowcases).join(",");
    submit({ actionType: "bulkApproveShowcases", ids, approve: String(approve) }, { method: "post" });
    setSelectedShowcases(new Set());
  };

  const handleBulkShowcaseDelete = () => {
    if (selectedShowcases.size === 0) return;
    if (confirm(`Are you sure you want to delete ${selectedShowcases.size} selected showcase items?`)) {
      const ids = Array.from(selectedShowcases).join(",");
      submit({ actionType: "bulkDeleteShowcases", ids }, { method: "post" });
      setSelectedShowcases(new Set());
    }
  };

  const handleRequestStatusChange = (id: string, status: string) => {
    submit({ actionType: "updateRequestStatus", id, status }, { method: "post" });
  };

  const handleBulkRequestStatusChange = (status: string) => {
    if (selectedRequests.size === 0) return;
    const ids = Array.from(selectedRequests).join(",");
    submit({ actionType: "bulkUpdateRequestsStatus", ids, status }, { method: "post" });
    setSelectedRequests(new Set());
  };

  const handleBulkRequestDelete = () => {
    if (selectedRequests.size === 0) return;
    if (confirm(`Are you sure you want to delete ${selectedRequests.size} selected code requests?`)) {
      const ids = Array.from(selectedRequests).join(",");
      submit({ actionType: "bulkDeleteRequests", ids }, { method: "post" });
      setSelectedRequests(new Set());
    }
  };

  const handleIdeaStatusChange = (id: string, status: string) => {
    submit({ actionType: "updateIdeaStatus", id, status }, { method: "post" });
  };

  const handleBulkIdeaStatusChange = (status: string) => {
    if (selectedIdeas.size === 0) return;
    const ids = Array.from(selectedIdeas).join(",");
    submit({ actionType: "bulkUpdateIdeasStatus", ids, status }, { method: "post" });
    setSelectedIdeas(new Set());
  };

  const handleBulkIdeaDelete = () => {
    if (selectedIdeas.size === 0) return;
    if (confirm(`Are you sure you want to delete ${selectedIdeas.size} selected section ideas?`)) {
      const ids = Array.from(selectedIdeas).join(",");
      submit({ actionType: "bulkDeleteIdeas", ids }, { method: "post" });
      setSelectedIdeas(new Set());
    }
  };

  const handleIdeaDelete = (id: string, title: string) => {
    if (confirm(`Are you sure you want to delete the idea "${title}"?\n\nThis will remove the idea and all recorded votes.`)) {
      submit({ actionType: "deleteIdea", id }, { method: "post" });
    }
  };

  const handleEnquiryStatusChange = (id: string, status: string) => {
    submit({ actionType: "updateEnquiryStatus", id, status }, { method: "post" });
  };

  const handleBulkEnquiryStatusChange = (status: string) => {
    if (selectedEnquiries.size === 0) return;
    const ids = Array.from(selectedEnquiries).join(",");
    submit({ actionType: "bulkUpdateEnquiriesStatus", ids, status }, { method: "post" });
    setSelectedEnquiries(new Set());
  };

  const handleBulkEnquiryDelete = () => {
    if (selectedEnquiries.size === 0) return;
    if (confirm(`Are you sure you want to delete ${selectedEnquiries.size} selected store enquiries?`)) {
      const ids = Array.from(selectedEnquiries).join(",");
      submit({ actionType: "bulkDeleteEnquiries", ids }, { method: "post" });
      setSelectedEnquiries(new Set());
    }
  };

  const handleRequestDelete = (id: string, shop: string) => {
    if (confirm(`Are you sure you want to delete this custom code request from ${shop}?`)) {
      submit({ actionType: "deleteRequest", id }, { method: "post" });
    }
  };

  const handleEnquiryDelete = (id: string, shop: string) => {
    if (confirm(`Are you sure you want to delete this store enquiry from ${shop}?`)) {
      submit({ actionType: "deleteEnquiry", id }, { method: "post" });
    }
  };

  const handleShowcaseDelete = (id: string, shop: string) => {
    if (confirm(`Are you sure you want to delete this showcase submission from ${shop}?`)) {
      submit({ actionType: "deleteShowcase", id }, { method: "post" });
    }
  };

  const handleDeleteBroadcast = (id: string) => {
    if (confirm("Are you sure you want to delete this broadcast alert history item?")) {
      submit({ actionType: "deleteBroadcast", id }, { method: "post" });
    }
  };

  const toggleShopExpand = (shop: string) => {
    setExpandedShop(expandedShop === shop ? null : shop);
  };

  // --- FILTERED DATA SETS ---
  const filteredShops = shops.filter((s: any) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      s.shop.toLowerCase().includes(q) ||
      (s.ownerName && s.ownerName.toLowerCase().includes(q)) ||
      (s.email && s.email.toLowerCase().includes(q)) ||
      (s.plan && s.plan.toLowerCase().includes(q));
    if (!matchesSearch) return false;
    if (storeFilter === "active") return s.status === "active" && s.plan !== "free";
    if (storeFilter === "free") return s.plan === "free";
    if (storeFilter === "expired") return s.isExpired || s.isUnauthorized;
    if (storeFilter === "push") return s.isPushSubscribed;
    if (storeFilter === "trial") return s.trialState === "ACTIVE";
    return true;
  });

  const filteredShowcases = showcaseSubmissions.filter((sub: any) => {
    const q = showcaseSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      sub.shop.toLowerCase().includes(q) ||
      (sub.storeUrl && sub.storeUrl.toLowerCase().includes(q)) ||
      (sub.description && sub.description.toLowerCase().includes(q)) ||
      (sub.stat && sub.stat.toLowerCase().includes(q))
    );
  });

  const filteredRequests = customRequests.filter((req: any) => {
    const q = requestSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      req.shop.toLowerCase().includes(q) ||
      (req.description && req.description.toLowerCase().includes(q)) ||
      (req.budget && req.budget.toLowerCase().includes(q)) ||
      (req.status && req.status.toLowerCase().includes(q))
    );
  });

  const filteredIdeas = sectionIdeas.filter((idea: any) => {
    const q = ideaSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      idea.title.toLowerCase().includes(q) ||
      (idea.description && idea.description.toLowerCase().includes(q)) ||
      (idea.status && idea.status.toLowerCase().includes(q))
    );
  });

  const filteredEnquiries = storeEnquiries.filter((enq: any) => {
    const q = enquirySearch.toLowerCase().trim();
    if (!q) return true;
    return (
      enq.shop.toLowerCase().includes(q) ||
      (enq.email && enq.email.toLowerCase().includes(q)) ||
      (enq.description && enq.description.toLowerCase().includes(q)) ||
      (enq.budget && enq.budget.toLowerCase().includes(q)) ||
      (enq.status && enq.status.toLowerCase().includes(q))
    );
  });

  const filteredClaims = (freeSectionConfig.shopClaimsList || []).filter((item: any) => {
    const q = claimsSearch.toLowerCase().trim();
    const matchesQuery = !q || item.shop.toLowerCase().includes(q);
    if (!matchesQuery) return false;
    if (claimsFilter === "claimed") return item.claimed;
    if (claimsFilter === "unclaimed") return !item.claimed;
    return true;
  });

  const filteredAllInstalls = (allInstalledList || []).filter((item: any) => {
    const q = installsSearch.toLowerCase().trim();
    const matchesQuery =
      !q ||
      item.shop?.toLowerCase().includes(q) ||
      item.sectionName?.toLowerCase().includes(q) ||
      item.category?.toLowerCase().includes(q) ||
      item.sectionId?.toLowerCase().includes(q);
    if (!matchesQuery) return false;
    if (installsTypeFilter === "template") return item.isTemplate;
    if (installsTypeFilter === "section") return !item.isTemplate;
    if (installsTypeFilter === "active") return item.isActive;
    return true;
  });

  const filteredTemplates = (installedTemplatesList || []).filter((item: any) => {
    const q = templateSearch.toLowerCase().trim();
    const matchesQuery =
      !q ||
      item.shop?.toLowerCase().includes(q) ||
      item.sectionName?.toLowerCase().includes(q) ||
      item.category?.toLowerCase().includes(q);
    if (!matchesQuery) return false;
    if (templateCategoryFilter !== "all") {
      return item.category?.toLowerCase().includes(templateCategoryFilter.toLowerCase());
    }
    return true;
  });

  const filteredAllSaved = (allSavedList || []).filter((item: any) => {
    const q = savedSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      item.shop?.toLowerCase().includes(q) ||
      item.sectionName?.toLowerCase().includes(q) ||
      item.category?.toLowerCase().includes(q)
    );
  });

  const filteredAllPurchased = (allPurchasedList || []).filter((item: any) => {
    const q = purchasedSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      item.shop?.toLowerCase().includes(q) ||
      item.sectionName?.toLowerCase().includes(q)
    );
  });

  // --- PAGINATION COMPONENT ---
  function PaginationControls({
    currentPage,
    totalItems,
    pageSize,
    onPageChange,
  }: {
    currentPage: number;
    totalItems: number;
    pageSize: number;
    onPageChange: (p: number) => void;
  }) {
    const totalPages = Math.ceil(totalItems / pageSize) || 1;
    if (totalPages <= 1) return null;

    return (
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "16px", paddingTop: "12px", borderTop: "1px solid #e2e8f0" }}>
        <span style={{ fontSize: "12px", color: "#64748b", fontWeight: "600" }}>
          Showing {(currentPage - 1) * pageSize + 1} - {Math.min(currentPage * pageSize, totalItems)} of {totalItems} items
        </span>
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            style={{
              padding: "4px 12px",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
              background: currentPage <= 1 ? "#f1f5f9" : "#ffffff",
              color: currentPage <= 1 ? "#94a3b8" : "#0f172a",
              fontSize: "12px",
              fontWeight: "bold",
              cursor: currentPage <= 1 ? "not-allowed" : "pointer",
            }}
          >
            Previous
          </button>
          <span style={{ fontSize: "12px", fontWeight: "700", color: "#0f172a" }}>
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            style={{
              padding: "4px 12px",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
              background: currentPage >= totalPages ? "#f1f5f9" : "#ffffff",
              color: currentPage >= totalPages ? "#94a3b8" : "#0f172a",
              fontSize: "12px",
              fontWeight: "bold",
              cursor: currentPage >= totalPages ? "not-allowed" : "pointer",
            }}
          >
            Next
          </button>
        </div>
      </div>
    );
  }

  return (
    <Page fullWidth>
      <>
      {showProfileModal && (
        <div className="admin-modal-overlay" onClick={() => setShowProfileModal(false)}>
          <div className="admin-modal-card animate-zoom-in" onClick={(e) => e.stopPropagation()}>
            <button className="admin-modal-close" onClick={() => setShowProfileModal(false)}>X</button>
            <div className="admin-modal-profile-header">
              <div className="large-profile-photo-wrapper">
                <img src={adminPhoto} alt="Admin Profile" className="large-profile-photo" />
              </div>
              <h3>Super Admin Dashboard</h3>
              <span className="role-tag">Shopify App Administrator</span>
            </div>
            <div className="admin-modal-details">
              <div className="detail-item">
                <span className="label">System Status:</span>
                <span className="value status-online">● Active &amp; Operational</span>
              </div>
              <div className="detail-item">
                <span className="label">Registered Merchants:</span>
                <span className="value">{metrics.totalShops} Active Stores</span>
              </div>
              <div className="detail-item">
                <span className="label">Access Scope:</span>
                <span className="value">Super Administrator Overrides</span>
              </div>
              <div className="detail-item">
                <span className="label">Framework:</span>
                <span className="value path-value">React Router v7 + Shopify App Bridge</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="admin-container">
        {/* PREMIUM HEADER */}
        <div className="admin-glass-header">
          <div className="header-meta">
            <div className="app-badge">
              
              <span>Prime Section Hub Admin</span>
            </div>
            {navigation.state !== "idle" ? (
              <div className="syncing-indicator">
                <span className="spinner-dot" />
                <span>Updating Database...</span>
              </div>
            ) : (
              <div className="syncing-indicator static">
                <span className="green-dot" />
                <span>Live Overrides Enabled</span>
              </div>
            )}
          </div>
          <div className="header-main-title-container">
            <div className="admin-profile-photo-wrapper" onClick={() => setShowProfileModal(true)} style={{ cursor: "pointer" }}>
              <img src={adminPhoto} alt="Admin Profile" className="admin-profile-photo" />
            </div>
            <div className="header-main-title">
              <h1>Command Dashboard</h1>
              <p>Monitor installed bases, sync plans, custom designs, and approvals.</p>
            </div>
          </div>
        </div>

        {/* PROGRESSIVE REMINDER ALERTS FOR MONTHLY FREE SECTION */}
        {(() => {
          if (bannerDismissed) return null;

          const timeLeftSeconds = freeSectionConfig.timeLeftSeconds;
          const daysLeft = Math.floor(timeLeftSeconds / (3600 * 24));
          const nextScheduled = !!freeSectionConfig.nextSectionId;

          // If next month's section is already scheduled, no warning banner needed on top of the dashboard
          if (nextScheduled) return null;

          let bannerBg = "";
          let bannerBorder = "";
          let bannerColor = "";
          let bannerText = "";

          if (daysLeft < 1) {
            bannerBg = "#fef2f2";
            bannerBorder = "#fca5a5";
            bannerColor = "#991b1b";
            bannerText = "⚠️ Urgent: Current Monthly free section cycle ends in less than 24 hours! Configure next month's reward section.";
          } else if (daysLeft <= 3) {
            bannerBg = "#fff7ed";
            bannerBorder = "#fdba74";
            bannerColor = "#c2410c";
            bannerText = `⚠️ Critical: Only ${daysLeft} days remaining! Please configure next month's free section in the "Monthly Reward Config" tab.`;
          } else if (daysLeft <= 5) {
            bannerBg = "#fefce8";
            bannerBorder = "#fde047";
            bannerColor = "#854d0e";
            bannerText = `⚠️ Reminder: Only ${daysLeft} days remaining! Remember to configure next month's free section soon.`;
          } else {
            return null;
          }

          return (
            <div 
              style={{
                background: bannerBg,
                border: `1.5px solid ${bannerBorder}`,
                color: bannerColor,
                padding: "14px 20px",
                borderRadius: "14px",
                marginBottom: "24px",
                fontSize: "13.5px",
                fontWeight: "700",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.02)"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span>{bannerText}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <button 
                  type="button"
                  onClick={() => {
                    setActiveTab("rewards");
                    showToast("Navigated to Monthly Reward Config", "info");
                  }}
                  style={{
                    background: bannerColor,
                    color: "#fff",
                    border: "none",
                    borderRadius: "8px",
                    padding: "7px 16px",
                    fontSize: "12px",
                    fontWeight: "bold",
                    cursor: "pointer"
                  }}
                >
                  Configure Now
                </button>
                <button
                  type="button"
                  onClick={() => setBannerDismissed(true)}
                  aria-label="Dismiss banner"
                  style={{
                    background: "transparent",
                    color: bannerColor,
                    border: "none",
                    fontSize: "16px",
                    fontWeight: "bold",
                    cursor: "pointer",
                    padding: "4px 8px",
                    borderRadius: "6px",
                    opacity: 0.7,
                    lineHeight: 1
                  }}
                  title="Dismiss"
                >
                  ✕
                </button>
              </div>
            </div>
          );
        })()}

        {/* METRICS ROW */}
        <div className="admin-metrics-grid">
          {/* CARD 1 */}
          <div className="metric-card-glass">
            <div className="m-card-body">
              <div className="m-numbers">
                <span className="m-title">Registered Stores</span>
                <h3>{metrics.totalShops}</h3>
                <p>{metrics.activeTrials > 0 ? `${metrics.activeTrials} in active trial · ` : ""}{metrics.totalInstalledSections} sections installed</p>
              </div>
            </div>
          </div>

          {/* CARD 2 */}
          <div className="metric-card-glass featured">
            <div className="m-card-body">
              <div className="m-numbers">
                <span className="m-title">Est. Monthly Revenue</span>
                <h3>${metrics.mrr}</h3>
                <p>{metrics.activePaidSubs} active subscribers · ${metrics.purchaseRevenue} section sales</p>
              </div>
            </div>
          </div>

          {/* CARD 3 */}
          <div className="metric-card-glass">
            <div className="m-card-body">
              <div className="m-numbers">
                <span className="m-title">Plan Distribution</span>
                <div className="dist-chips-grid">
                  <span className="dist-chip free">Free: {metrics.planDistribution.free}</span>
                  <span className="dist-chip starter">Prime Section Hub Plus: {metrics.planDistribution.starter}</span>
                  {metrics.activeTrials > 0 && (
                    <span className="dist-chip" style={{ background: "#f1f5f9", color: "#334155" }}>In Trial: {metrics.activeTrials}</span>
                  )}
                  {(metrics.planDistribution.growth > 0 || metrics.planDistribution.all_access > 0) && (
                    <>
                      <span className="dist-chip growth">Growth: {metrics.planDistribution.growth}</span>
                      <span className="dist-chip all">All-Access: {metrics.planDistribution.all_access}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* CARD 4 */}
          <div className="metric-card-glass">
            <div className="m-card-body">
              <div className="m-numbers">
                <span className="m-title">Total Sections Installed</span>
                <h3>{metrics.totalInstalledSections || 0}</h3>
                <p>{metrics.totalRegularSections || 0} section designs · {metrics.totalInstalledTemplates || 0} template stacks</p>
              </div>
            </div>
          </div>

          {/* CARD 5 */}
          <div className="metric-card-glass">
            <div className="m-card-body">
              <div className="m-numbers">
                <span className="m-title">Saved &amp; Purchases</span>
                <h3>{metrics.totalSavedSections || 0} Saved</h3>
                <p>{metrics.totalPurchases || 0} purchased sections · ${metrics.purchaseRevenue} sales</p>
              </div>
            </div>
          </div>


        </div>

        {/* INTERACTIVE CONTROLS PANEL */}
        <div className="main-panel-glass">
          <div className="panel-controls">
            <div className="tabs-navigation">
              <button
                onClick={() => setActiveTab("installs")}
                className={`tab-btn ${activeTab === "installs" ? "active" : ""}`}
                style={{ fontWeight: "800" }}
              >
                All Installed Sections ({allInstalledList.length})
              </button>
              <button
                onClick={() => setActiveTab("stores")}
                className={`tab-btn ${activeTab === "stores" ? "active" : ""}`}
              >
                Connected Stores ({metrics.totalShops})
              </button>
              <button
                onClick={() => setActiveTab("templates")}
                className={`tab-btn ${activeTab === "templates" ? "active" : ""}`}
              >
                Homepage Templates ({installedTemplatesList.length})
              </button>
              <button
                onClick={() => setActiveTab("saved")}
                className={`tab-btn ${activeTab === "saved" ? "active" : ""}`}
              >
                Bookmarked ({allSavedList.length})
              </button>
              <button
                onClick={() => setActiveTab("purchased")}
                className={`tab-btn ${activeTab === "purchased" ? "active" : ""}`}
              >
                Purchased ({allPurchasedList.length})
              </button>
              <button
                onClick={() => setActiveTab("showcases")}
                className={`tab-btn ${activeTab === "showcases" ? "active" : ""}`}
              >
                Public Showcases {metrics.pendingShowcases > 0 && <span className="badge-alert">{metrics.pendingShowcases}</span>}
              </button>
              <button
                onClick={() => setActiveTab("requests")}
                className={`tab-btn ${activeTab === "requests" ? "active" : ""}`}
              >
                Code Requests {metrics.pendingCustomRequests > 0 && <span className="badge-alert">{metrics.pendingCustomRequests}</span>}
              </button>
              <button
                onClick={() => setActiveTab("ideas")}
                className={`tab-btn ${activeTab === "ideas" ? "active" : ""}`}
              >
                Voted Ideas ({sectionIdeas.length})
              </button>
              <button
                onClick={() => setActiveTab("enquiries")}
                className={`tab-btn ${activeTab === "enquiries" ? "active" : ""}`}
              >
                Store Enquiries {metrics.pendingStoreEnquiries > 0 && <span className="badge-alert">{metrics.pendingStoreEnquiries}</span>}
              </button>
              <button
                onClick={() => setActiveTab("notifications")}
                className={`tab-btn ${activeTab === "notifications" ? "active" : ""}`}
              >
                Broadcast Alerts
              </button>
              <button
                onClick={() => setActiveTab("rewards")}
                className={`tab-btn ${activeTab === "rewards" ? "active" : ""}`}
              >
                Monthly Reward Config
              </button>
            </div>

            {/* TAB-SPECIFIC CONTROLS & SEARCH */}
            {activeTab === "installs" && (
              <div style={{ display: "flex", gap: "12px", alignItems: "center", width: "100%", marginTop: "12px" }}>
                <div className="search-wrapper" style={{ flex: 1 }}>
                  <img src={searchIcon} className="search-icon-img" alt="search" />
                  <input
                    type="text"
                    placeholder="Search installs by store domain, section name, category, or ID..."
                    value={installsSearch}
                    onChange={(e) => { setInstallsSearch(e.target.value); setPageInstalls(1); }}
                    className="search-input"
                  />
                </div>
                <div style={{ display: "flex", gap: "6px" }}>
                  {(["all", "template", "section", "active"] as const).map((filterKey) => (
                    <button
                      key={filterKey}
                      type="button"
                      onClick={() => { setInstallsTypeFilter(filterKey); setPageInstalls(1); }}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "8px",
                        fontSize: "12px",
                        fontWeight: "700",
                        border: "1px solid #cbd5e1",
                        background: installsTypeFilter === filterKey ? "#111827" : "#ffffff",
                        color: installsTypeFilter === filterKey ? "#ffffff" : "#475569",
                        cursor: "pointer",
                      }}
                    >
                      {filterKey === "all"
                        ? `All (${allInstalledList.length})`
                        : filterKey === "template"
                        ? `Templates (${installedTemplatesList.length})`
                        : filterKey === "section"
                        ? `Sections (${allInstalledList.filter((i: any) => !i.isTemplate).length})`
                        : `Active (${allInstalledList.filter((i: any) => i.isActive).length})`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "saved" && (
              <div style={{ display: "flex", gap: "12px", alignItems: "center", width: "100%", marginTop: "12px" }}>
                <div className="search-wrapper" style={{ flex: 1 }}>
                  <img src={searchIcon} className="search-icon-img" alt="search" />
                  <input
                    type="text"
                    placeholder="Search saved/bookmarked sections by store domain or section name..."
                    value={savedSearch}
                    onChange={(e) => { setSavedSearch(e.target.value); setPageSaved(1); }}
                    className="search-input"
                  />
                </div>
              </div>
            )}

            {activeTab === "purchased" && (
              <div style={{ display: "flex", gap: "12px", alignItems: "center", width: "100%", marginTop: "12px" }}>
                <div className="search-wrapper" style={{ flex: 1 }}>
                  <img src={searchIcon} className="search-icon-img" alt="search" />
                  <input
                    type="text"
                    placeholder="Search purchased sections by store domain or section ID..."
                    value={purchasedSearch}
                    onChange={(e) => { setPurchasedSearch(e.target.value); setPagePurchased(1); }}
                    className="search-input"
                  />
                </div>
              </div>
            )}

            {activeTab === "templates" && (
              <div style={{ display: "flex", gap: "12px", alignItems: "center", width: "100%", marginTop: "12px" }}>
                <div className="search-wrapper" style={{ flex: 1 }}>
                  <img src={searchIcon} className="search-icon-img" alt="search" />
                  <input
                    type="text"
                    placeholder="Search installed templates by store domain, template name, or niche..."
                    value={templateSearch}
                    onChange={(e) => { setTemplateSearch(e.target.value); setPageTemplates(1); }}
                    className="search-input"
                  />
                </div>
                <div style={{ display: "flex", gap: "6px" }}>
                  {["all", "jewelry", "fashion", "beauty", "electronics"].map((catKey) => (
                    <button
                      key={catKey}
                      type="button"
                      onClick={() => { setTemplateCategoryFilter(catKey); setPageTemplates(1); }}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "8px",
                        fontSize: "12px",
                        fontWeight: "700",
                        border: "1px solid #cbd5e1",
                        background: templateCategoryFilter === catKey ? "#111827" : "#ffffff",
                        color: templateCategoryFilter === catKey ? "#ffffff" : "#475569",
                        cursor: "pointer",
                        textTransform: "capitalize",
                      }}
                    >
                      {catKey === "all" ? "All Niches" : catKey}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* TAB-SPECIFIC CONTROLS & SEARCH */}
            {activeTab === "stores" && (
              <div style={{ display: "flex", gap: "12px", alignItems: "center", width: "100%", marginTop: "12px" }}>
                <div className="search-wrapper" style={{ flex: 1 }}>
                  <img src={searchIcon} className="search-icon-img" alt="search" />
                  <input
                    type="text"
                    placeholder="Filter stores by domain name, email, or plan..."
                    value={searchQuery}
                    onChange={(e) => { setSearchQuery(e.target.value); setPageStores(1); }}
                    className="search-input"
                  />
                </div>
                <div style={{ display: "flex", gap: "6px" }}>
                  {(["all", "active", "trial", "free", "expired", "push"] as const).map((filterKey) => (
                    <button
                      key={filterKey}
                      type="button"
                      onClick={() => { setStoreFilter(filterKey); setPageStores(1); }}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "8px",
                        fontSize: "12px",
                        fontWeight: "700",
                        border: "1px solid #cbd5e1",
                        background: storeFilter === filterKey ? "#111827" : "#ffffff",
                        color: storeFilter === filterKey ? "#ffffff" : "#475569",
                        cursor: "pointer",
                      }}
                    >
                      {filterKey === "all"
                        ? "All Stores"
                        : filterKey === "active"
                        ? "Paid Plus"
                        : filterKey === "trial"
                        ? `In Trial (${metrics.activeTrials || 0})`
                        : filterKey === "free"
                        ? "Free Tier"
                        : filterKey === "expired"
                        ? "Expired/Invalid"
                        : "Push Subscribed"}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "showcases" && (
              <div style={{ display: "flex", gap: "12px", alignItems: "center", width: "100%", marginTop: "12px" }}>
                <div className="search-wrapper" style={{ flex: 1 }}>
                  <img src={searchIcon} className="search-icon-img" alt="search" />
                  <input
                    type="text"
                    placeholder="Search showcases by store domain or description..."
                    value={showcaseSearch}
                    onChange={(e) => { setShowcaseSearch(e.target.value); setPageShowcases(1); }}
                    className="search-input"
                  />
                </div>
              </div>
            )}

            {activeTab === "requests" && (
              <div style={{ display: "flex", gap: "12px", alignItems: "center", width: "100%", marginTop: "12px" }}>
                <div className="search-wrapper" style={{ flex: 1 }}>
                  <img src={searchIcon} className="search-icon-img" alt="search" />
                  <input
                    type="text"
                    placeholder="Search custom code requests by domain or description..."
                    value={requestSearch}
                    onChange={(e) => { setRequestSearch(e.target.value); setPageRequests(1); }}
                    className="search-input"
                  />
                </div>
              </div>
            )}

            {activeTab === "ideas" && (
              <div style={{ display: "flex", gap: "12px", alignItems: "center", width: "100%", marginTop: "12px" }}>
                <div className="search-wrapper" style={{ flex: 1 }}>
                  <img src={searchIcon} className="search-icon-img" alt="search" />
                  <input
                    type="text"
                    placeholder="Search voted roadmap ideas by title or description..."
                    value={ideaSearch}
                    onChange={(e) => { setIdeaSearch(e.target.value); setPageIdeas(1); }}
                    className="search-input"
                  />
                </div>
              </div>
            )}

            {activeTab === "enquiries" && (
              <div style={{ display: "flex", gap: "12px", alignItems: "center", width: "100%", marginTop: "12px" }}>
                <div className="search-wrapper" style={{ flex: 1 }}>
                  <img src={searchIcon} className="search-icon-img" alt="search" />
                  <input
                    type="text"
                    placeholder="Search store enquiries by email, domain, or details..."
                    value={enquirySearch}
                    onChange={(e) => { setEnquirySearch(e.target.value); setPageEnquiries(1); }}
                    className="search-input"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="panel-body">
            {/* TAB: ALL INSTALLED SECTIONS & TEMPLATES */}
            {activeTab === "installs" && (
              <div className="installs-admin-container">
                {/* Summary Metrics Cards */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "14px", marginBottom: "20px" }}>
                  <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "14px 18px", boxShadow: "0 1px 3px rgba(0,0,0,0.02)" }}>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px" }}>Total Sections Installed</span>
                    <h4 style={{ margin: "4px 0 0", fontSize: "22px", fontWeight: "800", color: "#0f172a" }}>{allInstalledList.length}</h4>
                  </div>
                  <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "14px 18px", boxShadow: "0 1px 3px rgba(0,0,0,0.02)" }}>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px" }}>Homepage Templates</span>
                    <h4 style={{ margin: "4px 0 0", fontSize: "22px", fontWeight: "800", color: "#0f172a" }}>{installedTemplatesList.length}</h4>
                  </div>
                  <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "14px 18px", boxShadow: "0 1px 3px rgba(0,0,0,0.02)" }}>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px" }}>Active on Live Themes</span>
                    <h4 style={{ margin: "4px 0 0", fontSize: "22px", fontWeight: "800", color: "#0f172a" }}>{allInstalledList.filter((i: any) => i.isActive).length}</h4>
                  </div>
                  <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "14px 18px", boxShadow: "0 1px 3px rgba(0,0,0,0.02)" }}>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px" }}>Stores with Installs</span>
                    <h4 style={{ margin: "4px 0 0", fontSize: "22px", fontWeight: "800", color: "#0f172a" }}>{new Set(allInstalledList.map((i: any) => i.shop)).size}</h4>
                  </div>
                </div>

                {filteredAllInstalls.length === 0 ? (
                  <div className="empty-state-glass">
                    <img src={infoIcon} alt="info" />
                    <p>No installed sections or templates match your query.</p>
                    <span style={{ fontSize: "12px", color: "#64748b" }}>
                      When any store installs a section or homepage template, it will instantly appear in this live table.
                    </span>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "2.2fr 2.5fr 1.3fr 1.2fr 1.2fr 1.2fr",
                      padding: "10px 16px",
                      background: "#f1f5f9",
                      borderRadius: "8px",
                      fontWeight: "700",
                      fontSize: "12px",
                      color: "#475569",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px"
                    }}>
                      <div>Store Domain</div>
                      <div>Installed Item</div>
                      <div>Type &amp; Category</div>
                      <div>Status</div>
                      <div>Installed Date</div>
                      <div style={{ textAlign: "right" }}>Store Actions</div>
                    </div>

                    {filteredAllInstalls
                      .slice((pageInstalls - 1) * pageSize, pageInstalls * pageSize)
                      .map((item: any, idx: number) => (
                        <div
                          key={`${item.shop}-${item.sectionId}-${idx}`}
                          style={{
                            display: "grid",
                            gridTemplateColumns: "2.2fr 2.5fr 1.3fr 1.2fr 1.2fr 1.2fr",
                            alignItems: "center",
                            padding: "12px 16px",
                            background: "#ffffff",
                            border: "1px solid #e2e8f0",
                            borderRadius: "10px",
                            fontSize: "13px",
                            boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <a
                              href={`https://${item.shop}/admin`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: "#2563eb", fontWeight: "700", textDecoration: "none", display: "flex", alignItems: "center", gap: "4px" }}
                            >
                              {item.shop}
                              <span style={{ fontSize: "11px", color: "#94a3b8" }}>↗</span>
                            </a>
                          </div>

                          <div>
                            <div>
                              <strong style={{ color: "#0f172a", fontSize: "13px" }}>{item.sectionName}</strong>
                            </div>
                            <span style={{ fontSize: "11px", color: "#64748b", display: "block", marginTop: "2px" }}>
                              ID: {item.sectionId}
                            </span>
                          </div>

                          <div>
                            <span style={{
                              display: "inline-block",
                              padding: "2px 8px",
                              borderRadius: "6px",
                              fontSize: "11px",
                              fontWeight: "700",
                              background: item.isTemplate ? "#fdf2f8" : "#eff6ff",
                              color: item.isTemplate ? "#be185d" : "#1d4ed8",
                              border: item.isTemplate ? "1px solid #fbcfe8" : "1px solid #bfdbfe",
                            }}>
                              {item.category || (item.isTemplate ? "Homepage Template" : "Section")}
                            </span>
                          </div>

                          <div>
                            <span style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              padding: "2px 8px",
                              borderRadius: "6px",
                              fontSize: "11px",
                              fontWeight: "700",
                              background: item.isActive ? "#f0fdf4" : "#f8fafc",
                              color: item.isActive ? "#166534" : "#64748b",
                              border: item.isActive ? "1px solid #bbf7d0" : "1px solid #e2e8f0"
                            }}>
                              <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: item.isActive ? "#22c55e" : "#94a3b8" }} />
                              {item.isActive ? "Live in Theme" : "Inactive"}
                            </span>
                          </div>

                          <div style={{ color: "#64748b", fontSize: "12px" }}>
                            {new Date(item.installedAt).toLocaleString([], { dateStyle: "short", timeStyle: "short" })}
                          </div>

                          <div style={{ display: "flex", justifyContent: "flex-end", gap: "6px" }}>
                            <a
                              href={`https://${item.shop}/admin/themes`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                padding: "5px 10px",
                                borderRadius: "6px",
                                background: "#f1f5f9",
                                color: "#334155",
                                fontSize: "11px",
                                fontWeight: "600",
                                textDecoration: "none",
                                border: "1px solid #cbd5e1"
                              }}
                            >
                              Theme Editor ↗
                            </a>
                          </div>
                        </div>
                      ))}

                    <PaginationControls
                      currentPage={pageInstalls}
                      totalItems={filteredAllInstalls.length}
                      pageSize={pageSize}
                      onPageChange={setPageInstalls}
                    />
                  </div>
                )}
              </div>
            )}

            {/* TAB 1: STORES */}
            {activeTab === "stores" && (
              <div className="stores-list-container">
                {filteredShops.length === 0 ? (
                  <div className="empty-state-glass">
                    <img src={infoIcon} alt="info" />
                    <p>No stores found matching your query.</p>
                  </div>
                ) : (
                  <>
                    {filteredShops
                      .slice((pageStores - 1) * pageSize, pageStores * pageSize)
                      .map((s: any) => {
                        const isExpanded = expandedShop === s.shop;
                        return (
                          <div key={s.shop} className={`store-card-row ${isExpanded ? "open" : ""}`}>
                            <div className="store-main-row" onClick={() => toggleShopExpand(s.shop)}>
                              <div className="store-domain-wrap">
                                <span className="expand-chevron">▸</span>
                                <a
                                  href={`https://${s.shop}/admin`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="store-domain-link"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {s.shop}
                                  <span className="link-arrow-indicator">↗</span>
                                </a>
                                {s.installed && s.installed.length > 0 && (
                                  <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginTop: "4px", marginLeft: "20px" }}>
                                    {s.installed.slice(0, 3).map((sec: any) => (
                                      <span
                                        key={sec.sectionId || sec.id}
                                        style={{
                                          fontSize: "11px",
                                          padding: "1px 6px",
                                          borderRadius: "4px",
                                          background: "#f1f5f9",
                                          color: "#334155",
                                          border: "1px solid #cbd5e1",
                                          fontWeight: "500",
                                        }}
                                      >
                                        {sec.sectionName || sec.sectionId}
                                      </span>
                                    ))}
                                    {s.installed.length > 3 && (
                                      <span style={{ fontSize: "10px", color: "#64748b", fontWeight: "600", alignSelf: "center" }}>
                                        +{s.installed.length - 3} more
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="store-row-badges">
                                <span className={`plan-badge-pill ${s.plan}`}>
                                  {PLAN_LABELS[s.plan as Plan]}
                                </span>
                                <span className={`status-badge-pill ${s.status}`}>
                                  {s.status}
                                </span>
                                {s.trialState === "ACTIVE" && (
                                  <span className="status-badge-pill" style={{ background: "#f0fdf4", color: "#166534", border: "1px solid #dcfce7", fontWeight: "600" }}>
                                    Trial: {s.trialTimeRemaining}
                                  </span>
                                )}
                                {s.trialState === "EXPIRED" && (
                                  <span className="status-badge-pill" style={{ background: "#fef2f2", color: "#991b1b", border: "1px solid #fee2e2", fontWeight: "600" }}>
                                    Trial Expired
                                  </span>
                                )}
                                {s.installedCount > 0 && (
                                  <span className="status-badge-pill" style={{ background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe", fontWeight: "700" }}>
                                    {s.installedCount} Section{s.installedCount > 1 ? "s" : ""}
                                  </span>
                                )}
                                {s.installedTemplates && s.installedTemplates.length > 0 && (
                                  <span className="status-badge-pill" style={{ background: "#fdf2f8", color: "#db2777", border: "1px solid #fbcfe8" }}>
                                    {s.installedTemplates.length} Template{s.installedTemplates.length > 1 ? "s" : ""}
                                  </span>
                                )}
                                {s.instagramUsername && (
                                  <span className="status-badge-pill" style={{ background: "#fff1f2", color: "#e11d48", border: "1px solid #fecdd3" }}>
                                    @{s.instagramUsername} ({s.instagramReelsCount || 0} reels)
                                  </span>
                                )}
                                {s.hasConversionBlocks && (
                                  <span className="status-badge-pill" style={{ background: "#ecfdf5", color: "#059669", border: "1px solid #a7f3d0" }}>
                                    Blocks Active
                                  </span>
                                )}
                                {s.isPushSubscribed && (
                                  <span className="status-badge-pill" style={{ background: "#d1fae5", color: "#047857", border: "1px solid #6ee7b7" }}>
                                    Push Enabled
                                  </span>
                                )}
                                {s.aiCopiesCount > 0 && (
                                  <span className="status-badge-pill" style={{ background: "#faf5ff", color: "#7e22ce", border: "1px solid #e9d5ff" }}>
                                    {s.aiCopiesCount} AI Copies
                                  </span>
                                )}
                                {s.claimedCount > 0 && (
                                  <span className="status-badge-pill" style={{ background: "#e0f2fe", color: "#0369a1", border: "1px solid #bae6fd" }}>
                                    {s.claimedCount} Purchased Section{s.claimedCount > 1 ? "s" : ""}
                                  </span>
                                )}
                                {s.isExpired && (
                                  <span className="status-badge-pill none" style={{ background: "#fee2e2", color: "#b91c1c", border: "1px solid #fca5a5" }}>
                                    Expired Session
                                  </span>
                                )}
                                {s.isUnauthorized && (
                                  <span className="status-badge-pill none" style={{ background: "#fee2e2", color: "#b91c1c", border: "1px solid #fca5a5" }}>
                                    Invalid Token
                                  </span>
                                )}
                              </div>

                              <div className="store-manual-control" onClick={(e) => e.stopPropagation()}>
                                <span className="lbl">Override:</span>
                                <select
                                  value={s.plan}
                                  onChange={(e) => handlePlanChange(s.shop, e.target.value as Plan)}
                                  className="override-select"
                                  disabled={navigation.state !== "idle"}
                                >
                                  <option value="free">Free</option>
                                  <option value="all_access">All Access (Dev Bypass)</option>
                                </select>
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="store-expanded-panel">
                                <div className="expanded-details-grid">
                                  <div className="details-card-mint">
                                    <h5> Owner &amp; Contact</h5>
                                    <div className="details-list-item">
                                      <span className="label">Name:</span>
                                      <span className="value">{s.ownerName}</span>
                                    </div>
                                    <div className="details-list-item">
                                      <span className="label">Email:</span>
                                      <span className="value">{s.email}</span>
                                    </div>
                                    <div className="details-list-item">
                                      <span className="label">Country:</span>
                                      <span className="value">{s.country}</span>
                                    </div>
                                    <div className="details-list-item">
                                      <span className="label">Currency:</span>
                                      <span className="value">{s.currency}</span>
                                    </div>
                                    <div className="details-list-item">
                                      <span className="label">Timezone:</span>
                                      <span className="value">{s.locale}</span>
                                    </div>
                                    <div className="details-list-item">
                                      <span className="label">Last sync:</span>
                                      <span className="value">{s.updatedAt}</span>
                                    </div>
                                  </div>

                                  <div className="details-card-mint">
                                    <h5>7-Day Free Trial</h5>
                                    <div className="details-list-item">
                                      <span className="label">Status:</span>
                                      <span className="value">
                                        {s.trialState === "ACTIVE" ? (
                                          <span style={{ color: "#166534", fontWeight: 700 }}>Active ({s.trialTimeRemaining})</span>
                                        ) : s.trialState === "EXPIRED" ? (
                                          <span style={{ color: "#991b1b", fontWeight: 700 }}>Expired</span>
                                        ) : (
                                          <span style={{ color: "#64748b" }}>Not Started</span>
                                        )}
                                      </span>
                                    </div>
                                    {s.trialStartedAt && (
                                      <div className="details-list-item">
                                        <span className="label">Activated:</span>
                                        <span className="value">{new Date(s.trialStartedAt).toLocaleDateString()}</span>
                                      </div>
                                    )}
                                    {s.trialEndsAt && (
                                      <div className="details-list-item">
                                        <span className="label">Expires:</span>
                                        <span className="value">{new Date(s.trialEndsAt).toLocaleDateString()}</span>
                                      </div>
                                    )}
                                    <div className="details-list-item">
                                      <span className="label">Trial Control:</span>
                                      <span className="value" style={{ display: "inline-flex", gap: "6px" }}>
                                        <button
                                          type="button"
                                          disabled={navigation.state !== "idle"}
                                          onClick={() => handleResetTrial(s.shop)}
                                          style={{
                                            padding: "3px 8px",
                                            borderRadius: "6px",
                                            fontSize: "11px",
                                            fontWeight: 600,
                                            background: "#111827",
                                            color: "#ffffff",
                                            border: "none",
                                            cursor: "pointer",
                                          }}
                                        >
                                          Reset 7 Days
                                        </button>
                                        {s.trialState !== "NOT_STARTED" && (
                                          <button
                                            type="button"
                                            disabled={navigation.state !== "idle"}
                                            onClick={() => handleResetTrialNotStarted(s.shop)}
                                            style={{
                                              padding: "3px 8px",
                                              borderRadius: "6px",
                                              fontSize: "11px",
                                              fontWeight: 600,
                                              background: "#ffffff",
                                              color: "#475569",
                                              border: "1px solid #cbd5e1",
                                              cursor: "pointer",
                                            }}
                                          >
                                            Clear
                                          </button>
                                        )}
                                      </span>
                                    </div></div>

                                  <div className="details-card-mint" style={{ background: "#f8fafc", border: "1px solid #e2e8f0" }}>
                                    <h5> User Activity &amp; Insights</h5>
                                    <div className="details-list-item">
                                      <span className="label">Push Notifications:</span>
                                      <span className="value">
                                        {s.isPushSubscribed ? (
                                          <span style={{ color: "#059669", fontWeight: "bold" }}>Subscribed</span>
                                        ) : (
                                          <span style={{ color: "#64748b" }}>Not Subscribed</span>
                                        )}
                                      </span>
                                    </div>
                                    <div className="details-list-item">
                                      <span className="label">AI Studio Usage:</span>
                                      <span className="value"><strong>{s.aiCopiesCount}</strong> Copies Generated</span>
                                    </div>
                                    <div className="details-list-item">
                                      <span className="label">Code Requests:</span>
                                      <span className="value"><strong>{s.requestCount}</strong> Submitted</span>
                                    </div>
                                    <div className="details-list-item">
                                      <span className="label">Store Enquiries:</span>
                                      <span className="value"><strong>{s.enquiryCount}</strong> Submitted</span>
                                    </div>
                                    <div className="details-list-item">
                                      <span className="label">Account Status:</span>
                                      <span className="value">
                                        {s.isUnauthorized ? (
                                          <span style={{ color: "#dc2626" }}>Unauthorized</span>
                                        ) : s.isExpired ? (
                                          <span style={{ color: "#d97706" }}>Expired Token</span>
                                        ) : (
                                          <span style={{ color: "#059669" }}>Active Session</span>
                                        )}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="details-card-mint">
                                    <h5> Active Installs ({s.installedCount})</h5>
                                    {s.installed.length === 0 ? (
                                      <p className="no-details-text">No active design sections installed.</p>
                                    ) : (
                                      <div className="sections-tag-list">
                                        {s.installed.map((item: any) => (
                                          <span key={item.id} className="tag-pill install">
                                            {item.sectionName} <span className="cat">({item.category})</span>
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>

                                  <div className="details-card-mint">
                                    <h5> Bookmarked Sections ({s.savedCount})</h5>
                                    {s.saved.length === 0 ? (
                                      <p className="no-details-text">No section designs bookmarked.</p>
                                    ) : (
                                      <div className="sections-tag-list">
                                        {s.saved.map((item: any) => (
                                          <span key={item.id} className="tag-pill bookmark">
                                            {item.sectionName}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>

                                  <div className="details-card-mint">
                                    <h5> Purchased Sections ({s.claimedCount})</h5>
                                    {s.claimedRewards.length === 0 ? (
                                      <p className="no-details-text">No sections purchased yet.</p>
                                    ) : (
                                      <div className="sections-tag-list">
                                        {s.claimedRewards.map((item: any) => {
                                          const sectionObj = SECTIONS.find((sec) => sec.id === item.sectionId);
                                          const nameToShow = sectionObj ? sectionObj.name : item.sectionId;
                                          return (
                                            <span key={item.id} className="tag-pill install" style={{ background: "#eff6ff", color: "#1d4ed8", borderColor: "#bfdbfe" }}>
                                              {nameToShow} <span className="cat">({new Date(item.purchasedAt).toLocaleDateString()})</span>
                                            </span>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>

                                  <div className="details-card-mint" style={{ borderLeft: "4px solid #ec4899" }}>
                                    <h5>Installed Homepage Templates ({(s.installedTemplates || []).length})</h5>
                                    {(!s.installedTemplates || s.installedTemplates.length === 0) ? (
                                      <p className="no-details-text">No homepage templates installed.</p>
                                    ) : (
                                      <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "8px" }}>
                                        {s.installedTemplates.map((t: any, idx: number) => (
                                          <div key={idx} style={{ padding: "8px 10px", background: "#ffffff", border: "1px solid #fce7f3", borderRadius: "8px", fontSize: "12px" }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                              <strong style={{ color: "#be185d", fontSize: "13px" }}>{t.templateName}</strong>
                                              <span style={{ padding: "2px 6px", background: "#fdf2f8", color: "#db2777", borderRadius: "6px", fontSize: "10px", fontWeight: "700" }}>{t.categoryName}</span>
                                            </div>
                                            <div style={{ display: "flex", justifyContent: "space-between", color: "#64748b", marginTop: "4px", fontSize: "11px" }}>
                                              <span>{t.sectionsCount} Sections included</span>
                                              <span>{new Date(t.installedAt).toLocaleDateString()}</span>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>

                                  <div className="details-card-mint" style={{ borderLeft: "4px solid #8b5cf6" }}>
                                    <h5>Features &amp; Integrations</h5>
                                    <div className="details-list-item">
                                      <span className="label">Instagram Feed:</span>
                                      <span className="value">
                                        {s.instagramUsername ? (
                                          <span style={{ color: "#e11d48", fontWeight: "bold" }}>@{s.instagramUsername} ({s.instagramReelsCount || 0} reels)</span>
                                        ) : (
                                          <span style={{ color: "#64748b" }}>Not connected</span>
                                        )}
                                      </span>
                                    </div>
                                    <div className="details-list-item">
                                      <span className="label">Conversion Blocks:</span>
                                      <span className="value">
                                        {s.hasConversionBlocks ? (
                                          <span style={{ color: "#059669", fontWeight: "bold" }}>Active on Store</span>
                                        ) : (
                                          <span style={{ color: "#64748b" }}>Not configured</span>
                                        )}
                                      </span>
                                    </div>
                                    <div className="details-list-item">
                                      <span className="label">AI Studio Copies:</span>
                                      <span className="value"><strong>{s.aiCopiesCount || 0}</strong> Generated</span>
                                    </div>
                                  </div>

                                  <div className="details-card-mint" style={{ gridColumn: "1 / -1", borderLeft: "4px solid #3b82f6" }}>
                                    <h5>Recent Store Activity ({(s.activities || []).length} Recorded Events)</h5>
                                    {(!s.activities || s.activities.length === 0) ? (
                                      <p className="no-details-text">No merchant actions recorded for this store yet.</p>
                                    ) : (
                                      <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "8px", maxHeight: "240px", overflowY: "auto" }}>
                                        {s.activities.slice(0, 10).map((act: any) => (
                                          <div key={act.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "6px", fontSize: "12px" }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                              <span style={{
                                                padding: "2px 6px",
                                                borderRadius: "4px",
                                                fontSize: "10px",
                                                fontWeight: "700",
                                                background: act.category === "template" ? "#fdf2f8" : act.category === "ai" ? "#faf5ff" : act.category === "instagram" ? "#fff1f2" : "#eff6ff",
                                                color: act.category === "template" ? "#be185d" : act.category === "ai" ? "#7e22ce" : act.category === "instagram" ? "#e11d48" : "#1d4ed8"
                                              }}>
                                                {act.category.toUpperCase()}
                                              </span>
                                              <span style={{ fontWeight: "600", color: "#1e293b" }}>{act.title}</span>
                                            </div>
                                            <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "#64748b", fontSize: "11px" }}>
                                              {act.details && (
                                                <span style={{ maxWidth: "250px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#475569" }}>
                                                  {act.details}
                                                </span>
                                              )}
                                              <span>{new Date(act.createdAt).toLocaleString()}</span>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="expanded-actions-footer" style={{ marginTop: "20px", paddingTop: "16px", borderTop: "1px dashed rgba(220, 38, 38, 0.15)", display: "flex", justifyContent: "flex-end" }}>
                                  <button
                                    type="button"
                                    onClick={() => handleForceUninstall(s.shop)}
                                    style={{ background: "rgba(254, 226, 226, 0.6)", color: "#b91c1c", border: "1px solid rgba(252, 165, 165, 0.5)", borderRadius: "8px", padding: "8px 16px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
                                    disabled={navigation.state !== "idle"}
                                  >
                                    Force Uninstall App
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    <PaginationControls
                      currentPage={pageStores}
                      totalItems={filteredShops.length}
                      pageSize={pageSize}
                      onPageChange={setPageStores}
                    />
                  </>
                )}
              </div>
            )}

            {/* TAB 2: SHOWCASES */}
            {activeTab === "showcases" && (
              <div className="showcases-grid-list">
                {/* BULK ACTION BAR */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: "10px", marginBottom: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <input
                      type="checkbox"
                      checked={selectedShowcases.size === filteredShowcases.length && filteredShowcases.length > 0}
                      onChange={() => toggleSelectAllShowcases(filteredShowcases)}
                      style={{ width: "18px", height: "18px", accentColor: "#111827", cursor: "pointer" }}
                    />
                    <span style={{ fontSize: "13px", fontWeight: "700", color: "#0f172a" }}>
                      Select All ({selectedShowcases.size} of {filteredShowcases.length} selected)
                    </span>
                  </div>
                  {selectedShowcases.size > 0 && (
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button
                        type="button"
                        onClick={() => handleBulkShowcaseApproval(true)}
                        disabled={navigation.state !== "idle"}
                        style={{ padding: "6px 14px", borderRadius: "6px", background: "#059669", color: "#fff", border: "none", fontSize: "12px", fontWeight: "bold", cursor: "pointer" }}
                      >
                        Bulk Approve ({selectedShowcases.size})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkShowcaseApproval(false)}
                        disabled={navigation.state !== "idle"}
                        style={{ padding: "6px 14px", borderRadius: "6px", background: "#d97706", color: "#fff", border: "none", fontSize: "12px", fontWeight: "bold", cursor: "pointer" }}
                      >
                        Revoke Approval
                      </button>
                      <button
                        type="button"
                        onClick={handleBulkShowcaseDelete}
                        disabled={navigation.state !== "idle"}
                        style={{ padding: "6px 14px", borderRadius: "6px", background: "#dc2626", color: "#fff", border: "none", fontSize: "12px", fontWeight: "bold", cursor: "pointer" }}
                      >
                        Bulk Delete ({selectedShowcases.size})
                      </button>
                    </div>
                  )}
                </div>

                {filteredShowcases.length === 0 ? (
                  <div className="empty-state-glass">
                    <img src={infoIcon} alt="info" />
                    <p>No store showcase applications found matching your query.</p>
                  </div>
                ) : (
                  <>
                    {filteredShowcases
                      .slice((pageShowcases - 1) * pageSize, pageShowcases * pageSize)
                      .map((sub: any) => {
                        const isSelected = selectedShowcases.has(sub.id);
                        return (
                          <div key={sub.id} className="submission-row-card" style={{ borderLeft: isSelected ? "4px solid #3b82f6" : undefined, background: isSelected ? "#eff6ff" : undefined }}>
                            <div className="row-top">
                              <div className="title-block" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleSelectShowcase(sub.id)}
                                  style={{ width: "16px", height: "16px", accentColor: "#111827", cursor: "pointer" }}
                                />
                                <div>
                                  <h4>{sub.shop}</h4>
                                  <a href={sub.storeUrl} target="_blank" rel="noopener noreferrer" className="store-link">
                                    Visit Live Site ↗
                                  </a>
                                </div>
                              </div>
                              <div className="status-badge-block">
                                <span className={`status-badge-pill ${sub.isApproved ? "active" : "none"}`}>
                                  {sub.isApproved ? "Approved" : "Pending"}
                                </span>
                              </div>
                            </div>
                            <p className="description">"{sub.description || "No description provided"}"</p>
                            <div className="row-actions">
                              <div className="stat-label">Key Metric: <strong>{sub.stat || "N/A"}</strong></div>
                              <div className="actions" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                                {sub.isApproved ? (
                                  <button
                                    onClick={() => handleShowcaseApproval(sub.id, false)}
                                    className="btn-reject"
                                    disabled={navigation.state !== "idle"}
                                  >
                                    Revoke Approval
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleShowcaseApproval(sub.id, true)}
                                    className="btn-approve"
                                    disabled={navigation.state !== "idle"}
                                  >
                                    Approve Listing
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleShowcaseDelete(sub.id, sub.shop)}
                                  style={{ background: "#fee2e2", color: "#dc2626", border: "1px solid #fca5a5", padding: "6px 12px", borderRadius: "6px", fontSize: "12px", fontWeight: "bold", cursor: "pointer" }}
                                  disabled={navigation.state !== "idle"}
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    <PaginationControls
                      currentPage={pageShowcases}
                      totalItems={filteredShowcases.length}
                      pageSize={pageSize}
                      onPageChange={setPageShowcases}
                    />
                  </>
                )}
              </div>
            )}

            {/* TAB 3: CODE REQUESTS */}
            {activeTab === "requests" && (
              <div className="requests-grid-list">
                {/* BULK ACTION BAR */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: "10px", marginBottom: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <input
                      type="checkbox"
                      checked={selectedRequests.size === filteredRequests.length && filteredRequests.length > 0}
                      onChange={() => toggleSelectAllRequests(filteredRequests)}
                      style={{ width: "18px", height: "18px", accentColor: "#111827", cursor: "pointer" }}
                    />
                    <span style={{ fontSize: "13px", fontWeight: "700", color: "#0f172a" }}>
                      Select All ({selectedRequests.size} of {filteredRequests.length} selected)
                    </span>
                  </div>
                  {selectedRequests.size > 0 && (
                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <select
                        onChange={(e) => { if (e.target.value) handleBulkRequestStatusChange(e.target.value); }}
                        defaultValue=""
                        style={{ padding: "6px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px", fontWeight: "bold", background: "#ffffff" }}
                        disabled={navigation.state !== "idle"}
                      >
                        <option value="" disabled>-- Bulk Update Status --</option>
                        <option value="pending">Mark Pending</option>
                        <option value="reviewing">Mark In Progress</option>
                        <option value="completed">Mark Completed</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleBulkRequestDelete}
                        disabled={navigation.state !== "idle"}
                        style={{ padding: "6px 14px", borderRadius: "6px", background: "#dc2626", color: "#fff", border: "none", fontSize: "12px", fontWeight: "bold", cursor: "pointer" }}
                      >
                        Bulk Delete ({selectedRequests.size})
                      </button>
                    </div>
                  )}
                </div>

                {filteredRequests.length === 0 ? (
                  <div className="empty-state-glass">
                    <img src={infoIcon} alt="info" />
                    <p>No custom section code requests found matching your query.</p>
                  </div>
                ) : (
                  <>
                    {filteredRequests
                      .slice((pageRequests - 1) * pageSize, pageRequests * pageSize)
                      .map((req: any) => {
                        const isSelected = selectedRequests.has(req.id);
                        return (
                          <div key={req.id} className="submission-row-card" style={{ borderLeft: isSelected ? "4px solid #3b82f6" : undefined, background: isSelected ? "#eff6ff" : undefined }}>
                            <div className="row-top">
                              <div className="title-block" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleSelectRequest(req.id)}
                                  style={{ width: "16px", height: "16px", accentColor: "#111827", cursor: "pointer" }}
                                />
                                <div>
                                  <h4>{req.shop}</h4>
                                  <span className="req-date">Requested on {new Date(req.createdAt).toLocaleDateString()}</span>
                                </div>
                              </div>
                              <div className="budget-tag">
                                Budget: <strong>{req.budget || "N/A"}</strong>
                              </div>
                            </div>
                            <p className="description wrap-desc">"{req.description}"</p>
                            <div className="row-actions" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <div className="status-picker-override">
                                <span className="lbl">Status Override:</span>
                                <select
                                  value={req.status}
                                  onChange={(e) => handleRequestStatusChange(req.id, e.target.value)}
                                  className="override-select"
                                  disabled={navigation.state !== "idle"}
                                >
                                  <option value="pending">Pending Review</option>
                                  <option value="reviewing">In Progress / Reviewing</option>
                                  <option value="completed">Completed / Delivered</option>
                                </select>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRequestDelete(req.id, req.shop)}
                                style={{ background: "#fee2e2", color: "#dc2626", border: "1px solid #fca5a5", padding: "6px 14px", borderRadius: "6px", fontSize: "12px", fontWeight: "bold", cursor: "pointer" }}
                                disabled={navigation.state !== "idle"}
                              >
                                Delete Request
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    <PaginationControls
                      currentPage={pageRequests}
                      totalItems={filteredRequests.length}
                      pageSize={pageSize}
                      onPageChange={setPageRequests}
                    />
                  </>
                )}
              </div>
            )}

            {/* TAB 4: VOTED IDEAS */}
            {activeTab === "ideas" && (
              <div className="requests-grid-list">
                {/* Header card for adding new idea */}
                <div className="submission-row-card" style={{ borderLeft: '4px solid #8b5cf6', background: '#faf5ff', marginBottom: '20px' }}>
                  <div className="row-top" style={{ marginBottom: '12px' }}>
                    <div className="title-block">
                      <h4 style={{ fontSize: '18px', fontWeight: 'bold' }}> Create New Section Idea (Admin Override)</h4>
                      <p style={{ fontSize: '13px', color: '#6d7175', marginTop: '4px' }}>
                        Post an official section template idea directly to the merchant voting roadmap board.
                      </p>
                    </div>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      const titleEl = form.querySelector('[name="title"]') as HTMLInputElement;
                      const descEl = form.querySelector('[name="description"]') as HTMLTextAreaElement;
                      const votesEl = form.querySelector('[name="votes"]') as HTMLInputElement;
                      const statusEl = form.querySelector('[name="status"]') as HTMLSelectElement;

                      if (!titleEl || !titleEl.value.trim()) {
                        alert("Please enter a title for the idea!");
                        return;
                      }

                      submit(
                        {
                          actionType: "addAdminIdea",
                          title: titleEl.value,
                          description: descEl ? descEl.value : "",
                          votes: votesEl ? votesEl.value : "1",
                          status: statusEl ? statusEl.value : "open",
                        },
                        { method: "post" }
                      );

                      form.reset();
                    }}
                    style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 140px', gap: '12px' }}>
                      <input
                        type="text"
                        name="title"
                        placeholder="Section Title (e.g., Animated Hero Marquee Banner)"
                        required
                        style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px' }}
                      />
                      <input
                        type="number"
                        name="votes"
                        placeholder="Base Votes"
                        defaultValue="1"
                        min="0"
                        style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px' }}
                      />
                      <select
                        name="status"
                        defaultValue="open"
                        style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px', background: '#fff' }}
                      >
                        <option value="open">OPEN</option>
                        <option value="building">BUILDING</option>
                        <option value="completed">COMPLETED</option>
                      </select>
                    </div>
                    <textarea
                      name="description"
                      placeholder="Detailed feature description..."
                      rows={2}
                      style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px', resize: 'vertical' }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="submit"
                        disabled={navigation.state !== 'idle'}
                        style={{
                          background: 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
                          color: '#fff',
                          fontWeight: '700',
                          border: 'none',
                          padding: '10px 20px',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          fontSize: '13.5px',
                        }}
                      >
                        {navigation.state !== 'idle' ? 'Publishing...' : ' Publish Section Idea'}
                      </button>
                    </div>
                  </form>
                </div>

                {/* BULK ACTION BAR */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: "10px", marginBottom: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <input
                      type="checkbox"
                      checked={selectedIdeas.size === filteredIdeas.length && filteredIdeas.length > 0}
                      onChange={() => toggleSelectAllIdeas(filteredIdeas)}
                      style={{ width: "18px", height: "18px", accentColor: "#111827", cursor: "pointer" }}
                    />
                    <span style={{ fontSize: "13px", fontWeight: "700", color: "#0f172a" }}>
                      Select All ({selectedIdeas.size} of {filteredIdeas.length} selected)
                    </span>
                  </div>
                  {selectedIdeas.size > 0 && (
                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <select
                        onChange={(e) => { if (e.target.value) handleBulkIdeaStatusChange(e.target.value); }}
                        defaultValue=""
                        style={{ padding: "6px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px", fontWeight: "bold", background: "#ffffff" }}
                        disabled={navigation.state !== "idle"}
                      >
                        <option value="" disabled>-- Bulk Update Status --</option>
                        <option value="open">Mark OPEN</option>
                        <option value="building">Mark BUILDING</option>
                        <option value="completed">Mark COMPLETED</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleBulkIdeaDelete}
                        disabled={navigation.state !== "idle"}
                        style={{ padding: "6px 14px", borderRadius: "6px", background: "#dc2626", color: "#fff", border: "none", fontSize: "12px", fontWeight: "bold", cursor: "pointer" }}
                      >
                        Bulk Delete ({selectedIdeas.size})
                      </button>
                    </div>
                  )}
                </div>

                {/* Ideas list */}
                {filteredIdeas.length === 0 ? (
                  <div className="empty-state-glass">
                    <p>No section ideas currently found matching your query.</p>
                  </div>
                ) : (
                  <>
                    {filteredIdeas
                      .slice((pageIdeas - 1) * pageSize, pageIdeas * pageSize)
                      .map((idea: any) => {
                        const voterShops = (idea.SectionVote || []).map((v: any) => v.shop);
                        const isSelected = selectedIdeas.has(idea.id);

                        return (
                          <div key={idea.id} className="submission-row-card" style={{ borderLeft: isSelected ? "4px solid #8b5cf6" : "4px solid #6366f1", background: isSelected ? "#faf5ff" : undefined, marginBottom: "12px" }}>
                            <div className="row-top" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                              <div className="title-block" style={{ flex: 1, paddingRight: "16px", display: "flex", gap: "12px" }}>
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleSelectIdea(idea.id)}
                                  style={{ width: "16px", height: "16px", accentColor: "#111827", cursor: "pointer", marginTop: "4px" }}
                                />
                                <div>
                                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                                    <h4 style={{ fontSize: "16px", fontWeight: "700", margin: 0 }}>{idea.title}</h4>
                                    <span style={{
                                      fontSize: "11px",
                                      fontWeight: "700",
                                      padding: "2px 8px",
                                      borderRadius: "12px",
                                      background: idea.status === "completed" ? "#dcfce7" : idea.status === "building" ? "#fef3c7" : "#e0e7ff",
                                      color: idea.status === "completed" ? "#15803d" : idea.status === "building" ? "#b45309" : "#4338ca",
                                      textTransform: "uppercase"
                                    }}>
                                      {idea.status}
                                    </span>
                                  </div>
                                  {idea.description && (
                                    <p style={{ fontSize: "13px", color: "#6d7175", margin: "4px 0 8px 0" }}>{idea.description}</p>
                                  )}
                                  <div style={{ fontSize: "12px", color: "#94a3b8" }}>
                                    Voters ({voterShops.length}): {voterShops.length > 0 ? voterShops.join(", ") : "Roadmap feature item"}
                                  </div>
                                </div>
                              </div>

                              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                <div style={{ textAlign: "center", background: "#f1f5f9", borderRadius: "8px", padding: "8px 12px", minWidth: "60px" }}>
                                  <span style={{ fontSize: "16px", fontWeight: "800", color: "#0f172a", display: "block" }}>{idea.votes}</span>
                                  <span style={{ fontSize: "10px", fontWeight: "600", color: "#64748b", textTransform: "uppercase" }}>Votes</span>
                                </div>

                                <select
                                  value={idea.status}
                                  onChange={(e) => handleIdeaStatusChange(idea.id, e.target.value)}
                                  style={{ padding: "6px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px", fontWeight: "600", background: "#fff", cursor: "pointer" }}
                                  disabled={navigation.state !== "idle"}
                                >
                                  <option value="open">Status: OPEN</option>
                                  <option value="building">Status: BUILDING</option>
                                  <option value="completed">Status: COMPLETED</option>
                                </select>

                                <button
                                  type="button"
                                  onClick={() => handleIdeaDelete(idea.id, idea.title)}
                                  style={{ background: "#fee2e2", color: "#991b1b", border: "none", padding: "6px 10px", borderRadius: "6px", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}
                                  disabled={navigation.state !== "idle"}
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    <PaginationControls
                      currentPage={pageIdeas}
                      totalItems={filteredIdeas.length}
                      pageSize={pageSize}
                      onPageChange={setPageIdeas}
                    />
                  </>
                )}
              </div>
            )}

            {/* TAB 5: STORE ENQUIRIES */}
            {activeTab === "enquiries" && (
              <div className="requests-grid-list">
                {/* BULK ACTION BAR */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: "10px", marginBottom: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <input
                      type="checkbox"
                      checked={selectedEnquiries.size === filteredEnquiries.length && filteredEnquiries.length > 0}
                      onChange={() => toggleSelectAllEnquiries(filteredEnquiries)}
                      style={{ width: "18px", height: "18px", accentColor: "#111827", cursor: "pointer" }}
                    />
                    <span style={{ fontSize: "13px", fontWeight: "700", color: "#0f172a" }}>
                      Select All ({selectedEnquiries.size} of {filteredEnquiries.length} selected)
                    </span>
                  </div>
                  {selectedEnquiries.size > 0 && (
                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <select
                        onChange={(e) => { if (e.target.value) handleBulkEnquiryStatusChange(e.target.value); }}
                        defaultValue=""
                        style={{ padding: "6px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px", fontWeight: "bold", background: "#ffffff" }}
                        disabled={navigation.state !== "idle"}
                      >
                        <option value="" disabled>-- Bulk Update Status --</option>
                        <option value="pending">Mark Pending</option>
                        <option value="reviewing">Mark In Progress</option>
                        <option value="completed">Mark Completed</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleBulkEnquiryDelete}
                        disabled={navigation.state !== "idle"}
                        style={{ padding: "6px 14px", borderRadius: "6px", background: "#dc2626", color: "#fff", border: "none", fontSize: "12px", fontWeight: "bold", cursor: "pointer" }}
                      >
                        Bulk Delete ({selectedEnquiries.size})
                      </button>
                    </div>
                  )}
                </div>

                {filteredEnquiries.length === 0 ? (
                  <div className="empty-state-glass">
                    <img src={infoIcon} alt="info" />
                    <p>No Shopify Store Build enquiries found matching your query.</p>
                  </div>
                ) : (
                  <>
                    {filteredEnquiries
                      .slice((pageEnquiries - 1) * pageSize, pageEnquiries * pageSize)
                      .map((enq: any) => {
                        const isSelected = selectedEnquiries.has(enq.id);
                        return (
                          <div key={enq.id} className="submission-row-card" style={{ borderLeft: isSelected ? "4px solid #3b82f6" : "4px solid #202223", background: isSelected ? "#eff6ff" : undefined }}>
                            <div className="row-top">
                              <div className="title-block" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleSelectEnquiry(enq.id)}
                                  style={{ width: "16px", height: "16px", accentColor: "#111827", cursor: "pointer" }}
                                />
                                <div>
                                  <h4>{enq.shop}</h4>
                                  <span className="req-date">Contact Email: <strong>{enq.email}</strong></span>
                                </div>
                              </div>
                              <div className="budget-tag" style={{ background: '#f1f2f4', color: '#202223', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '4px 10px', fontSize: '12px', fontWeight: 'bold' }}>
                                Budget: {enq.budget}
                              </div>
                            </div>
                            <p className="description wrap-desc" style={{ marginTop: '10px', marginBottom: '8px' }}>"{enq.description}"</p>

                            {enq.imageUrl && (
                              <div style={{ marginTop: '12px', marginBottom: '12px' }}>
                                <span className="lbl" style={{ fontSize: '11px', fontWeight: 'bold', display: 'block', marginBottom: '4px', color: 'var(--text-muted)' }}>Reference Attachment:</span>
                                <a href={enq.imageUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block' }}>
                                  <img src={enq.imageUrl} alt="Reference Attachment" style={{ maxWidth: '180px', maxHeight: '120px', objectFit: 'contain', borderRadius: '8px', border: '1px solid rgba(0, 0, 0, 0.08)', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.02)' }} />
                                </a>
                              </div>
                            )}

                            <div className="row-actions" style={{ borderTopColor: 'rgba(0, 0, 0, 0.06)', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <div className="status-picker-override">
                                <span className="lbl">Status Override:</span>
                                <select
                                  value={enq.status}
                                  onChange={(e) => handleEnquiryStatusChange(enq.id, e.target.value)}
                                  className="override-select"
                                  disabled={navigation.state !== "idle"}
                                >
                                  <option value="pending">Pending Review</option>
                                  <option value="reviewing">In Progress / Reviewing</option>
                                  <option value="completed">Completed / Delivered</option>
                                </select>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                  Received: {new Date(enq.createdAt).toLocaleString()}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleEnquiryDelete(enq.id, enq.shop)}
                                  style={{ background: "#fee2e2", color: "#dc2626", border: "1px solid #fca5a5", padding: "6px 14px", borderRadius: "6px", fontSize: "12px", fontWeight: "bold", cursor: "pointer" }}
                                  disabled={navigation.state !== "idle"}
                                >
                                  Delete Enquiry
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    <PaginationControls
                      currentPage={pageEnquiries}
                      totalItems={filteredEnquiries.length}
                      pageSize={pageSize}
                      onPageChange={setPageEnquiries}
                    />
                  </>
                )}
              </div>
            )}

            {/* TAB 6: BROADCAST ALERTS */}
            {activeTab === "notifications" && (
              <div className="requests-grid-list">
                {/* Broadcast Form */}
                <div className="submission-row-card" style={{ borderLeft: '4px solid #10b981', background: '#f8fafc', marginBottom: '24px' }}>
                  <div className="row-top" style={{ marginBottom: '16px' }}>
                    <div className="title-block">
                      <h4 style={{ fontSize: '18px', fontWeight: 'bold' }}>Broadcast Announcement to All Installed Stores</h4>
                      <p style={{ fontSize: '13px', color: '#6d7175', marginTop: '4px' }}>
                        Publishes an announcement banner in-app to all merchant stores and dispatches a browser push alert via OneSignal to active subscribers.
                      </p>
                    </div>
                  </div>

                  {/* Quick Preset Buttons */}
                  <div style={{ marginBottom: '16px' }}>
                    <div style={{ fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '8px' }}>
                      Quick Templates (Click to fill):
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setBroadcastTitle("New Premium Sections Live!");
                          setBroadcastBody("Explore freshly added theme sections in the Explore tab today!");
                          setBroadcastUrl("/app/sections");
                        }}
                        style={{ background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
                      >
                        New Sections Released
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBroadcastTitle("Need Help Customizing Any Section?");
                          setBroadcastBody("Our developer team can install and style sections for free!");
                          setBroadcastUrl("mailto:mitulzalavadiya10@gmail.com");
                        }}
                        style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
                      >
                        Free Styling Help
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBroadcastTitle("Boost Your Store Conversions");
                          setBroadcastBody("Add high-converting timer, bundle and FAQ sections to boost sales!");
                          setBroadcastUrl("/app/sections");
                        }}
                        style={{ background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
                      >
                        Conversion Boost Tip
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                      <div className="ai-form-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#111' }}>
                          Notification Title <span style={{ color: '#ef4444' }}>*</span>
                        </label>
                        <input
                          type="text"
                          value={broadcastTitle}
                          onChange={(e) => setBroadcastTitle(e.target.value)}
                          placeholder="e.g. Flash Sale Layout Active!"
                          style={{ height: '40px', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', background: '#fff' }}
                        />
                      </div>
                      <div className="ai-form-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#111' }}>
                          Action Link (Redirect URL)
                        </label>
                        <input
                          type="text"
                          value={broadcastUrl}
                          onChange={(e) => setBroadcastUrl(e.target.value)}
                          placeholder="e.g. /app/sections or mailto:mitulzalavadiya10@gmail.com"
                          style={{ height: '40px', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', background: '#fff' }}
                        />
                      </div>
                    </div>

                    <div className="ai-form-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#111' }}>
                          Body Message <span style={{ color: '#ef4444' }}>*</span>
                        </label>
                        <span style={{ fontSize: '12px', color: broadcastBody.length >= 75 ? '#ef4444' : '#64748b' }}>
                          {broadcastBody.length}/75 characters
                        </span>
                      </div>
                      <textarea
                        value={broadcastBody}
                        onChange={(e) => setBroadcastBody(e.target.value)}
                        placeholder="e.g. Drive 18% more sales with the new countdown timer section!"
                        maxLength={75}
                        style={{ height: '80px', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', resize: 'none', background: '#fff' }}
                      />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-start', marginTop: '10px' }}>
                      <button
                        type="button"
                        disabled={navigation.state !== 'idle' || !broadcastTitle.trim() || !broadcastBody.trim()}
                        onClick={() => {
                          if (!broadcastTitle.trim() || !broadcastBody.trim()) {
                            showToast("Please enter both a title and message body.", "error");
                            return;
                          }

                          submit(
                            {
                              actionType: "admin_broadcast_push",
                              title: broadcastTitle.trim(),
                              body: broadcastBody.trim(),
                              url: broadcastUrl.trim(),
                            },
                            { method: "post" }
                          );
                        }}
                        style={{
                          background: (!broadcastTitle.trim() || !broadcastBody.trim() || navigation.state !== 'idle')
                            ? '#94a3b8'
                            : 'linear-gradient(135deg, #10b981, #059669)',
                          color: '#ffffff',
                          fontWeight: '700',
                          border: 'none',
                          cursor: (!broadcastTitle.trim() || !broadcastBody.trim() || navigation.state !== 'idle') ? 'not-allowed' : 'pointer',
                          padding: '12px 24px',
                          borderRadius: '8px',
                          boxShadow: '0 4px 12px rgba(16, 185, 129, 0.2)',
                          fontSize: '14px',
                          transition: 'all 0.2s',
                        }}
                      >
                        {navigation.state !== 'idle' ? 'Publishing Broadcast...' : 'Publish Broadcast Alert to All Merchants'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Broadcast History Log */}
                <div className="submission-row-card" style={{ borderLeft: '4px solid #6366f1' }}>
                  <h5 style={{ fontSize: "16px", fontWeight: "700", marginBottom: "12px", color: "#1e293b" }}>
                    Sent Broadcast Notifications Log ({broadcastHistory.length})
                  </h5>
                  {broadcastHistory.length === 0 ? (
                    <p style={{ fontSize: "13px", color: "#64748b" }}>No broadcast notifications recorded yet.</p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                      {broadcastHistory.map((bc: any, idx: number) => (
                        <div
                          key={bc.id}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            padding: "14px 18px",
                            background: idx === 0 ? "#f0fdf4" : "#ffffff",
                            border: idx === 0 ? "1px solid #bbf7d0" : "1px solid #e2e8f0",
                            borderRadius: "8px",
                          }}
                        >
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                              <strong style={{ fontSize: "14px", color: "#0f172a" }}>{bc.title}</strong>
                              {idx === 0 && (
                                <span style={{ fontSize: "11px", fontWeight: "700", background: "#dcfce7", color: "#15803d", padding: "2px 8px", borderRadius: "12px", border: "1px solid #86efac" }}>
                                  Active In-App Announcement
                                </span>
                              )}
                            </div>
                            <span style={{ fontSize: "13px", color: "#475569", display: "block" }}>{bc.body}</span>
                            {bc.url && (
                              <a href={bc.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: "12px", color: "#2563eb", marginTop: "4px", display: "inline-block", textDecoration: "underline" }}>
                                Action Link: {bc.url}
                              </a>
                            )}
                            <span style={{ fontSize: "11px", color: "#94a3b8", display: "block", marginTop: "4px" }}>
                              Sent at: {new Date(bc.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteBroadcast(bc.id)}
                            style={{ background: "#fee2e2", color: "#dc2626", border: "1px solid #fca5a5", padding: "6px 12px", borderRadius: "6px", fontSize: "12px", fontWeight: "bold", cursor: "pointer" }}
                            disabled={navigation.state !== "idle"}
                          >
                            Delete
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 7: REWARDS CONFIG */}
            {activeTab === "rewards" && (
              <div className="requests-grid-list">
                <div className="submission-row-card" style={{ borderLeft: '4px solid #3b82f6', background: '#f8fafc' }}>
                  <div className="row-top" style={{ marginBottom: '16px' }}>
                    <div className="title-block">
                      <h4 style={{ fontSize: '18px', fontWeight: 'bold' }}> Monthly Free Section Reward Configuration</h4>
                      <p style={{ fontSize: '13px', color: '#6d7175', marginTop: '4px' }}>
                        Configure the active free section reward that all merchants can claim during their 30-day cycle.
                      </p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {/* Status Overview */}
                    <div style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h5 style={{ fontSize: '15px', fontWeight: 'bold', color: '#111827', margin: 0 }}>Current Reward Cycle Status</h5>
                        <span style={{ fontSize: '12px', fontWeight: '700', padding: '4px 10px', borderRadius: '20px', background: freeSectionConfig.timeLeftSeconds > 0 ? '#dcfce7' : '#fee2e2', color: freeSectionConfig.timeLeftSeconds > 0 ? '#15803d' : '#b91c1c' }}>
                          {freeSectionConfig.timeLeftSeconds > 0 ? 'Active Cycle' : 'Expired / Rolling Over'}
                        </span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                        <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                          <span style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: '#64748b', textTransform: 'uppercase' }}>Active Free Section</span>
                          <strong style={{ fontSize: '15px', color: '#0f172a', display: 'block', marginTop: '2px' }}>{(freeSectionConfig as any).activeSectionName}</strong>
                          <span style={{ display: 'block', fontSize: '11px', color: '#94a3b8' }}>ID: {freeSectionConfig.currentSectionId}</span>
                        </div>
                        <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                          <span style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: '#64748b', textTransform: 'uppercase' }}>Time Remaining</span>
                          <strong style={{ fontSize: '15px', color: '#0f172a', display: 'block', marginTop: '2px' }}>
                            {Math.floor(freeSectionConfig.timeLeftSeconds / (3600 * 24))}d {Math.floor((freeSectionConfig.timeLeftSeconds / 3600) % 24)}h {Math.floor((freeSectionConfig.timeLeftSeconds / 60) % 60)}m
                          </strong>
                          <span style={{ display: 'block', fontSize: '11px', color: '#94a3b8' }}>30-day merchant claim window</span>
                        </div>
                        <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                          <span style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: '#64748b', textTransform: 'uppercase' }}>Next Scheduled Section</span>
                          <strong style={{ fontSize: '15px', color: '#0f172a', display: 'block', marginTop: '2px' }}>
                            {freeSectionConfig.nextSectionId ? (SECTIONS.find(s => s.id === freeSectionConfig.nextSectionId)?.name || freeSectionConfig.nextSectionId) : 'Auto-Curated Rotation'}
                          </strong>
                          <span style={{ display: 'block', fontSize: '11px', color: '#94a3b8' }}>{freeSectionConfig.nextSectionId ? 'Manually scheduled by Admin' : 'Rotates automatically if unset'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Configuration form */}
                    <div style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <h5 style={{ fontSize: '14px', fontWeight: 'bold', color: '#111827', margin: 0 }}>Configure Sections & Cycle</h5>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                        {/* Current Section Switcher */}
                        <div className="ai-form-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <label style={{ fontSize: '13px', fontWeight: '700', color: '#111827' }}>
                            Active Free Section (Immediate Change)
                          </label>
                          <select
                            value={currentSectionSelect}
                            onChange={(e) => setCurrentSectionSelect(e.target.value)}
                            style={{
                              height: '42px',
                              padding: '8px 12px',
                              border: '1px solid #cbd5e1',
                              borderRadius: '8px',
                              fontSize: '13px',
                              background: '#fff',
                              outline: 'none',
                              color: '#0f172a',
                              fontWeight: '600'
                            }}
                          >
                            {SECTIONS.map((sec) => (
                              <option key={sec.id} value={sec.id}>
                                {sec.name} (${sec.price})
                              </option>
                            ))}
                          </select>
                          <span style={{ fontSize: '11px', color: '#64748b' }}>
                            Changing this immediately updates the free reward displayed to all merchants on the Grow page.
                          </span>
                        </div>

                        {/* Next Month Section */}
                        <div className="ai-form-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <label style={{ fontSize: '13px', fontWeight: '700', color: '#111827' }}>
                            Next Month's Scheduled Free Section
                          </label>
                          <select
                            value={nextSectionSelect}
                            onChange={(e) => setNextSectionSelect(e.target.value)}
                            style={{
                              height: '42px',
                              padding: '8px 12px',
                              border: '1px solid #cbd5e1',
                              borderRadius: '8px',
                              fontSize: '13px',
                              background: '#fff',
                              outline: 'none',
                              color: '#0f172a'
                            }}
                          >
                            <option value="">-- Auto-Curated Rotation (Default) --</option>
                            {SECTIONS.map((sec) => (
                              <option key={sec.id} value={sec.id}>
                                {sec.name} (${sec.price})
                              </option>
                            ))}
                          </select>
                          <span style={{ fontSize: '11px', color: '#64748b' }}>
                            When the 30-day timer reaches 0, this section will automatically activate.
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                        <input
                          type="checkbox"
                          id="admin-reset-cycle"
                          checked={resetCycleChecked}
                          onChange={(e) => setResetCycleChecked(e.target.checked)}
                          style={{ width: '16px', height: '16px', accentColor: '#111827', cursor: 'pointer' }}
                        />
                        <label htmlFor="admin-reset-cycle" style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a', cursor: 'pointer' }}>
                          Reset 30-Day Countdown Timer Now (Gives merchants a fresh 30 days starting immediately)
                        </label>
                      </div>

                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginTop: '6px' }}>
                        <button
                          type="button"
                          disabled={navigation.state !== 'idle'}
                          onClick={() => {
                            submit(
                              {
                                actionType: "updateFreeSection",
                                currentSectionId: currentSectionSelect,
                                nextSectionId: nextSectionSelect,
                                resetCycle: String(resetCycleChecked)
                              },
                              { method: "post" }
                            );
                            setResetCycleChecked(false);
                          }}
                          style={{
                            background: '#111827',
                            color: '#ffffff',
                            fontWeight: '700',
                            border: 'none',
                            cursor: 'pointer',
                            padding: '10px 22px',
                            borderRadius: '8px',
                            fontSize: '13px',
                            transition: 'all 0.2s',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                          }}
                        >
                          {navigation.state !== 'idle' ? 'Saving Config...' : 'Save Free Section Reward Config'}
                        </button>

                        <button
                          type="button"
                          disabled={navigation.state !== 'idle'}
                          onClick={() => {
                            if (window.confirm("Are you sure you want to reset the 30-day countdown timer to start from today?")) {
                              submit(
                                {
                                  actionType: "updateFreeSection",
                                  currentSectionId: currentSectionSelect,
                                  nextSectionId: nextSectionSelect,
                                  resetCycle: "true"
                                },
                                { method: "post" }
                              );
                            }
                          }}
                          style={{
                            background: '#ffffff',
                            color: '#374151',
                            fontWeight: '600',
                            border: '1px solid #d1d5db',
                            cursor: 'pointer',
                            padding: '10px 18px',
                            borderRadius: '8px',
                            fontSize: '13px',
                            transition: 'all 0.2s'
                          }}
                        >
                          Reset 30-Day Timer Only
                        </button>
                      </div>
                    </div>

                    {/* Stores Claim Status List */}
                    <div style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '20px', marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px dashed #e2e8f0", paddingBottom: "10px" }}>
                        <h5 style={{ fontSize: '15px', fontWeight: 'bold', color: '#111', margin: 0 }}>
                          Merchants Claim Status ({filteredClaims.length})
                        </h5>
                        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                          <input
                            type="text"
                            placeholder="Filter claimed store domain..."
                            value={claimsSearch}
                            onChange={(e) => { setClaimsSearch(e.target.value); setPageClaims(1); }}
                            style={{ padding: "4px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }}
                          />
                          {(["all", "claimed", "unclaimed"] as const).map((cKey) => (
                            <button
                              key={cKey}
                              type="button"
                              onClick={() => { setClaimsFilter(cKey); setPageClaims(1); }}
                              style={{
                                padding: "4px 10px",
                                borderRadius: "6px",
                                fontSize: "11px",
                                fontWeight: "bold",
                                border: "1px solid #cbd5e1",
                                background: claimsFilter === cKey ? "#111827" : "#ffffff",
                                color: claimsFilter === cKey ? "#ffffff" : "#475569",
                                cursor: "pointer",
                                textTransform: "capitalize",
                              }}
                            >
                              {cKey}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {filteredClaims.length === 0 ? (
                          <p style={{ fontSize: '12px', color: '#6d7175' }}>No connected stores matching search filter.</p>
                        ) : (
                          <>
                            {filteredClaims
                              .slice((pageClaims - 1) * pageSize, pageClaims * pageSize)
                              .map((shopClaim: any) => (
                                <div
                                  key={shopClaim.shop}
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    padding: '8px 12px',
                                    background: '#f8fafc',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '8px',
                                    fontSize: '13px'
                                  }}
                                >
                                  <span style={{ fontWeight: '600', color: '#333' }}>{shopClaim.shop}</span>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    {shopClaim.claimed ? (
                                      <>
                                        <span style={{ background: '#e6f6f0', color: '#008060', padding: '2px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: 'bold' }}>
                                          Claimed 
                                        </span>
                                        <span style={{ fontSize: '11px', color: '#6d7175' }}>
                                          {shopClaim.claimedAt}
                                        </span>
                                      </>
                                    ) : (
                                      <span style={{ background: '#f1f3f5', color: '#6d7175', padding: '2px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: 'bold' }}>
                                        Not Claimed
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            <PaginationControls
                              currentPage={pageClaims}
                              totalItems={filteredClaims.length}
                              pageSize={pageSize}
                              onPageChange={setPageClaims}
                            />
                          </>
                        )}
                      </div>
                    </div>

                  </div>
                </div>
              </div>
            )}

            {/* TAB: HOMEPAGE TEMPLATES */}
            {activeTab === "templates" && (
              <div className="templates-admin-container">
                {/* Summary banner */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px", marginBottom: "20px" }}>
                  <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "14px 18px", boxShadow: "0 1px 3px rgba(0,0,0,0.02)" }}>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px" }}>Total Template Stacks</span>
                    <h4 style={{ margin: "4px 0 0", fontSize: "22px", fontWeight: "800", color: "#0f172a" }}>{installedTemplatesList.length}</h4>
                  </div>
                  <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "14px 18px", boxShadow: "0 1px 3px rgba(0,0,0,0.02)" }}>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px" }}>Stores Using Templates</span>
                    <h4 style={{ margin: "4px 0 0", fontSize: "22px", fontWeight: "800", color: "#0f172a" }}>
                      {new Set(installedTemplatesList.map((t: any) => t.shop)).size}
                    </h4>
                  </div>
                </div>

                {filteredTemplates.length === 0 ? (
                  <div className="empty-state-glass">
                    <img src={infoIcon} alt="info" />
                    <p>No homepage templates found matching your query.</p>
                    <span style={{ fontSize: "12px", color: "#64748b" }}>
                      When merchants click &quot;Add to Theme&quot; on any Homepage Template, the installed stack will automatically be tracked here in real-time.
                    </span>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "2fr 2fr 1.2fr 1fr 1fr 1.2fr",
                      padding: "10px 16px",
                      background: "#f1f5f9",
                      borderRadius: "8px",
                      fontWeight: "700",
                      fontSize: "12px",
                      color: "#475569",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px"
                    }}>
                      <div>Store Domain</div>
                      <div>Template Variant</div>
                      <div>Category</div>
                      <div>Sections</div>
                      <div>Installed Date</div>
                      <div style={{ textAlign: "right" }}>Store Actions</div>
                    </div>

                    {filteredTemplates
                      .slice((pageTemplates - 1) * pageSize, pageTemplates * pageSize)
                      .map((item: any, idx: number) => (
                        <div
                          key={`${item.shop}-${item.templateId}-${idx}`}
                          style={{
                            display: "grid",
                            gridTemplateColumns: "2fr 2fr 1.2fr 1fr 1fr 1.2fr",
                            alignItems: "center",
                            padding: "14px 16px",
                            background: "#ffffff",
                            border: "1px solid #e2e8f0",
                            borderRadius: "10px",
                            fontSize: "13px",
                            boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <a
                              href={`https://${item.shop}/admin`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: "#2563eb", fontWeight: "700", textDecoration: "none", display: "flex", alignItems: "center", gap: "4px" }}
                            >
                              {item.shop}
                              <span style={{ fontSize: "11px", color: "#94a3b8" }}>↗</span>
                            </a>
                          </div>

                          <div>
                            <strong style={{ color: "#0f172a", fontSize: "14px", display: "block" }}>{item.templateName || item.sectionName}</strong>
                            <span style={{ fontSize: "11px", color: "#64748b" }}>ID: {item.templateId || item.sectionId}</span>
                          </div>

                          <div>
                            <span style={{
                              display: "inline-block",
                              padding: "3px 8px",
                              borderRadius: "6px",
                              fontSize: "11px",
                              fontWeight: "700",
                              background: "#fdf2f8",
                              color: "#be185d",
                              border: "1px solid #fbcfe8"
                            }}>
                              {item.categoryName || item.category || "Homepage"}
                            </span>
                          </div>

                          <div>
                            <span style={{ fontWeight: "700", color: "#334155" }}>
                              {item.sectionsCount} Sections
                            </span>
                          </div>

                          <div style={{ color: "#64748b", fontSize: "12px" }}>
                            {new Date(item.installedAt).toLocaleDateString()}
                          </div>

                          <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                            <a
                              href={`https://${item.shop}/admin/themes`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                padding: "6px 12px",
                                borderRadius: "6px",
                                background: "#f1f5f9",
                                color: "#334155",
                                fontSize: "12px",
                                fontWeight: "600",
                                textDecoration: "none",
                                border: "1px solid #cbd5e1"
                              }}
                            >
                              Themes ↗
                            </a>
                          </div>
                        </div>
                      ))}

                    <PaginationControls
                      currentPage={pageTemplates}
                      totalItems={filteredTemplates.length}
                      pageSize={pageSize}
                      onPageChange={setPageTemplates}
                    />
                  </div>
                )}
              </div>
            )}

            {/* TAB: BOOKMARKED / SAVED SECTIONS */}
            {activeTab === "saved" && (
              <div className="saved-master-container">
                {filteredAllSaved.length === 0 ? (
                  <div className="empty-state-glass">
                    <img src={infoIcon} alt="info" />
                    <p>No bookmarked sections found matching your search.</p>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "2.5fr 3fr 2fr 2fr 1fr",
                      padding: "12px 18px",
                      background: "#f1f5f9",
                      borderRadius: "10px",
                      fontWeight: "700",
                      fontSize: "12px",
                      color: "#475569",
                      textTransform: "uppercase",
                    }}>
                      <div>Store Domain</div>
                      <div>Section Name</div>
                      <div>Category</div>
                      <div>Saved Date</div>
                      <div style={{ textAlign: "right" }}>Store Admin</div>
                    </div>

                    {filteredAllSaved
                      .slice((pageSaved - 1) * pageSize, pageSaved * pageSize)
                      .map((item: any, idx: number) => (
                        <div
                          key={`${item.shop}-${item.sectionId}-${idx}`}
                          style={{
                            display: "grid",
                            gridTemplateColumns: "2.5fr 3fr 2fr 2fr 1fr",
                            alignItems: "center",
                            padding: "14px 18px",
                            background: "#ffffff",
                            border: "1px solid #e2e8f0",
                            borderRadius: "10px",
                            fontSize: "13px",
                            boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
                          }}
                        >
                          <div>
                            <a
                              href={`https://${item.shop}/admin`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: "#2563eb", fontWeight: "700", textDecoration: "none" }}
                            >
                              {item.shop} ↗
                            </a>
                          </div>
                          <div>
                            <strong style={{ color: "#0f172a" }}>{item.sectionName}</strong>
                            <span style={{ display: "block", fontSize: "11px", color: "#64748b" }}>ID: {item.sectionId}</span>
                          </div>
                          <div>
                            <span style={{ padding: "3px 8px", borderRadius: "6px", background: "#fef3c7", color: "#b45309", fontSize: "11px", fontWeight: "700" }}>
                              {item.category}
                            </span>
                          </div>
                          <div style={{ color: "#64748b", fontSize: "12px" }}>
                            {new Date(item.savedAt).toLocaleDateString()}
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <a
                              href={`https://${item.shop}/admin`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ fontSize: "12px", color: "#2563eb", fontWeight: "600", textDecoration: "none" }}
                            >
                              Visit ↗
                            </a>
                          </div>
                        </div>
                      ))}

                    <PaginationControls
                      currentPage={pageSaved}
                      totalItems={filteredAllSaved.length}
                      pageSize={pageSize}
                      onPageChange={setPageSaved}
                    />
                  </div>
                )}
              </div>
            )}

            {/* TAB: PURCHASED SECTIONS */}
            {activeTab === "purchased" && (
              <div className="purchased-master-container">
                {filteredAllPurchased.length === 0 ? (
                  <div className="empty-state-glass">
                    <img src={infoIcon} alt="info" />
                    <p>No section purchases found matching your search.</p>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "2.5fr 3fr 2fr 2fr 1fr",
                      padding: "12px 18px",
                      background: "#f1f5f9",
                      borderRadius: "10px",
                      fontWeight: "700",
                      fontSize: "12px",
                      color: "#475569",
                      textTransform: "uppercase",
                    }}>
                      <div>Store Domain</div>
                      <div>Purchased Section</div>
                      <div>Amount Paid</div>
                      <div>Purchase Date</div>
                      <div style={{ textAlign: "right" }}>Store Admin</div>
                    </div>

                    {filteredAllPurchased
                      .slice((pagePurchased - 1) * pageSize, pagePurchased * pageSize)
                      .map((item: any, idx: number) => (
                        <div
                          key={`${item.shop}-${item.sectionId}-${idx}`}
                          style={{
                            display: "grid",
                            gridTemplateColumns: "2.5fr 3fr 2fr 2fr 1fr",
                            alignItems: "center",
                            padding: "14px 18px",
                            background: "#ffffff",
                            border: "1px solid #e2e8f0",
                            borderRadius: "10px",
                            fontSize: "13px",
                            boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
                          }}
                        >
                          <div>
                            <a
                              href={`https://${item.shop}/admin`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: "#2563eb", fontWeight: "700", textDecoration: "none" }}
                            >
                              {item.shop} ↗
                            </a>
                          </div>
                          <div>
                            <strong style={{ color: "#0f172a" }}>{item.sectionName}</strong>
                            <span style={{ display: "block", fontSize: "11px", color: "#64748b" }}>ID: {item.sectionId}</span>
                          </div>
                          <div>
                            <span style={{ padding: "3px 8px", borderRadius: "6px", background: "#ecfdf5", color: "#047857", fontSize: "12px", fontWeight: "800" }}>
                              ${item.amount}
                            </span>
                          </div>
                          <div style={{ color: "#64748b", fontSize: "12px" }}>
                            {new Date(item.purchasedAt).toLocaleDateString()}
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <a
                              href={`https://${item.shop}/admin`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ fontSize: "12px", color: "#2563eb", fontWeight: "600", textDecoration: "none" }}
                            >
                              Visit ↗
                            </a>
                          </div>
                        </div>
                      ))}

                    <PaginationControls
                      currentPage={pagePurchased}
                      totalItems={filteredAllPurchased.length}
                      pageSize={pageSize}
                      onPageChange={setPagePurchased}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {toast && (
        <div className={`admin-toast admin-toast--${toast.type}`} role="status" aria-live="polite">
          <div className="admin-toast-badge-icon">
            {toast.type === "error" ? (
              <span style={{ fontSize: "14px" }}>⚠️</span>
            ) : toast.type === "info" ? (
              <span style={{ fontSize: "14px" }}>ℹ️</span>
            ) : (
              <span style={{ fontSize: "14px", color: "#059669", fontWeight: "900" }}>✓</span>
            )}
          </div>
          <span className="admin-toast-message">{toast.message}</span>
          <button
            type="button"
            className="admin-toast-close"
            onClick={dismissToast}
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      )}

      <style dangerouslySetInnerHTML={{ __html: `
        :root {
          --glass-bg: rgba(255, 255, 255, 0.72);
          --glass-border: rgba(0, 0, 0, 0.08);
          --mint-light: #f1f2f4;
          --mint-mid: #d2d2d7;
          --mint-accent: #000000;
          --mint-hover: #222222;
          --text-dark: #111111;
          --text-muted: #6d7175;
        }

        .admin-container {
          padding: 40px 32px;
          background: #f6f6f7;
          min-height: 100vh;
          color: var(--text-dark);
          box-sizing: border-box;
        }

        /* PREMIUM GLASS HEADER */
        .admin-glass-header {
          background: rgba(255, 255, 255, 0.6);
          backdrop-filter: blur(16px);
          border: 1px solid var(--glass-border);
          border-radius: 20px;
          padding: 24px 32px;
          margin-bottom: 32px;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.01);
        }
        .header-main-title-container {
          display: flex;
          align-items: center;
          gap: 16px;
          margin-top: 8px;
        }
        .admin-profile-photo-wrapper {
          width: 68px;
          height: 68px;
          border-radius: 50%;
          overflow: hidden;
          border: 2.5px solid #ffffff;
          box-shadow: 0 4px 15px rgba(0, 0, 0, 0.06);
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #e2e8f0;
        }
        .admin-profile-photo {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: 46% 51%;
          transform: scale(2.2);
          transform-origin: 46% 51%;
          display: block;
        }

        .header-meta {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
        }

        .app-badge {
          display: flex;
          align-items: center;
          gap: 10px;
          background: #ffffff;
          padding: 6px 14px;
          border-radius: 99px;
          font-size: 13px;
          font-weight: 800;
          color: var(--text-dark);
          border: 1px solid #ebebeb;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.01);
        }


        .syncing-indicator {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          font-weight: 700;
          color: #b45309;
          background: #fffbeb;
          border: 1px solid #fde68a;
          padding: 6px 14px;
          border-radius: 99px;
        }

        .syncing-indicator.static {
          color: var(--text-dark);
          background: rgba(255, 255, 255, 0.85);
          border-color: var(--glass-border);
        }

        .spinner-dot {
          width: 8px;
          height: 8px;
          background: #d97706;
          border-radius: 50%;
          animation: pulseAnim 1.2s infinite ease-in-out;
        }

        .green-dot {
          width: 8px;
          height: 8px;
          background: var(--mint-accent);
          border-radius: 50%;
          box-shadow: 0 0 6px var(--mint-accent);
        }

        @keyframes pulseAnim {
          0%, 100% { opacity: 0.4; transform: scale(0.9); }
          50% { opacity: 1; transform: scale(1.1); }
        }

        .header-main-title h1 {
          margin: 0;
          font-size: 28px;
          font-weight: 900;
          letter-spacing: -0.8px;
          color: var(--text-dark);
        }

        .header-main-title p {
          margin: 4px 0 0 0;
          font-size: 13.5px;
          color: var(--text-muted);
          font-weight: 500;
        }

        /* METRIC CARDS */
        .admin-metrics-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
          gap: 24px;
          margin-bottom: 32px;
        }

        .metric-card-glass {
          background: rgba(255, 255, 255, 0.65);
          backdrop-filter: blur(12px);
          border: 1px solid var(--glass-border);
          border-radius: 20px;
          padding: 24px;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.01);
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }

        .metric-card-glass:hover {
          transform: translateY(-4px);
          box-shadow: 0 16px 36px rgba(0, 0, 0, 0.04);
          border-color: #202223;
        }

        .metric-card-glass.featured {
          background: linear-gradient(135deg, #ffffff 0%, #f1f2f4 100%);
          border-color: #cbd5e1;
        }

        .m-card-body {
          display: block;
        }

        .m-numbers {
          flex: 1;
        }

        .m-title {
          font-size: 11.5px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.8px;
          color: var(--text-muted);
          display: block;
        }

        .m-numbers h3 {
          margin: 4px 0;
          font-size: 32px;
          font-weight: 900;
          color: var(--text-dark);
        }

        .m-numbers p {
          margin: 0;
          font-size: 12.5px;
          font-weight: 600;
          color: var(--text-muted);
        }

        .dist-chips-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: 6px;
        }

        .dist-chip {
          font-size: 10px;
          font-weight: 800;
          padding: 2.5px 8px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.85);
          border: 1px solid #cbd5e1;
        }

        /* MAIN PANEL GLASS */
        .main-panel-glass {
          background: rgba(255, 255, 255, 0.82);
          backdrop-filter: blur(24px);
          border: 1px solid var(--glass-border);
          border-radius: 20px;
          padding: 32px;
          box-shadow: 0 16px 40px rgba(0, 0, 0, 0.02);
        }

        .panel-controls {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 20px;
          margin-bottom: 28px;
        }

        /* TABS */
        .tabs-navigation {
          display: flex;
          gap: 6px;
          background: #f1f2f4;
          padding: 5px;
          border-radius: 16px;
          border: 1px solid #ebebeb;
        }

        .tab-btn {
          border: none;
          background: transparent;
          padding: 10px 18px;
          border-radius: 12px;
          font-size: 13px;
          font-weight: 800;
          color: var(--text-muted);
          cursor: pointer;
          transition: all 0.2s ease;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .tab-btn:hover {
          color: var(--text-dark);
          background: rgba(255, 255, 255, 0.4);
        }

        .tab-btn.active {
          background: #ffffff;
          color: var(--text-dark);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
        }

        .badge-alert {
          background: #ef4444;
          color: #ffffff;
          font-size: 10px;
          padding: 1.5px 6px;
          border-radius: 99px;
          font-weight: 800;
        }

        /* SEARCH BAR */
        .search-wrapper {
          position: relative;
          width: 320px;
          max-width: 100%;
        }

        .search-icon-img {
          position: absolute;
          left: 14px;
          top: 50%;
          transform: translateY(-50%);
          width: 16px;
          height: 16px;
          opacity: 0.6;
        }

        .search-input {
          width: 100%;
          padding: 10px 14px 10px 42px;
          border: 1.5px solid #ebebeb;
          border-radius: 14px;
          font-size: 13.5px;
          font-weight: 600;
          outline: none;
          transition: all 0.2s ease;
          background: #ffffff;
          color: var(--text-dark);
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.02);
        }

        .search-input:focus {
          border-color: var(--mint-accent);
          box-shadow: 0 0 0 4px rgba(32, 34, 35, 0.08);
        }

        /* STORE CARDS */
        .stores-list-container {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .store-card-row {
          background: rgba(255, 255, 255, 0.6);
          border: 1px solid rgba(0, 0, 0, 0.08);
          border-radius: 18px;
          overflow: hidden;
          transition: all 0.25s ease;
        }

        .store-card-row:hover {
          background: #ffffff;
          border-color: rgba(0, 0, 0, 0.25);
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.03);
        }

        .store-main-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 18px 24px;
          cursor: pointer;
          flex-wrap: wrap;
          gap: 16px;
        }

        .store-domain-wrap {
          display: flex;
          align-items: center;
          gap: 12px;
          font-weight: 700;
          flex: 1;
          min-width: 250px;
        }

        .expand-chevron {
          font-size: 11px;
          color: var(--mint-accent);
          transition: transform 0.25s ease;
        }

        .store-card-row.open .expand-chevron {
          transform: rotate(90deg);
        }

        .store-domain-link {
          color: var(--text-dark);
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          transition: color 0.15s ease;
        }

        .store-domain-link:hover {
          color: var(--mint-hover);
        }


        .link-arrow-indicator {
          font-size: 10px;
          opacity: 0.5;
        }

        .store-row-badges {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        /* PLAN PILLS */
        .plan-badge-pill {
          font-size: 10.5px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          padding: 4px 12px;
          border-radius: 99px;
          background: #f1f5f9;
          color: #475569;
          border: 1px solid #cbd5e1;
        }

        .plan-badge-pill.starter { background: #eff6ff; color: #1d4ed8; border-color: #bfdbfe; }
        .plan-badge-pill.growth { background: #f5f3ff; color: #6d28d9; border-color: #ddd6fe; }
        .plan-badge-pill.all_access { background: #fff7ed; color: #c2410c; border-color: #fed7aa; }

        /* STATUS PILLS */
        .status-badge-pill {
          font-size: 11px;
          font-weight: 700;
          text-transform: capitalize;
          padding: 4px 10px;
          border-radius: 99px;
          background: #f1f5f9;
          color: #64748b;
          border: 1px solid #cbd5e1;
        }
        .status-badge-pill.active { background: #d1fae5; color: #065f46; border-color: #a7f3d0; }
        .status-badge-pill.cancelled { background: #fee2e2; color: #991b1b; border-color: #fca5a5; }

        /* OVERRIDE DROPDOWN */
        .store-manual-control {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .store-manual-control .lbl {
          font-size: 12px;
          font-weight: 700;
          color: var(--text-muted);
        }

        .override-select {
          padding: 6px 28px 6px 12px;
          border: 1.5px solid rgba(0, 0, 0, 0.1);
          border-radius: 10px;
          font-size: 12.5px;
          font-weight: 700;
          background-color: #ffffff;
          color: var(--text-dark);
          cursor: pointer;
          outline: none;
          appearance: none;
          -webkit-appearance: none;
          background-image: url("data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2224%22%20height%3D%2224%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23000000%22%20stroke-width%3D%222.5%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%3E%3C%2Fpolyline%3E%3C%2Fsvg%3E");
          background-repeat: no-repeat;
          background-position: right 8px center;
          background-size: 12px;
        }

        .override-select:hover {
          border-color: var(--mint-hover);
        }

        /* EXPANDED PANEL */
        .store-expanded-panel {
          border-top: 1px solid rgba(0, 0, 0, 0.05);
          background: rgba(241, 242, 244, 0.4);
          padding: 24px;
        }

        .expanded-details-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 20px;
        }

        .details-card-mint {
          background: #ffffff;
          border: 1px solid rgba(0, 0, 0, 0.06);
          border-radius: 16px;
          padding: 20px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.01);
        }

        .details-card-mint h5 {
          margin: 0 0 12px 0;
          font-size: 13px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          color: var(--text-dark);
          border-bottom: 1.5px solid rgba(0, 0, 0, 0.05);
          padding-bottom: 8px;
        }

        .details-list-item {
          display: flex;
          justify-content: space-between;
          margin-bottom: 6px;
          font-size: 13px;
        }

        .details-list-item .label {
          font-weight: 700;
          color: var(--text-muted);
        }

        .details-list-item .value {
          color: #374151;
          font-weight: 500;
        }

        .no-details-text {
          font-style: italic;
          color: #9ca3af;
          font-size: 12.5px;
          margin: 0;
        }

        .sections-tag-list {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          max-height: 120px;
          overflow-y: auto;
        }

        .tag-pill {
          font-size: 10.5px;
          font-weight: 700;
          padding: 4px 10px;
          border-radius: 8px;
          border: 1px solid transparent;
        }

        .tag-pill.install { background: #f1f2f4; color: #111111; border-color: #d2d2d7; }
        .tag-pill.install .cat { font-weight: 500; opacity: 0.7; }
        .tag-pill.bookmark { background: #fffbeb; color: #92400e; border-color: #fde68a; }

        /* SHOWCASE & REQUESTS CARDS */
        .showcases-grid-list, .requests-grid-list {
          display: grid;
          grid-template-columns: 1fr;
          gap: 16px;
        }

        .submission-row-card {
          background: #ffffff;
          border: 1px solid rgba(0, 0, 0, 0.08);
          border-radius: 18px;
          padding: 24px;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .submission-row-card .row-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
          gap: 12px;
        }

        .title-block h4 {
          margin: 0;
          font-size: 16px;
          font-weight: 800;
          color: var(--text-dark);
        }

        .title-block .store-link {
          font-size: 12px;
          color: var(--mint-accent);
          text-decoration: none;
          font-weight: 700;
          display: inline-block;
          margin-top: 4px;
        }

        .title-block .store-link:hover {
          text-decoration: underline;
        }

        .submission-row-card .description {
          margin: 0;
          font-size: 13.5px;
          line-height: 1.5;
          color: #4b5563;
          font-style: italic;
        }

        .submission-row-card .row-actions {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-top: 1.5px solid rgba(0, 0, 0, 0.06);
          padding-top: 14px;
          flex-wrap: wrap;
          gap: 12px;
        }

        .stat-label {
          font-size: 13px;
          color: var(--text-muted);
        }

        .btn-approve {
          background: var(--mint-accent);
          color: #ffffff;
          border: none;
          padding: 8px 16px;
          border-radius: 10px;
          font-weight: 800;
          font-size: 12.5px;
          cursor: pointer;
          transition: background 0.15s;
        }

        .btn-approve:hover {
          background: var(--mint-hover);
        }

        .btn-reject {
          background: rgba(239, 68, 68, 0.08);
          color: #ef4444;
          border: 1px solid rgba(239, 68, 68, 0.2);
          padding: 7px 16px;
          border-radius: 10px;
          font-weight: 800;
          font-size: 12.5px;
          cursor: pointer;
          transition: all 0.15s;
        }

        .btn-reject:hover {
          background: #ef4444;
          color: #ffffff;
        }

        /* IDEAS CARD */
        .ideas-grid-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .idea-row-card {
          background: #ffffff;
          border: 1px solid rgba(0, 0, 0, 0.08);
          border-radius: 16px;
          padding: 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
          flex-wrap: wrap;
        }

        .idea-row-card .row-left h4 {
          margin: 0 0 6px 0;
          font-size: 15px;
          font-weight: 800;
        }

        .idea-row-card .row-left p {
          margin: 0;
          font-size: 13px;
          color: #4b5563;
        }

        .idea-row-card .row-right {
          display: flex;
          align-items: center;
          gap: 16px;
        }

        .votes-counter {
          display: flex;
          flex-direction: column;
          align-items: center;
          background: #fffbeb;
          border: 1px solid #fde68a;
          padding: 6px 12px;
          border-radius: 10px;
          min-width: 70px;
        }

        .votes-num {
          font-size: 16px;
          font-weight: 900;
          color: #d97706;
        }

        .votes-lbl {
          font-size: 9px;
          text-transform: uppercase;
          font-weight: 800;
          color: #b45309;
        }

        /* EMPTY STATE GLASS */
        .empty-state-glass {
          text-align: center;
          padding: 48px;
          color: var(--text-muted);
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
        }

        .empty-state-glass img {
          width: 32px;
          height: 32px;
          opacity: 0.6;
        }

        .empty-state-glass p {
          margin: 0;
          font-weight: 700;
          font-size: 14px;
        }

        /* ADMIN MODAL CARD */
        .admin-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(17, 24, 39, 0.4);
          backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 100000;
          animation: fadeIn 0.2s ease forwards;
        }
        .admin-modal-card {
          background: #ffffff;
          border-radius: 24px;
          padding: 32px;
          width: 90%;
          max-width: 380px;
          box-shadow: 0 20px 50px rgba(17, 24, 39, 0.15);
          position: relative;
          text-align: center;
          border: 1px solid #ebebeb;
        }
        .admin-modal-close {
          position: absolute;
          top: 18px;
          right: 18px;
          background: none;
          border: none;
          font-size: 18px;
          color: #9ca3af;
          cursor: pointer;
          transition: color 0.15s;
        }
        .admin-modal-close:hover {
          color: #111827;
        }
        .admin-modal-profile-header {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
          margin-bottom: 24px;
        }
        .large-profile-photo-wrapper {
          width: 140px;
          height: 140px;
          border-radius: 50%;
          overflow: hidden;
          border: 3.5px solid #ffffff;
          box-shadow: 0 4px 15px rgba(0, 0, 0, 0.08);
        }
        .large-profile-photo {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: 46% 51%;
          transform: scale(2.2);
          transform-origin: 46% 51%;
          display: block;
        }
        .admin-modal-profile-header h3 {
          margin: 0;
          font-size: 18px;
          font-weight: 800;
          color: #111827;
        }
        .role-tag {
          font-size: 11px;
          font-weight: 800;
          color: #202223;
          background: #f1f2f4;
          padding: 4px 12px;
          border-radius: 99px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        .admin-modal-details {
          display: flex;
          flex-direction: column;
          gap: 12px;
          text-align: left;
          background: #f9fafb;
          padding: 18px;
          border-radius: 16px;
          border: 1px solid #f3f4f6;
        }
        .detail-item {
          display: flex;
          justify-content: space-between;
          font-size: 12.5px;
          line-height: 1.4;
        }
        .detail-item .label {
          color: #6b7280;
          font-weight: 600;
        }
        .detail-item .value {
          color: #1f2937;
          font-weight: 700;
        }
        .detail-item .value.status-online {
          color: #16a34a;
        }
        .detail-item .value.path-value {
          font-family: monospace;
          font-size: 11.5px;
          background: #e2e8f0;
          padding: 2px 6px;
          border-radius: 4px;
          word-break: break-all;
        }

        /* UTILITY & LEGACY COMPATIBILITY CLASSES */
        .req-date {
          font-size: 12px;
          color: var(--text-muted);
        }
        .description.wrap-desc {
          white-space: pre-wrap;
        }
        .status-badge-pill.none {
          background: #fee2e2;
          color: #b91c1c;
          border: 1px solid #fca5a5;
        }
        .status-badge-pill.free {
          background: #f1f2f4;
          color: #374151;
          border: 1px solid #d1d5db;
        }
        .status-badge-pill.all {
          background: #eff6ff;
          color: #1d4ed8;
          border: 1px solid #bfdbfe;
        }
        .no-details-text {
          font-size: 12px;
          color: #94a3b8;
          font-style: italic;
          margin: 0;
        }

        /* GLOBAL BUTTON CLICK & DISABLED STATES */
        button {
          transition: transform 0.08s ease, background 0.15s ease, opacity 0.15s ease, box-shadow 0.15s ease;
        }
        button:not(:disabled):active, .tab-btn:not(:disabled):active, .btn-approve:not(:disabled):active, .btn-reject:not(:disabled):active {
          transform: scale(0.97) !important;
        }
        button:disabled, select:disabled, input:disabled {
          opacity: 0.55 !important;
          cursor: not-allowed !important;
          pointer-events: none !important;
          filter: grayscale(0.2);
        }

        /* MODERN HIGH-Z-INDEX TOAST NOTIFICATION */
        .admin-toast {
          position: fixed;
          top: 24px;
          right: 24px;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 14px 20px;
          border-radius: 14px;
          background: #ffffff;
          box-shadow: 0 12px 36px rgba(0, 0, 0, 0.12), 0 2px 6px rgba(0, 0, 0, 0.04);
          z-index: 9999999;
          font-size: 13.5px;
          font-weight: 600;
          max-width: 440px;
          animation: adminToastIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
          border: 1px solid rgba(0, 0, 0, 0.08);
        }
        .admin-toast--success {
          border-left: 4px solid #10b981;
          color: #065f46;
        }
        .admin-toast--error {
          border-left: 4px solid #ef4444;
          color: #991b1b;
        }
        .admin-toast--info {
          border-left: 4px solid #3b82f6;
          color: #1e40af;
        }
        .admin-toast-badge-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 26px;
          height: 26px;
          border-radius: 50%;
          background: rgba(0, 0, 0, 0.04);
          flex-shrink: 0;
        }
        .admin-toast-message {
          flex: 1;
          line-height: 1.4;
          word-break: break-word;
        }
        .admin-toast-close {
          background: #f3f4f6;
          border: none;
          color: #6b7280;
          cursor: pointer;
          font-size: 12px;
          font-weight: 800;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-left: 6px;
          flex-shrink: 0;
          transition: all 0.15s ease;
        }
        .admin-toast-close:hover {
          background: #e5e7eb;
          color: #111827;
          transform: scale(1.08);
        }
        @keyframes adminToastIn {
          from {
            transform: translateY(-16px) scale(0.96);
            opacity: 0;
          }
          to {
            transform: translateY(0) scale(1);
            opacity: 1;
          }
        }
      `}} />
      </>
    </Page>
  );
}
