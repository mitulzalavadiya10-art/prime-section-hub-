import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData, useNavigate, useRevalidator } from "react-router";
import { useState, useCallback, useEffect } from "react";
import {
  Page,
  Card,
  BlockStack,
  InlineStack,
  Text,
  Grid,
  Box,
  Button,
  ProgressBar,
  Collapsible,
  Popover,
  ActionList,
  Modal,
  Banner,
  Badge,
  TextField,
  Divider,
} from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { getCached, setCached } from "../utils/cache.server";
import { SECTIONS } from "../data/sections";
import { TEMPLATE_CATEGORIES } from "../data/templatesData";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../components/LanguageSwitcher";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const cacheKey = `index_loader_${shop}`;
  const cachedData = getCached<any>(cacheKey);
  if (cachedData) {
    return cachedData;
  }

  const [dbSub, installedSections, pushSub] = await Promise.all([
    db.shopSubscription.findUnique({ where: { shop } }).catch(() => null),
    db.installedSection.findMany({
      where: { shop, isActive: true },
      select: { sectionId: true },
    }).catch(() => []),
    (db as any).pushSubscription.findFirst({ where: { shop } }).catch(() => null),
  ]);

  let shopName = dbSub?.shopName || "";
  if (!shopName) {
    let rawShop = shop.replace(".myshopify.com", "");
    shopName = rawShop
      .replace(/^quickstart-/, "")
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    if (!shopName || shopName.length < 3) shopName = "Store Owner";
  }

  const totalTemplatesCount = TEMPLATE_CATEGORIES.reduce((acc, cat) => {
    return acc + (cat.variants ? cat.variants.length : 0);
  }, 0);

  const result = {
    shop,
    shopName,
    installedSectionsCount: installedSections.length,
    totalSectionsCount: SECTIONS.length,
    totalTemplatesCount: totalTemplatesCount || 5,
    isPushSubscribed: !!pushSub,
  };

  return setCached(cacheKey, result, 60000);
};

export const shouldRevalidate = ({ formMethod, actionResult }: any) => {
  if (formMethod && formMethod !== "GET") return true;
  if (actionResult) return true;
  return false;
};

export default function HomePage() {
  const { t } = useTranslation();
  const {
    shop,
    shopName,
    installedSectionsCount,
    totalSectionsCount,
    totalTemplatesCount,
    isPushSubscribed,
  } = useLoaderData<typeof loader>();
  const navigate = useNavigate();
  const revalidator = useRevalidator();

  const [subscribed, setSubscribed] = useState(isPushSubscribed || false);

  useEffect(() => {
    setSubscribed(isPushSubscribed || false);
  }, [isPushSubscribed]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "PRIME_SECTION_HUB_PUSH_SUBSCRIBED") {
        setSubscribed(true);
        revalidator.revalidate();
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [revalidator]);

  const openNotificationPopup = useCallback(() => {
    window.open(
      `/push-subscribe?shop=${encodeURIComponent(shop)}`,
      "PushSubscribe",
      "width=480,height=600,left=250,top=120"
    );
  }, [shop]);

  const appNavigate = useCallback((path: string) => {
    const currentSearch = typeof window !== "undefined" ? (window.location.search || sessionStorage.getItem("shopify_search") || `?shop=${shop}`) : "";
    if (path.includes("?")) {
      const [base, query] = path.split("?");
      const mergedParams = new URLSearchParams(currentSearch);
      new URLSearchParams(query).forEach((v, k) => mergedParams.set(k, v));
      navigate(`${base}?${mergedParams.toString()}`);
    } else {
      navigate(`${path}${currentSearch}`);
    }
  }, [navigate, shop]);

  // Onboarding & UI states
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [guideOpen, setGuideOpen] = useState(true);
  const [guideDismissed, setGuideDismissed] = useState(false);
  const [popoverActive, setPopoverActive] = useState(false);
  const [activeStepId, setActiveStepId] = useState<string | null>(
    installedSectionsCount === 0 ? "add-section" : "customize"
  );
  const [skippedSteps, setSkippedSteps] = useState<Record<string, boolean>>({});

  // Video Modal State
  const [activeVideo, setActiveVideo] = useState<{
    id: string;
    title: string;
  } | null>(null);

  // Custom Support Modal State
  const [supportModal, setSupportModal] = useState<{
    open: boolean;
    type: "custom_section" | "report_bug" | "contact_support" | null;
  }>({ open: false, type: null });

  const [supportFormMessage, setSupportFormMessage] = useState("");
  const [supportFormSent, setSupportFormSent] = useState(false);

  const togglePopover = useCallback(
    () => setPopoverActive((active) => !active),
    []
  );

  // Quick Guides Data (3 Video Cards)
  const quickGuides = [
    {
      id: "ohLiypQ-Qa8",
      overlayTitle: t("dashboard.video1_overlay"),
      title: t("dashboard.video1_title"),
      duration: "2:07",
      actionLabel: t("dashboard.try_it"),
      onAction: () => appNavigate("/app/sections"),
      youtubeUrl: "https://youtu.be/ohLiypQ-Qa8",
    },
    {
      id: "dsNNWYILRFo",
      overlayTitle: t("dashboard.video2_overlay"),
      title: t("dashboard.video2_title"),
      duration: "2:49",
      actionLabel: t("dashboard.try_it"),
      onAction: () => appNavigate("/app/ai-studio"),
      youtubeUrl: "https://youtu.be/dsNNWYILRFo",
    },
    {
      id: "2M13L18AugI",
      overlayTitle: t("dashboard.video3_overlay"),
      title: t("dashboard.video3_title"),
      duration: "7:25",
      actionLabel: t("dashboard.try_it"),
      onAction: () => appNavigate("/app/sections"),
      youtubeUrl: "https://youtu.be/2M13L18AugI",
    },
  ];

  // 5 Feature-focused Onboarding Steps
  const steps = [
    {
      id: "add-section",
      title: t("dashboard.step_add_title"),
      description: t("dashboard.step_add_desc", { count: totalSectionsCount }),
      done: installedSectionsCount > 0,
      actionLabel: t("dashboard.step_add_action"),
      onAction: () => appNavigate("/app/sections"),
    },
    {
      id: "customize",
      title: t("dashboard.step_customize_title"),
      description: t("dashboard.step_customize_desc"),
      done: installedSectionsCount > 0,
      actionLabel: t("dashboard.step_customize_action"),
      onAction: () =>
        window.open(
          `https://${shop}/admin/themes/current/editor`,
          "_blank"
        ),
    },
    {
      id: "ai-studio",
      title: t("dashboard.step_ai_title"),
      description: t("dashboard.step_ai_desc"),
      done: skippedSteps["ai-studio"] || false,
      actionLabel: t("dashboard.step_ai_action"),
      onAction: () => appNavigate("/app/ai-studio"),
    },
    {
      id: "grow-rewards",
      title: t("dashboard.step_grow_title"),
      description: t("dashboard.step_grow_desc"),
      done: skippedSteps["grow-rewards"] || false,
      actionLabel: t("dashboard.step_grow_action"),
      onAction: () => appNavigate("/app/grow"),
    },
    {
      id: "homepage-templates",
      title: t("dashboard.step_templates_title"),
      description: t("dashboard.step_templates_desc"),
      done: skippedSteps["homepage-templates"] || false,
      actionLabel: t("dashboard.step_templates_action"),
      onAction: () => appNavigate("/app/homepage-templates"),
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const totalSteps = steps.length;
  const progressPct = Math.round((completedCount / totalSteps) * 100);
  const setupComplete = completedCount === totalSteps;

  const handleSkip = (stepId: string) => {
    setSkippedSteps((prev) => ({ ...prev, [stepId]: true }));
    const currentIndex = steps.findIndex((s) => s.id === stepId);
    const nextStep = steps.find((s, idx) => idx > currentIndex && !s.done);
    if (nextStep) {
      setActiveStepId(nextStep.id);
    }
  };

  const handleSendSupportMessage = () => {
    const typeTitle =
      supportModal.type === "custom_section"
        ? "Custom Section Request"
        : supportModal.type === "report_bug"
        ? "Section Bug Report"
        : "Support Request";

    const subject = encodeURIComponent(`[${typeTitle}] from ${shopName} (${shop})`);
    const body = encodeURIComponent(
      `Shopify Store Domain: ${shop}\nStore Name: ${shopName}\nRequest Category: ${typeTitle}\n\nDetails:\n${supportFormMessage}`
    );

    window.open(`mailto:mitulzalavadiya10@gmail.com?subject=${subject}&body=${body}`, "_blank");

    setSupportFormSent(true);
    setTimeout(() => {
      setSupportModal({ open: false, type: null });
      setSupportFormSent(false);
      setSupportFormMessage("");
    }, 2500);
  };

  return (
    <Page fullWidth title="" subtitle="">
      <div style={{ maxWidth: "1000px", margin: "0 auto", paddingBottom: "40px" }}>
        <BlockStack gap="400">

          {/* ── 1. WELCOME HEADER (Unboxed & Seamless Header Style - 1 Single Row) ── */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "20px",
              padding: "4px 8px 12px 8px",
            }}
          >
            <div style={{ flex: "1 1 auto", minWidth: 0 }}>
              <Text as="h1" variant="headingLg" fontWeight="bold">
                {t("dashboard.welcome")}, {shopName}!
              </Text>
              <div style={{ marginTop: "2px" }}>
                <Text as="p" variant="bodyMd" tone="subdued">
                  {t("dashboard.subtitle")}
                </Text>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                flexShrink: 0,
                whiteSpace: "nowrap",
              }}
            >
              <LanguageSwitcher compact />
              <Button
                variant="secondary"
                onClick={openNotificationPopup}
              >
                {subscribed ? "Alerts Active" : "Enable Alerts"}
              </Button>
              <Button variant="primary" onClick={() => appNavigate("/app/sections")}>
                {t("dashboard.explore_catalog")}
              </Button>
              <Button variant="secondary" onClick={() => appNavigate("/app/ai-studio")}>
                {t("nav.ai_studio")}
              </Button>
            </div>
          </div>

          {/* ── 2. SHOPIFY-NATIVE SETUP GUIDE ── */}
          {!setupComplete && !guideDismissed && (
            <Card padding="0">
              <Box padding="400">
                <BlockStack gap="200">
                  <InlineStack align="space-between" blockAlign="center" wrap>
                    <Text as="h3" variant="headingMd">
                      {t("dashboard.setup_guide")}
                    </Text>
                    <InlineStack gap="100">
                      {/* 3-DOTS POPOVER MENU */}
                      <Popover
                        active={popoverActive}
                        activator={
                          <Button
                            variant="tertiary"
                            size="medium"
                            onClick={togglePopover}
                            icon={
                              <svg viewBox="0 0 20 20" style={{ width: "20px", height: "20px" }} focusable="false" aria-hidden="true">
                                <path d="M6 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z"></path>
                                <path d="M11.5 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z"></path>
                                <path d="M17 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z"></path>
                              </svg>
                            }
                          />
                        }
                        onClose={() => setPopoverActive(false)}
                      >
                        <ActionList
                          actionRole="menuitem"
                          items={[
                            {
                              content: t("dashboard.menu_video_tutorials"),
                              onAction: () => {
                                setPopoverActive(false);
                                window.open("https://youtube.com/@ai-section-hub?si=rGLBqDO4lu1PzYEo", "_blank");
                              },
                            },
                            {
                              content: t("dashboard.menu_help_docs"),
                              onAction: () => {
                                setPopoverActive(false);
                                appNavigate("/app/help");
                              },
                            },
                            {
                              content: t("dashboard.menu_dismiss_guide"),
                              destructive: true,
                              onAction: () => {
                                setPopoverActive(false);
                                setGuideDismissed(true);
                              },
                            },
                          ]}
                        />
                      </Popover>

                      {/* COLLAPSE CHEVRON BUTTON */}
                      <Button
                        variant="tertiary"
                        size="medium"
                        onClick={() => setGuideOpen((prev) => !prev)}
                        icon={
                          <svg viewBox="0 0 20 20" style={{ width: "20px", height: "20px", transform: guideOpen ? "rotate(0deg)" : "rotate(180deg)", transition: "transform 0.2s ease" }} focusable="false" aria-hidden="true">
                            <path fillRule="evenodd" d="M14.53 12.28a.75.75 0 0 1-1.06 0l-3.47-3.47-3.47 3.47a.75.75 0 0 1-1.06-1.06l4-4a.75.75 0 0 1 1.06 0l4 4a.75.75 0 0 1 0 1.06Z"></path>
                          </svg>
                        }
                      />
                    </InlineStack>
                  </InlineStack>

                  <Text as="p" variant="bodyMd">
                    {t("dashboard.setup_guide_sub")}
                  </Text>

                  <div style={{ marginTop: "0.4rem" }}>
                    <InlineStack blockAlign="center" gap="200" wrap>
                      <Text as="span" variant="bodySm">
                        {t("dashboard.completed_count", { completed: completedCount, total: totalSteps })}
                      </Text>
                      <div style={{ width: "100px" }}>
                        <ProgressBar size="small" tone="primary" progress={progressPct} />
                      </div>
                    </InlineStack>
                  </div>
                </BlockStack>
              </Box>

              {/* Steps Collapsible List */}
              <Collapsible open={guideOpen} id="setup-guide-collapsible">
                <Box padding="200">
                  <BlockStack gap="100">
                    {steps.map((step) => {
                      const isExpanded = activeStepId === step.id;

                      return (
                        <div
                          key={step.id}
                          style={{
                            background: isExpanded ? "var(--p-color-bg-surface-active, #f3f3f4)" : "transparent",
                            borderRadius: "8px",
                            padding: isExpanded ? "14px 16px" : "8px 12px",
                            transition: "all 0.15s ease",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "flex-start",
                              gap: "12px",
                              width: "100%",
                            }}
                          >
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveStepId(isExpanded ? null : step.id);
                              }}
                              style={{
                                cursor: "pointer",
                                flexShrink: 0,
                                paddingTop: "2px",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              {step.done ? (
                                <div
                                  style={{
                                    width: "20px",
                                    height: "20px",
                                    borderRadius: "100%",
                                    background: "#303030",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                  }}
                                >
                                  <svg viewBox="0 0 20 20" style={{ width: "14px", height: "14px", fill: "white" }}>
                                    <path fillRule="evenodd" d="M15.78 5.97a.75.75 0 0 1 0 1.06l-6.5 6.5a.75.75 0 0 1-1.06 0l-3.25-3.25a.75.75 0 1 1 1.06-1.06l2.72 2.72 5.97-5.97a.75.75 0 0 1 1.06 0Z" />
                                  </svg>
                                </div>
                              ) : (
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                  <path fillRule="evenodd" clipRule="evenodd" d="M10.5334 2.10692C11.0126 2.03643 11.5024 2 12 2C12.4976 2 12.9874 2.03643 13.4666 2.10692C14.013 2.18729 14.3908 2.6954 14.3104 3.2418C14.23 3.78821 13.7219 4.166 13.1755 4.08563C12.7924 4.02927 12.3999 4 12 4C11.6001 4 11.2076 4.02927 10.8245 4.08563C10.2781 4.166 9.76995 3.78821 9.68958 3.2418C9.6092 2.6954 9.987 2.18729 10.5334 2.10692ZM7.44122 4.17428C7.77056 4.61763 7.67814 5.24401 7.23479 5.57335C6.603 6.04267 6.04267 6.603 5.57335 7.23479C5.24401 7.67814 4.61763 7.77056 4.17428 7.44122C3.73094 7.11188 3.63852 6.4855 3.96785 6.04216C4.55386 5.25329 5.25329 4.55386 6.04216 3.96785C6.4855 3.63852 7.11188 3.73094 7.44122 4.17428ZM16.5588 4.17428C16.8881 3.73094 17.5145 3.63852 17.9578 3.96785C18.7467 4.55386 19.4461 5.25329 20.0321 6.04216C20.3615 6.4855 20.2691 7.11188 19.8257 7.44122C19.3824 7.77056 18.756 7.67814 18.4267 7.23479C17.9573 6.603 17.397 6.04267 16.7652 5.57335C16.3219 5.24401 16.2294 4.61763 16.5588 4.17428ZM3.2418 9.68958C3.78821 9.76995 4.166 10.2781 4.08563 10.8245C4.02927 11.2076 4 11.6001 4 12C4 12.3999 4.02927 12.7924 4.08563 13.1755C4.166 13.7219 4.87478 14.23 5.57335 14.3104C2.6954 14.3908 2.18729 14.013 2.10692 13.4666C2.03643 12.9874 2 12.4976 2 12C2 11.5024 2.03643 11.0126 2.10692 10.5334C2.18729 9.987 2.6954 9.6092 2.6954 9.6092ZM20.7582 9.68958C21.3046 9.6092 21.8127 9.987 21.8931 10.5334C21.9636 11.0126 22 11.5024 22 12C22 12.4976 21.9636 12.9874 21.8931 13.4666C21.8127 14.013 21.3046 14.3908 20.7582 14.3104C20.2118 14.23 19.834 13.7219 19.9144 13.1755C19.9707 12.7924 20 11.6001 20 12C20 11.6001 19.9707 11.2076 19.9144 10.8245C19.834 10.2781 20.2118 9.76995 20.7582 9.68958ZM4.17428 16.5588C4.61763 16.2294 5.24401 16.3219 5.57335 16.7652C6.04267 17.397 6.603 17.9573 7.23479 18.4267C7.67814 18.756 7.77056 19.3824 7.44122 19.8257C7.11188 20.2691 6.4855 20.3615 6.04216 20.0321C5.25329 19.4461 4.55386 18.7467 3.96785 17.9578C3.63852 17.5145 3.73094 16.8881 4.17428 16.5588ZM19.8257 16.5588C20.2691 16.8881 20.3615 17.5145 20.0321 17.9578C19.4461 18.7467 18.7467 19.4461 17.9578 20.0321C17.5145 20.3615 16.8881 20.2691 16.5588 19.8257C16.2294 19.3824 16.3219 18.756 16.7652 18.4267C17.397 17.9573 17.9573 17.397 18.4267 16.7652C18.756 16.3219 19.3824 16.2294 19.8257 16.5588ZM9.68958 20.7582C9.76995 20.2118 10.2781 19.834 10.8245 19.9144C11.2076 19.9707 11.6001 20 12 20C12.3999 20 12.7924 19.9707 13.1755 19.9144C13.7219 19.834 14.23 20.2118 14.3104 20.7582C14.3908 21.3046 14.013 21.8127 13.4666 21.8931C12.9874 21.9636 12.4976 22 12 22C11.5024 22 11.0126 21.9636 10.5334 21.8931C9.987 21.8127 9.6092 20.7582 9.68958 20.7582Z" fill="#8C9196" />
                                </svg>
                              )}
                            </div>

                            <div
                              style={{ cursor: "pointer", width: "100%" }}
                              onClick={() => setActiveStepId(isExpanded ? null : step.id)}
                            >
                              <BlockStack gap="200">
                                <Text
                                  as="h4"
                                  variant={isExpanded ? "headingSm" : "bodyMd"}
                                >
                                  {step.title}
                                </Text>

                                <Collapsible open={isExpanded} id={`step-collapsible-${step.id}`}>
                                  <div style={{ paddingTop: "4px" }}>
                                    <BlockStack gap="300">
                                      <Text as="p" variant="bodyMd">
                                        {step.description}
                                      </Text>

                                      <InlineStack gap="200">
                                        <Button variant="primary" size="medium" onClick={step.onAction}>
                                          {step.actionLabel}
                                        </Button>
                                        {!step.done && (
                                          <Button
                                            variant="tertiary"
                                            size="medium"
                                            onClick={() => handleSkip(step.id)}
                                          >
                                            {t("common.skip")}
                                          </Button>
                                        )}
                                      </InlineStack>
                                    </BlockStack>
                                  </div>
                                </Collapsible>
                              </BlockStack>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </BlockStack>
                </Box>
              </Collapsible>
            </Card>
          )}

          {/* ── 4. METRICS ROW (Installed, Total Sections & Homepage Templates) ── */}
          <Card padding="500">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", width: "100%" }}>
              <div
                onClick={() => appNavigate("/app/installed")}
                style={{
                  borderRight: "1px solid #e1e3e5",
                  paddingRight: "24px",
                  cursor: "pointer",
                }}
              >
                <BlockStack gap="100">
                  <InlineStack align="space-between" blockAlign="center">
                    <Text as="p" variant="bodyMd" tone="subdued" fontWeight="medium">
                      {t("dashboard.metrics_installed")}
                    </Text>
                    <Text as="span" variant="bodySm" tone="subdued">
                      {t("dashboard.view_all")}
                    </Text>
                  </InlineStack>
                  <Text as="h2" variant="headingLg" fontWeight="bold">
                    {String(installedSectionsCount)}
                  </Text>
                </BlockStack>
              </div>

              <div
                onClick={() => appNavigate("/app/sections")}
                style={{
                  borderRight: "1px solid #e1e3e5",
                  paddingLeft: "24px",
                  paddingRight: "24px",
                  cursor: "pointer",
                }}
              >
                <BlockStack gap="100">
                  <InlineStack align="space-between" blockAlign="center">
                    <Text as="p" variant="bodyMd" tone="subdued" fontWeight="medium">
                      {t("dashboard.metrics_total_sections")}
                    </Text>
                    <Text as="span" variant="bodySm" tone="subdued">
                      {t("dashboard.explore_library")}
                    </Text>
                  </InlineStack>
                  <Text as="h2" variant="headingLg" fontWeight="bold">
                    {String(totalSectionsCount)}
                  </Text>
                </BlockStack>
              </div>

              <div
                onClick={() => appNavigate("/app/homepage-templates")}
                style={{
                  paddingLeft: "24px",
                  cursor: "pointer",
                }}
              >
                <BlockStack gap="100">
                  <InlineStack align="space-between" blockAlign="center">
                    <Text as="p" variant="bodyMd" tone="subdued" fontWeight="medium">
                      {t("dashboard.metrics_templates")}
                    </Text>
                    <Text as="span" variant="bodySm" tone="subdued">
                      {t("dashboard.explore_templates")}
                    </Text>
                  </InlineStack>
                  <Text as="h2" variant="headingLg" fontWeight="bold">
                    {String(totalTemplatesCount || 5)}
                  </Text>
                </BlockStack>
              </div>
            </div>
          </Card>

          {/* ── 5. QUICK GUIDES VIDEO BLOCK ── */}
          <Card padding="500">
            <BlockStack gap="400">
              <InlineStack align="space-between" blockAlign="center">
                <Text as="h2" variant="headingMd" fontWeight="bold">
                  {t("dashboard.quick_video_guides")}
                </Text>
                <Button variant="plain" onClick={() => window.open("https://youtube.com/@ai-section-hub?si=rGLBqDO4lu1PzYEo", "_blank")}>
                  {t("dashboard.view_all_tutorials")}
                </Button>
              </InlineStack>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                  gap: "16px",
                }}
              >
                {quickGuides.map((guide) => (
                  <div
                    key={guide.id}
                    style={{
                      border: "1px solid #e1e3e5",
                      borderRadius: "12px",
                      overflow: "hidden",
                      background: "#ffffff",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <div
                      onClick={() => setActiveVideo({ id: guide.id, title: guide.title })}
                      style={{
                        position: "relative",
                        height: "160px",
                        backgroundImage: `url(https://img.youtube.com/vi/${guide.id}/hqdefault.jpg)`,
                        backgroundPosition: "center",
                        backgroundSize: "cover",
                        cursor: "pointer",
                      }}
                    >
                      <div
                        style={{
                          position: "absolute",
                          left: "12px",
                          bottom: "12px",
                          background: "rgba(0, 0, 0, 0.75)",
                          color: "#ffffff",
                          fontSize: "12px",
                          fontWeight: "600",
                          padding: "3px 8px",
                          borderRadius: "6px",
                          display: "flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        <span>▷</span>
                        <span>{guide.duration}</span>
                      </div>
                    </div>

                    <div
                      style={{
                        padding: "12px 16px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        background: "#ffffff",
                        borderTop: "1px solid #f1f2f4",
                      }}
                    >
                      <Text as="span" variant="bodyMd" fontWeight="semibold">
                        {guide.title}
                      </Text>
                      <Button
                        variant="secondary"
                        size="slim"
                        onClick={guide.onAction}
                      >
                        {guide.actionLabel}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </BlockStack>
          </Card>

          {/* ── 6. NEED ANYTHING? DEDICATED SUPPORT & HELP CARD ── */}
          <Card padding="500">
            <BlockStack gap="400">
              <BlockStack gap="100">
                <InlineStack align="space-between" blockAlign="center" wrap>
                  <Text as="h2" variant="headingMd" fontWeight="bold">
                    {t("dashboard.support_title")}
                  </Text>
                  <Badge tone="info">{t("dashboard.direct_support_badge")}</Badge>
                </InlineStack>
                <Text as="p" variant="bodyMd" tone="subdued">
                  {t("dashboard.support_sub")}
                </Text>
              </BlockStack>

              <Divider />

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "16px",
                }}
              >
                {/* 1. Request Custom Section */}
                <div
                  onClick={() => setSupportModal({ open: true, type: "custom_section" })}
                  style={{
                    border: "1px solid #e1e3e5",
                    borderRadius: "10px",
                    padding: "16px",
                    background: "#FAFBFB",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  <BlockStack gap="200">
                    <Text as="h3" variant="headingSm" fontWeight="bold">
                      {t("dashboard.request_section_title")}
                    </Text>
                    <Text as="p" variant="bodySm" tone="subdued">
                      {t("dashboard.request_section_desc")}
                    </Text>
                    <Button variant="plain" size="slim">
                      {t("dashboard.submit_request")}
                    </Button>
                  </BlockStack>
                </div>

                {/* 2. Report a Bug */}
                <div
                  onClick={() => setSupportModal({ open: true, type: "report_bug" })}
                  style={{
                    border: "1px solid #e1e3e5",
                    borderRadius: "10px",
                    padding: "16px",
                    background: "#FAFBFB",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  <BlockStack gap="200">
                    <Text as="h3" variant="headingSm" fontWeight="bold">
                      {t("dashboard.report_bug_title")}
                    </Text>
                    <Text as="p" variant="bodySm" tone="subdued">
                      {t("dashboard.report_bug_desc")}
                    </Text>
                    <Button variant="plain" size="slim">
                      {t("dashboard.report_bug_btn")}
                    </Button>
                  </BlockStack>
                </div>

                {/* 3. Direct Founder Support */}
                <div
                  onClick={() => setSupportModal({ open: true, type: "contact_support" })}
                  style={{
                    border: "1px solid #e1e3e5",
                    borderRadius: "10px",
                    padding: "16px",
                    background: "#FAFBFB",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  <BlockStack gap="200">
                    <Text as="h3" variant="headingSm" fontWeight="bold">
                      {t("dashboard.contact_founder_title")}
                    </Text>
                    <Text as="p" variant="bodySm" tone="subdued">
                      {t("dashboard.contact_founder_desc")}
                    </Text>
                    <Button variant="plain" size="slim">
                      {t("dashboard.send_message_btn")}
                    </Button>
                  </BlockStack>
                </div>

                {/* 4. Help & Docs */}
                <div
                  onClick={() => appNavigate("/app/help")}
                  style={{
                    border: "1px solid #e1e3e5",
                    borderRadius: "10px",
                    padding: "16px",
                    background: "#FAFBFB",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  <BlockStack gap="200">
                    <Text as="h3" variant="headingSm" fontWeight="bold">
                      {t("dashboard.help_docs_title")}
                    </Text>
                    <Text as="p" variant="bodySm" tone="subdued">
                      {t("dashboard.help_docs_desc")}
                    </Text>
                    <Button variant="plain" size="slim">
                      {t("dashboard.view_docs_btn")}
                    </Button>
                  </BlockStack>
                </div>
              </div>
            </BlockStack>
          </Card>

          {/* ── 7. FEATURE ACTION CARDS GRID (4 Cards) ── */}
          <Grid>
            <Grid.Cell columnSpan={{ xs: 6, sm: 6, md: 3, lg: 3, xl: 3 }}>
              <Card padding="400">
                <BlockStack gap="300">
                  <BlockStack gap="100">
                    <Text as="h2" variant="headingSm" fontWeight="bold">
                      {t("dashboard.explore_library_card")}
                    </Text>
                    <Text as="p" variant="bodySm" tone="subdued">
                      {t("dashboard.explore_library_desc", { count: totalSectionsCount })}
                    </Text>
                  </BlockStack>
                  <div>
                    <Button variant="primary" onClick={() => appNavigate("/app/sections")}>
                      {t("dashboard.explore_library_btn")}
                    </Button>
                  </div>
                </BlockStack>
              </Card>
            </Grid.Cell>

            <Grid.Cell columnSpan={{ xs: 6, sm: 6, md: 3, lg: 3, xl: 3 }}>
              <Card padding="400">
                <BlockStack gap="300">
                  <BlockStack gap="100">
                    <Text as="h2" variant="headingSm" fontWeight="bold">
                      {t("dashboard.templates_card")}
                    </Text>
                    <Text as="p" variant="bodySm" tone="subdued">
                      {t("dashboard.templates_card_desc", { count: totalTemplatesCount })}
                    </Text>
                  </BlockStack>
                  <div>
                    <Button variant="primary" onClick={() => appNavigate("/app/homepage-templates")}>
                      {t("dashboard.view_templates_btn")}
                    </Button>
                  </div>
                </BlockStack>
              </Card>
            </Grid.Cell>

            <Grid.Cell columnSpan={{ xs: 6, sm: 6, md: 3, lg: 3, xl: 3 }}>
              <Card padding="400">
                <BlockStack gap="300">
                  <BlockStack gap="100">
                    <Text as="h2" variant="headingSm" fontWeight="bold">
                      {t("dashboard.ai_studio_card")}
                    </Text>
                    <Text as="p" variant="bodySm" tone="subdued">
                      {t("dashboard.ai_studio_card_desc")}
                    </Text>
                  </BlockStack>
                  <div>
                    <Button variant="primary" onClick={() => appNavigate("/app/ai-studio")}>
                      {t("dashboard.open_ai_studio_btn")}
                    </Button>
                  </div>
                </BlockStack>
              </Card>
            </Grid.Cell>

            <Grid.Cell columnSpan={{ xs: 6, sm: 6, md: 3, lg: 3, xl: 3 }}>
              <Card padding="400">
                <BlockStack gap="300">
                  <BlockStack gap="100">
                    <Text as="h2" variant="headingSm" fontWeight="bold">
                      {t("dashboard.grow_card")}
                    </Text>
                    <Text as="p" variant="bodySm" tone="subdued">
                      {t("dashboard.grow_card_desc")}
                    </Text>
                  </BlockStack>
                  <div>
                    <Button variant="primary" onClick={() => appNavigate("/app/grow")}>
                      {t("dashboard.view_growth_tools_btn")}
                    </Button>
                  </div>
                </BlockStack>
              </Card>
            </Grid.Cell>
          </Grid>


          {/* ── 9. FOOTER ── */}
          <Box paddingBlockStart="200" paddingBlockEnd="400">
            <InlineStack align="center" gap="300" wrap>
              <Text as="span" variant="bodySm" tone="subdued">
                {t("dashboard.footer_version")}
              </Text>
              <span style={{ color: "#d2d5d8" }}>•</span>
              <button
                onClick={() => appNavigate("/app/sections")}
                style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", fontWeight: "600", fontSize: "13px" }}
              >
                {t("dashboard.footer_library")}
              </button>
              <span style={{ color: "#d2d5d8" }}>•</span>
              <button
                onClick={() => appNavigate("/app/homepage-templates")}
                style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", fontWeight: "600", fontSize: "13px" }}
              >
                {t("dashboard.footer_templates")}
              </button>
              <span style={{ color: "#d2d5d8" }}>•</span>
              <button
                onClick={() => appNavigate("/app/help")}
                style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", fontWeight: "600", fontSize: "13px" }}
              >
                {t("dashboard.footer_help")}
              </button>
              <span style={{ color: "#d2d5d8" }}>•</span>
              <button
                onClick={() => window.open("https://youtube.com/@ai-section-hub?si=rGLBqDO4lu1PzYEo", "_blank")}
                style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", fontWeight: "600", fontSize: "13px" }}
              >
                {t("dashboard.footer_videos")}
              </button>
              <span style={{ color: "#d2d5d8" }}>•</span>
              <button
                onClick={() => setSupportModal({ open: true, type: "contact_support" })}
                style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", fontWeight: "600", fontSize: "13px" }}
              >
                {t("dashboard.footer_contact")}
              </button>
            </InlineStack>
          </Box>

        </BlockStack>
      </div>

      {/* ── EMBEDDED YOUTUBE VIDEO MODAL ── */}
      {activeVideo && (
        <Modal
          open={Boolean(activeVideo)}
          onClose={() => setActiveVideo(null)}
          title={activeVideo.title}
          primaryAction={{
            content: t("dashboard.modal_watch_yt"),
            onAction: () =>
              window.open(`https://youtu.be/${activeVideo.id}`, "_blank"),
          }}
          secondaryActions={[
            {
              content: t("common.close"),
              onAction: () => setActiveVideo(null),
            },
          ]}
        >
          <Modal.Section>
            <div
              style={{
                position: "relative",
                paddingBottom: "56.25%",
                height: 0,
                overflow: "hidden",
                borderRadius: "10px",
              }}
            >
              <iframe
                src={`https://www.youtube.com/embed/${activeVideo.id}?autoplay=1`}
                title={activeVideo.title}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: "100%",
                  border: 0,
                }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </Modal.Section>
        </Modal>
      )}

      {/* ── SUPPORT & CUSTOM REQUEST MODAL ── */}
      {supportModal.open && (
        <Modal
          open={supportModal.open}
          onClose={() => {
            setSupportModal({ open: false, type: null });
            setSupportFormSent(false);
            setSupportFormMessage("");
          }}
          title={
            supportModal.type === "custom_section"
              ? t("dashboard.modal_custom_section")
              : supportModal.type === "report_bug"
              ? t("dashboard.modal_report_bug")
              : t("dashboard.modal_contact_founder")
          }
          primaryAction={
            supportFormSent
              ? undefined
              : {
                  content: t("dashboard.modal_send_btn"),
                  onAction: handleSendSupportMessage,
                  disabled: !supportFormMessage.trim(),
                }
          }
          secondaryActions={[
            {
              content: t("common.close"),
              onAction: () => {
                setSupportModal({ open: false, type: null });
                setSupportFormSent(false);
                setSupportFormMessage("");
              },
            },
          ]}
        >
          <Modal.Section>
            {supportFormSent ? (
              <Box padding="400">
                <BlockStack gap="300" inlineAlign="center">
                  <Text as="h3" variant="headingMd" fontWeight="bold" alignment="center">
                    {t("dashboard.modal_msg_received_title")}
                  </Text>
                  <Text as="p" variant="bodyMd" tone="subdued" alignment="center">
                    {t("dashboard.modal_msg_received_desc", { shop })}
                  </Text>
                </BlockStack>
              </Box>
            ) : (
              <BlockStack gap="400">
                <Text as="p" variant="bodyMd" tone="subdued">
                  {supportModal.type === "custom_section"
                    ? t("dashboard.modal_custom_sub")
                    : supportModal.type === "report_bug"
                    ? t("dashboard.modal_bug_sub")
                    : t("dashboard.modal_contact_sub")}
                </Text>

                <TextField
                  label={t("dashboard.modal_label_msg")}
                  value={supportFormMessage}
                  onChange={(val) => setSupportFormMessage(val)}
                  multiline={4}
                  placeholder={
                    supportModal.type === "custom_section"
                      ? t("dashboard.modal_ph_custom")
                      : supportModal.type === "report_bug"
                      ? t("dashboard.modal_ph_bug")
                      : t("dashboard.modal_ph_contact")
                  }
                  autoComplete="off"
                />

                <BlockStack gap="100">
                  <Text as="span" variant="bodySm" tone="subdued">
                    {t("dashboard.modal_support_email")} <a href="mailto:mitulzalavadiya10@gmail.com" style={{ color: "#2563eb", fontWeight: "600" }}>mitulzalavadiya10@gmail.com</a>
                  </Text>
                  <Text as="span" variant="bodySm" tone="subdued">
                    {t("dashboard.modal_lead_email")} <a href="mailto:mitulzalavadiya10@gmail.com" style={{ color: "#2563eb", fontWeight: "600" }}>mitulzalavadiya10@gmail.com</a>
                  </Text>
                </BlockStack>
              </BlockStack>
            )}
          </Modal.Section>
        </Modal>
      )}

    </Page>
  );
}
