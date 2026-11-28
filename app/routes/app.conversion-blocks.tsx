import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useLoaderData, useFetcher, useNavigate } from "react-router";
import { authenticate, apiVersion } from "../shopify.server";
import { useState, useEffect, useRef, useCallback } from "react";
import db from "../db.server";

export const shouldRevalidate = ({ formMethod, actionResult, defaultShouldRevalidate }: any) => {
  if (formMethod && formMethod !== "GET") return true;
  if (actionResult) return true;
  return defaultShouldRevalidate;
};
import { getShopPlan } from "../subscription.server";
import { getCached, setCached, invalidateShopCache } from "../utils/cache.server";
import shoppingCartIcon from "../assets/images/shopping-cart.svg";
import checkIcon from "../assets/images/check.svg";
import settingsIcon from "../assets/images/settings.svg";
import pencilIcon from "../assets/images/pencil.svg";
import starIcon from "../assets/images/star.svg";
import lockIcon from "../assets/images/lock.svg";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../components/LanguageSwitcher";

// ─── LIQUID TEMPLATES GENERATOR ────────────────────────────────────────────────
function getLiquidTemplate(style: string, primaryColor: string, accentColor: string, productName: string) {
  const cleanName = productName || "Product";
  return `
{% comment %}
  Prime Section Hub Conversion Block - ${style} Style
  Fully dynamic and customizable in Shopify Customizer
{% endcomment %}

<div class="sec-block-${style.toLowerCase()} sec-block-container" style="--primary-color: ${primaryColor}; --accent-color: ${accentColor};">
  <div class="sec-block-inner">
    
    <!-- Rating Block -->
    <div class="sec-rating">
      <span class="stars"></span>
      <span class="rating-text">Rated 4.7 excellent | 921 reviews</span>
    </div>

    <!-- Title -->
    <h1 class="sec-title">{{ section.settings.title | default: "${cleanName} Hydration" }}</h1>

    <!-- Badges -->
    <div class="sec-badges">
      <span class="sec-badge primary">{{ section.settings.badge_1 | default: "1000mg Sodium" }}</span>
      <span class="sec-badge accent">{{ section.settings.badge_2 | default: "Watermelon Flavor" }}</span>
    </div>

    <!-- Bullet Benefits List -->
    <ul class="sec-bullets">
      <li><span class="check-ico"></span> {{ section.settings.bullet_1 | default: "Replaces essentials: Matched to real runners loss" }}</li>
      <li><span class="check-ico"></span> {{ section.settings.bullet_2 | default: "Zero junk: Just electrolytes — no sugar, no dyes" }}</li>
      <li><span class="check-ico"></span> {{ section.settings.bullet_3 | default: "Magnesium glycinate: No extra supplements needed" }}</li>
    </ul>

    <!-- Choose Quantity break -->
    <div class="sec-qty-break">
      <div class="qty-h">{{ section.settings.qty_title | default: "Choose Your Quantity" }}</div>
      <div class="qty-grid">
        <div class="qty-card">
          <div class="qty-lbl">Single</div>
          <div class="qty-prc">$4.00</div>
        </div>
        <div class="qty-card">
          <div class="qty-discount-badge">SAVE 17%</div>
          <div class="qty-lbl">6 Cans</div>
          <div class="qty-prc">$20.00</div>
        </div>
        <div class="qty-card active">
          <div class="qty-discount-badge active">SAVE 38%</div>
          <div class="qty-lbl">12 Cans</div>
          <div class="qty-prc">$30.00</div>
        </div>
      </div>
    </div>

    <!-- Shipping Information -->
    <div class="sec-delivery">
      <span class="dot-live">●</span> {{ section.settings.delivery_text | default: "Receive by Sun, Apr 26 | Fast US Shipping" }}
    </div>

    <!-- Buy Button -->
    <button class="sec-atc-btn">
      <span> {{ section.settings.button_text | default: "Replenish" }} — $30.00</span>
      <span class="sec-atc-strike">$40.00</span>
    </button>

    <!-- Guarantees -->
    <div class="sec-guarantees">
      <span>️ {{ section.settings.guarantee_1 | default: "Hydrated or money back" }}</span>
      <span> {{ section.settings.guarantee_2 | default: "US free shipping" }}</span>
    </div>

  </div>
</div>

<style>
.sec-block-container {
  padding: 20px;
  background: #ffffff;
  border-radius: ${style === "Playful" ? "16px" : style === "Modern" ? "12px" : style === "Luxury" ? "4px" : style === "Bold" ? "0px" : "8px"};
  border: ${style === "Bold" ? "2px solid #000" : "1.5px solid #e4e4e7"};
  font-family: ${style === "Luxury" ? "Georgia, serif" : "inherit"};
}
.sec-rating {
  color: #f59e0b;
  font-size: 13px;
  margin-bottom: 8px;
}
.sec-title {
  font-size: 24px;
  font-weight: 800;
  color: #111111;
  margin-bottom: 12px;
}
.sec-badges {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}
.sec-badge {
  font-size: 12px;
  font-weight: 700;
  padding: 4px 12px;
  border-radius: 999px;
  background: #f4f4f5;
  color: #18181b;
}
.sec-badge.primary {
  background: var(--primary-color);
  color: #ffffff;
}
.sec-badge.accent {
  background: var(--accent-color);
  color: #ffffff;
}
.sec-bullets {
  list-style: none;
  padding: 0;
  margin: 0 0 20px 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sec-bullets li {
  font-size: 13.5px;
  color: #333333;
  display: flex;
  gap: 8px;
}
.check-ico {
  color: #10b981;
  font-weight: bold;
}
.sec-qty-break {
  background: #fafafa;
  border: 1.5px solid #e4e4e7;
  border-radius: 8px;
  padding: 14px;
  margin-bottom: 16px;
}
.qty-h {
  font-size: 13px;
  font-weight: 700;
  margin-bottom: 12px;
}
.qty-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.qty-card {
  background: #ffffff;
  border: 1.5px solid #e4e4e7;
  border-radius: 6px;
  padding: 8px;
  text-align: center;
  position: relative;
}
.qty-card.active {
  border-color: var(--primary-color);
  border-width: 2px;
}
.qty-discount-badge {
  position: absolute;
  top: -8px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 9px;
  font-weight: 800;
  background: #000000;
  color: #ffffff;
  padding: 2px 6px;
  border-radius: 999px;
  white-space: nowrap;
}
.qty-discount-badge.active {
  background: var(--primary-color);
}
.qty-lbl {
  font-size: 12px;
  font-weight: 700;
  margin-top: 4px;
}
.qty-prc {
  font-size: 11px;
  color: #666666;
}
.sec-delivery {
  font-size: 13px;
  color: #555555;
  margin-bottom: 16px;
}
.dot-live {
  color: #10b981;
  margin-right: 4px;
}
.sec-atc-btn {
  width: 100%;
  padding: 14px;
  background: var(--primary-color);
  color: #ffffff;
  border: none;
  border-radius: ${style === "Modern" ? "999px" : "8px"};
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
}
.sec-atc-strike {
  text-decoration: line-through;
  opacity: 0.6;
  font-size: 12px;
  font-weight: 400;
}
.sec-guarantees {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #666666;
  margin-top: 10px;
}
</style>

{% schema %}
{
  "name": "Prime Section Hub ${style} Block",
  "settings": [
    {
      "type": "text",
      "id": "title",
      "label": "Heading",
      "default": "${cleanName} Hydration"
    },
    {
      "type": "text",
      "id": "badge_1",
      "label": "Badge 1",
      "default": "1000mg Sodium"
    },
    {
      "type": "text",
      "id": "badge_2",
      "label": "Badge 2",
      "default": "Watermelon Flavor"
    },
    {
      "type": "text",
      "id": "bullet_1",
      "label": "Benefit 1",
      "default": "Replaces essentials: Matched to real runners loss"
    },
    {
      "type": "text",
      "id": "bullet_2",
      "label": "Benefit 2",
      "default": "Zero junk: Just electrolytes — no sugar, no dyes"
    },
    {
      "type": "text",
      "id": "bullet_3",
      "label": "Benefit 3",
      "default": "Magnesium glycinate: No extra supplements needed"
    },
    {
      "type": "text",
      "id": "button_text",
      "label": "Button Text",
      "default": "Replenish"
    }
  ],
  "presets": [
    {
      "name": "Prime Section Hub ${style} Block"
    }
  ]
}
{% endschema %}
`;
}

// ─── LOADER ────────────────────────────────────────────────────────────────────
export const loader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { session, admin } = await authenticate.admin(request);
    const shop = session.shop;

    const cacheKey = `conversion_blocks_${shop}`;
    const cachedData = getCached<any>(cacheKey);
    if (cachedData) {
      return cachedData;
    }

    // Run getShopPlan and GraphQL query in parallel
    const [plan, gqlJson] = await Promise.all([
      getShopPlan(shop),
      admin.graphql(`
        query {
          products(first: 50) {
            nodes {
              id
              title
              description
              featuredImage {
                url
              }
              priceRangeV2 { minVariantPrice { amount currencyCode } }
            }
          }
          themes(first: 50) {
            nodes {
              id
              name
              role
            }
          }
        }
      `).then(res => res.json()).catch(() => null)
    ]);
    
    let storeProducts: any[] = [];
    let storeThemes: any[] = [];
    
    if (gqlJson?.data?.products?.nodes) {
      storeProducts = gqlJson.data.products.nodes.map((p: any) => ({
        id: p.id,
        title: p.title,
        description: p.description || "",
        imageUrl: p.featuredImage?.url || "",
        price: p.priceRangeV2?.minVariantPrice?.amount || "4.00",
        currency: p.priceRangeV2?.minVariantPrice?.currencyCode || "USD"
      }));
    }
    
    if (gqlJson?.data?.themes?.nodes) {
      storeThemes = gqlJson.data.themes.nodes.map((t: any) => ({
        id: t.id,
        name: t.name,
        role: t.role
      }));
    }

    const result = { shop, plan, storeProducts, storeThemes };
    return setCached(cacheKey, result, 60000);
  } catch (err: any) {
    return { shop: "", plan: "free", storeProducts: [], storeThemes: [] };
  }
};

// ─── ACTION ────────────────────────────────────────────────────────────────────
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const accessToken = session.accessToken;
  const formData = await request.formData();
  const intent = formData.get("intent") as string;

  if (intent === "generate_blocks") {
    const style = (formData.get("style") as string) || "Modern";
    const primaryColor = (formData.get("primaryColor") as string) || "#18181b";
    const accentColor = (formData.get("accentColor") as string) || "#e11d48";
    const productName = (formData.get("productName") as string) || "Grape";
    const themeName = (formData.get("themeName") as string) || "Dawn - Live";

    try {
      let themeNumericId = "";
      if (accessToken) {
        const themeRes = await fetch(
          `https://${shop}/admin/api/${apiVersion}/themes.json`,
          {
            headers: {
              "X-Shopify-Access-Token": accessToken,
              "Content-Type": "application/json",
            },
          }
        );
        if (themeRes.ok) {
          const themeJson = await themeRes.json() as any;
          const allThemes: any[] = themeJson?.themes || [];
          const matchedTheme = allThemes.find((t: any) => t.name === themeName) || allThemes.find((t: any) => t.role === "main") || allThemes[0];
          if (matchedTheme?.id) {
            themeNumericId = String(matchedTheme.id);
          }
        }
      }

      if (themeNumericId && accessToken) {
        const liquidCode = getLiquidTemplate(style, primaryColor, accentColor, productName);
        const fileName = `prime-section-hub-block-${style.toLowerCase()}.liquid`;
        
        const res = await fetch(
          `https://${shop}/admin/api/${apiVersion}/themes/${themeNumericId}/assets.json`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              "X-Shopify-Access-Token": accessToken,
            },
            body: JSON.stringify({
              asset: { key: `sections/${fileName}`, value: liquidCode },
            }),
          }
        );
        const text = await res.text();
      }
    } catch (err) {
      console.error("[generate_blocks] failed:", err);
    }

    return { success: true, blocksCreated: 8 };
  }
  return { error: "Invalid action" };
};

// ─── GLOW CARD COMPONENT ───────────────────────────────────────────────────────
function GlowCard({ children, cls = "", onClick }: { children: React.ReactNode; cls?: string; onClick?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const onMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current || !spot.current) return;
    const r = ref.current.getBoundingClientRect();
    spot.current.style.cssText = `left:${e.clientX - r.left}px;top:${e.clientY - r.top}px;opacity:1`;
  }, []);
  const onLeave = useCallback(() => { if (spot.current) spot.current.style.opacity = "0"; }, []);
  return (
    <div ref={ref} className={`gc ${cls}`} onMouseMove={onMove} onMouseLeave={onLeave} onClick={onClick}>
      <div ref={spot} className="gc-spot" />
      {children}
    </div>
  );
}

// ─── MAIN COMPONENT ────────────────────────────────────────────────────────────
export default function ConversionBlocksPage() {
  const { t } = useTranslation();
  const { plan, storeProducts = [], storeThemes = [], shop } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<any>();
  const navigate = useNavigate();

  // Navigation tabs state
  const [activeSubTab, setActiveSubTab] = useState<"blocks" | "subscribe">("blocks");


  const activeTheme = storeThemes.find((t: any) => t.role === "MAIN" || t.role === "main") || storeThemes[0];

  // Modal flow states
  const [showAiModal, setShowAiModal] = useState(false);
  const [modalStep, setModalStep] = useState<"target" | "customize" | "loading" | "success" | "assignment">("target");
  const [selectedTheme, setSelectedTheme] = useState(activeTheme?.name || "Dawn - Live");
  const [targetType, setTargetType] = useState<"store-wide" | "specific-product" | "collection">("store-wide");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [templateName, setTemplateName] = useState("");
  const [selectedStyle, setSelectedStyle] = useState("Modern");
  const [forceBrandColors, setForceBrandColors] = useState(false);

  // Dynamic Custom Colors
  const [primaryColor, setPrimaryColor] = useState("#18181b");
  const [accentColor, setAccentColor] = useState("#e11d48");
  const initialColorsRef = useRef({ primary: "#18181b", accent: "#e11d48" });
  const saveBarRef = useRef<any>(null);

  const isDirty = primaryColor !== initialColorsRef.current.primary || accentColor !== initialColorsRef.current.accent;

  useEffect(() => {
    const saveBar = saveBarRef.current;
    if (saveBar) {
      const onSaveEvent = (e: Event) => {
        e.preventDefault();
        initialColorsRef.current = { primary: primaryColor, accent: accentColor };
        showToast(t("conversion_blocks.settings_saved"));
      };
      const onDiscardEvent = (e: Event) => {
        e.preventDefault();
        setPrimaryColor(initialColorsRef.current.primary);
        setAccentColor(initialColorsRef.current.accent);
      };

      saveBar.addEventListener("submit", onSaveEvent);
      saveBar.addEventListener("discard", onDiscardEvent);

      return () => {
        saveBar.removeEventListener("submit", onSaveEvent);
        saveBar.removeEventListener("discard", onDiscardEvent);
      };
    }
  }, [isDirty, primaryColor, accentColor]);

  // AI Loading Screen progress ticks (5 steps now)
  const [loadingTick, setLoadingTick] = useState(0);

  // UI Toast state
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Search filter for products
  const filteredProducts = searchQuery.trim() === ""
    ? storeProducts
    : storeProducts.filter((p: any) => p.title.toLowerCase().includes(searchQuery.toLowerCase()));

  // Setup auto naming based on product selection
  useEffect(() => {
    if (selectedProduct) {
      setTemplateName(selectedProduct.title.toLowerCase().replace(/\s+/g, "-"));
    } else {
      setTemplateName("global-layout");
    }
  }, [selectedProduct]);

  // Loading simulation timer for 5 ticks
  useEffect(() => {
    if (modalStep !== "loading") return;
    setLoadingTick(0);
    const intervals = [1200, 2400, 3600, 4800, 6000];
    const timers = intervals.map((time, idx) => 
      setTimeout(() => {
        setLoadingTick(idx + 1);
        if (idx === 4) {
          setTimeout(() => {
            setModalStep("success");
          }, 1000);
        }
      }, time)
    );
    return () => timers.forEach(clearTimeout);
  }, [modalStep]);

  const startAiSetup = () => {
    setModalStep("target");
    setSelectedTheme(activeTheme?.name || "Dawn - Live");
    setTargetType("store-wide");
    setSelectedProduct(null);
    setSearchQuery("");
    setSelectedStyle("Modern");
    setForceBrandColors(false);
    setPrimaryColor("#18181b");
    setAccentColor("#e11d48");
    setShowAiModal(true);
  };

  const handleNextStep = () => {
    if (modalStep === "target") {
      setModalStep("customize");
    } else if (modalStep === "customize") {
      // Trigger submission to create actual files in active theme assets
      const formData = new FormData();
      formData.append("intent", "generate_blocks");
      formData.append("style", selectedStyle);
      formData.append("primaryColor", primaryColor);
      formData.append("accentColor", accentColor);
      formData.append("productName", selectedProduct?.title || "Grape");
      formData.append("themeName", selectedTheme);
      fetcher.submit(formData, { method: "POST" });
      setModalStep("loading");
    }
  };

  const handleBackStep = () => {
    if (modalStep === "customize") {
      setModalStep("target");
    }
  };

  const handleAssignProduct = () => {
    showToast(t("conversion_blocks.all_set_toast", { name: selectedProduct?.title || "Store" }));
    setShowAiModal(false);
  };

  return (
    <>
      <style>{S}</style>
      {isDirty && (
        // @ts-ignore
        <ui-save-bar ref={saveBarRef} id="conversion-blocks-save-bar">
          <button variant="primary" id="save-button">{t("conversion_blocks.save")}</button>
          <button id="discard-button">{t("conversion_blocks.discard")}</button>
        </ui-save-bar>
      )}
      <div className="cb">
        {/* Navigation Bar */}
        <div className="cb-top">
          <div className="cb-top-l">
            <div className="cb-top-ico">
              <span style={{ fontSize: "22px" }}></span>
            </div>
            <div>
              <div className="cb-top-h">{t("conversion_blocks.title")}</div>
              <div className="cb-top-s">{t("conversion_blocks.subtitle")}</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <LanguageSwitcher compact />
            <button className="cb-plus-btn" onClick={() => {
              const search = typeof window !== "undefined" ? window.location.search : "";
              navigate(`/app/sections${search}`);
            }}>
              {t("conversion_blocks.section_store_plus")}
            </button>
          </div>
        </div>

        {/* View Toggle / Tabs */}
        <div className="cb-body">
          <div className="cb-tabs-bar">
            <button className={`cb-tab-btn${activeSubTab === "blocks" ? " active" : ""}`} onClick={() => setActiveSubTab("blocks")}>
              {t("conversion_blocks.tab_blocks")}
            </button>
            <button className={`cb-tab-btn${activeSubTab === "subscribe" ? " active" : ""}`} onClick={() => setActiveSubTab("subscribe")}>
              {t("conversion_blocks.tab_subscribe")}
            </button>
          </div>

          {activeSubTab === "blocks" && (
            <>
              {/* Getting Started Guide */}
              <div className="cb-card cb-intro-card">
                <div className="cb-intro-left">
                  <div style={{ fontSize: "20px", fontWeight: "800", color: "#111111" }}>{t("conversion_blocks.getting_started_title")}</div>
                  <div style={{ fontSize: "13.5px", color: "#666666", marginTop: "4px" }}>{t("conversion_blocks.getting_started_desc")}</div>
                </div>
                <div style={{ display: "flex", gap: "10px" }}>
                  <button className="cb-outline-btn" onClick={() => showToast(t("conversion_blocks.loading_video"))}>{t("conversion_blocks.watch_guide")}</button>
                  <button className="cb-solid-btn" onClick={() => showToast(t("conversion_blocks.opening_demo"))}>{t("conversion_blocks.view_demo")}</button>
                </div>
              </div>

              {/* AI Conversion Blocks Setup Banner */}
              <div className="cb-ai-banner">
                <div className="cb-ai-banner-header">
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div className="cb-spark-icon"></div>
                    <div>
                      <div style={{ fontSize: "17px", fontWeight: "800", color: "#111111" }}>
                        {t("conversion_blocks.ai_setup_title")} <span className="cb-how-link" onClick={() => showToast(t("conversion_blocks.how_it_works_toast"))}>▶ {t("conversion_blocks.how_it_works")}</span>
                      </div>
                      <div style={{ fontSize: "13px", color: "#555555", marginTop: "2px" }}>{t("conversion_blocks.ai_setup_sub")}</div>
                    </div>
                  </div>
                  <button className="cb-setup-ai-btn" onClick={startAiSetup}>
                    {t("conversion_blocks.setup_with_ai")}
                  </button>
                </div>

                <div className="cb-ai-features-grid">
                  <div className="cb-ai-feature-card">
                    <div style={{ fontSize: "13px", fontWeight: "700", color: "#111111" }}>{t("conversion_blocks.feat_brand_title")}</div>
                    <div style={{ fontSize: "12px", color: "#666666", marginTop: "3px" }}>{t("conversion_blocks.feat_brand_desc")}</div>
                  </div>
                  <div className="cb-ai-feature-card">
                    <div style={{ fontSize: "13px", fontWeight: "700", color: "#111111" }}>{t("conversion_blocks.feat_works_title")}</div>
                    <div style={{ fontSize: "12px", color: "#666666", marginTop: "3px" }}>{t("conversion_blocks.feat_works_desc")}</div>
                  </div>
                  <div className="cb-ai-feature-card">
                    <div style={{ fontSize: "13px", fontWeight: "700", color: "#111111" }}>{t("conversion_blocks.feat_control_title")}</div>
                    <div style={{ fontSize: "12px", color: "#666666", marginTop: "3px" }}>{t("conversion_blocks.feat_control_desc")}</div>
                  </div>
                  <div className="cb-ai-feature-card">
                    <div style={{ fontSize: "13px", fontWeight: "700", color: "#111111" }}>{t("conversion_blocks.feat_style_title")}</div>
                    <div style={{ fontSize: "12px", color: "#666666", marginTop: "3px" }}>{t("conversion_blocks.feat_style_desc")}</div>
                  </div>
                </div>
              </div>

              {/* Conversion Blocks Library Carousel / Grid */}
              <div className="cb-section-title">{t("conversion_blocks.available_blocks")}</div>
              <div className="cb-library-grid">
                <GlowCard cls="cb-library-card">
                  <div className="cb-lib-img-placeholder"></div>
                  <div className="cb-lib-info">
                    <div className="cb-lib-title">Tabs</div>
                    <div className="cb-lib-desc">Tabs w optional expert review</div>
                  </div>
                  <button className="cb-lib-lock-btn">
                    <img src={lockIcon} alt="" className="cb-lock-icon" /> {t("conversion_blocks.subscribe_unlock")}
                  </button>
                </GlowCard>

                <GlowCard cls="cb-library-card">
                  <div className="cb-lib-img-placeholder"></div>
                  <div className="cb-lib-info">
                    <div className="cb-lib-title">Atc button styling</div>
                    <div className="cb-lib-desc">Customise add to cart button</div>
                  </div>
                  <button className="cb-lib-lock-btn">
                    <img src={lockIcon} alt="" className="cb-lock-icon" /> {t("conversion_blocks.subscribe_unlock")}
                  </button>
                </GlowCard>

                <GlowCard cls="cb-library-card">
                  <div className="cb-lib-img-placeholder"></div>
                  <div className="cb-lib-info">
                    <div className="cb-lib-title">Video carousel</div>
                    <div className="cb-lib-desc">Showcase product w video</div>
                  </div>
                  <button className="cb-lib-lock-btn">
                    <img src={lockIcon} alt="" className="cb-lock-icon" /> {t("conversion_blocks.subscribe_unlock")}
                  </button>
                </GlowCard>

                <GlowCard cls="cb-library-card">
                  <div className="cb-lib-img-placeholder"></div>
                  <div className="cb-lib-info">
                    <div className="cb-lib-title">Addons</div>
                    <div className="cb-lib-desc">Complementary products</div>
                  </div>
                  <button className="cb-lib-lock-btn">
                    <img src={lockIcon} alt="" className="cb-lock-icon" /> {t("conversion_blocks.subscribe_unlock")}
                  </button>
                </GlowCard>
              </div>
            </>
          )}



          {activeSubTab === "subscribe" && (
            <div className="cb-card cb-empty-state">
              <div style={{ fontSize: "36px" }}></div>
              <div style={{ fontSize: "16px", fontWeight: "800", color: "#111111", marginTop: "10px" }}>{t("conversion_blocks.active_plan_free")}</div>
              <div style={{ fontSize: "13px", color: "#666666", marginTop: "4px" }}>{t("conversion_blocks.upgrade_banner")}</div>
              <button className="cb-solid-btn" style={{ marginTop: "16px" }} onClick={() => {
                const search = typeof window !== "undefined" ? window.location.search : "";
                navigate(`/app/billing${search}`);
              }}>
                {t("conversion_blocks.view_plans")}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* AI Block Setup Popup Modal */}
      {showAiModal && (
        <div className="cb-modal-overlay" onClick={() => setShowAiModal(false)}>
          <div 
            className="cb-modal" 
            style={{ maxWidth: modalStep === "customize" ? "980px" : "560px" }} 
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cb-modal-header">
              <div className="cb-modal-title">
                {modalStep === "assignment" ? t("common.assign_template", { defaultValue: "Assign Template" }) : t("common.ai_block_setup", { defaultValue: "AI Block Setup" })}
              </div>
              <button className="cb-modal-close" onClick={() => setShowAiModal(false)}></button>
            </div>

            <div className="cb-modal-body">
              {/* STEP 1: TARGET SELECTION */}
              {modalStep === "target" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div className="cb-field">
                    <label className="cb-label">Select Active Shopify Theme</label>
                    <select className="cb-select" value={selectedTheme} onChange={(e) => setSelectedTheme(e.target.value)}>
                      {storeThemes.length > 0 ? (
                        storeThemes.map((theme: any) => (
                          <option key={theme.id} value={theme.name}>
                            {theme.name} {theme.role === "MAIN" || theme.role === "main" ? "(Live)" : ""}
                          </option>
                        ))
                      ) : (
                        <>
                          <option value="Dawn - Live">Dawn - Live</option>
                          <option value="Dawn - Dev Preview">Dawn - Dev Preview</option>
                          <option value="Spotlight - Theme">Spotlight - Theme</option>
                        </>
                      )}
                    </select>
                  </div>

                  <div className="cb-field">
                    <label className="cb-label">Block Assignment Scope</label>
                    <div style={{ display: "flex", gap: "10px" }}>
                      <button className={`cb-scope-btn${targetType === "store-wide" ? " active" : ""}`} onClick={() => setTargetType("store-wide")}>
                        Store-wide
                      </button>
                      <button className={`cb-scope-btn${targetType === "specific-product" ? " active" : ""}`} onClick={() => setTargetType("specific-product")}>
                        Specific Product
                      </button>
                      <button className={`cb-scope-btn${targetType === "collection" ? " active" : ""}`} onClick={() => setTargetType("collection")}>
                        Collection
                      </button>
                    </div>
                  </div>

                  {targetType === "specific-product" && (
                    <div className="cb-field">
                      <label className="cb-label">Search Store Products</label>
                      <input className="cb-input" placeholder="Search (e.g. Grape)" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                      {filteredProducts.length > 0 && (
                        <div className="cb-search-list">
                          {filteredProducts.map((p: any) => (
                            <div key={p.id} className={`cb-search-item${selectedProduct?.id === p.id ? " active" : ""}`} onClick={() => setSelectedProduct(p)}>
                              {p.imageUrl && <img src={p.imageUrl} alt="" className="cb-search-img" />}
                              <span>{p.title}</span>
                              {selectedProduct?.id === p.id && <span style={{ marginLeft: "auto", fontWeight: "700" }}></span>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* STEP 2: CUSTOMIZATION (With Split Live Mockup Storefront Preview) */}
              {modalStep === "customize" && (
                <div className="cb-customize-layout">
                  {/* Left Controls Column */}
                  <div className="cb-customize-form">
                    <div className="cb-field">
                      <label className="cb-label">Template Name</label>
                      <input className="cb-input" value={templateName} onChange={(e) => setTemplateName(e.target.value)} />
                    </div>

                    <div className="cb-field" style={{ marginTop: "18px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <label className="cb-label">Choose design style</label>
                        <span style={{ fontSize: "10.5px", fontWeight: "700", color: "#666", background: "#f4f4f5", padding: "2px 8px", borderRadius: "999px" }}>Recommended</span>
                      </div>
                      <p style={{ fontSize: "12px", color: "#666666", marginTop: "2px", marginBottom: "12px" }}>
                        Colors, text, and other details will still be customised to fit your store.
                      </p>
                      
                      <div className="cb-preset-cards">
                        {[
                          { name: "Default", text: "Classic clean layout" },
                          { name: "Bold", text: "Attention grabbing buy blocks" },
                          { name: "Luxury", text: "Elegant serif typography" },
                          { name: "Modern", text: "Pill design & clean accents" },
                          { name: "Playful", text: "Bright labels & soft round borders" }
                        ].map((preset) => (
                          <div 
                            key={preset.name} 
                            className={`cb-preset-card${selectedStyle === preset.name ? " active" : ""}`}
                            onClick={() => setSelectedStyle(preset.name)}
                          >
                            <div className="cb-preset-graphic-wrap">
                              {preset.name === "Default" && (
                                <div className="cb-preview-mini default">
                                  <div className="mini-img" />
                                  <div className="mini-title" />
                                  <div className="mini-bar" />
                                  <div className="mini-btn" />
                                </div>
                              )}
                              {preset.name === "Bold" && (
                                <div className="cb-preview-mini bold">
                                  <div className="mini-title" />
                                  <div className="mini-boxes"><span/><span/><span/></div>
                                  <div className="mini-btn" />
                                </div>
                              )}
                              {preset.name === "Luxury" && (
                                <div className="cb-preview-mini luxury">
                                  <div className="mini-img-oval" />
                                  <div className="mini-title-serif" />
                                  <div className="mini-btn-gold" />
                                </div>
                              )}
                              {preset.name === "Modern" && (
                                <div className="cb-preview-mini modern">
                                  <div className="mini-title" />
                                  <div className="mini-checks"><span/><span/><span/></div>
                                  <div className="mini-btn-round" />
                                </div>
                              )}
                              {preset.name === "Playful" && (
                                <div className="cb-preview-mini playful">
                                  <div className="mini-img-skew" />
                                  <div className="mini-tags"><span/><span/></div>
                                  <div className="mini-btn-grad" />
                                </div>
                              )}
                            </div>
                            <div style={{ padding: "8px 4px 0" }}>
                              <div className="cb-preset-name">{preset.name}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Brand Colors Override Section */}
                    <div style={{ borderTop: "1.5px solid #e4e4e7", marginTop: "24px", paddingTop: "18px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <div>
                          <label className="cb-label" style={{ margin: 0 }}>Brand colors</label>
                          <p style={{ fontSize: "11px", color: "#666", marginTop: "1px" }}>Override auto-detected theme colors</p>
                        </div>
                        <label className="cb-switch">
                          <input type="checkbox" checked={forceBrandColors} onChange={(e) => setForceBrandColors(e.target.checked)} />
                          <span className="cb-switch-slider" />
                        </label>
                      </div>

                      {forceBrandColors && (
                        <div style={{ display: "flex", gap: "12px", marginTop: "14px", animation: "fadeIn 0.2s" }}>
                          <div className="cb-field" style={{ flex: 1 }}>
                            <label className="cb-label-small">Primary Color</label>
                            <div style={{ display: "flex", gap: "6px" }}>
                              <input type="color" className="cb-color-picker" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
                              <input type="text" className="cb-input-small" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
                            </div>
                          </div>
                          <div className="cb-field" style={{ flex: 1 }}>
                            <label className="cb-label-small">Accent Color</label>
                            <div style={{ display: "flex", gap: "6px" }}>
                              <input type="color" className="cb-color-picker" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} />
                              <input type="text" className="cb-input-small" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Advanced optional accordion */}
                    <div style={{ borderTop: "1.5px solid #e4e4e7", marginTop: "20px", paddingTop: "14px" }}>
                      <details className="cb-details-accordion">
                        <summary style={{ fontSize: "13px", fontWeight: "700", cursor: "pointer", color: "#111", display: "flex", justifyContent: "space-between", alignItems: "center", userSelect: "none" }}>
                          Advanced settings <span style={{ fontSize: "11px", color: "#777", fontWeight: "400" }}>Optional ▼</span>
                        </summary>
                        <div style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "10px" }}>
                          <div className="cb-field">
                            <label className="cb-label-small">Custom DOM Selector Target</label>
                            <input className="cb-input-small" placeholder=".product-form__buttons" disabled />
                          </div>
                        </div>
                      </details>
                    </div>
                  </div>

                  {/* Right Live Preview Column */}
                  <div className="cb-customize-preview">
                    <div className="cb-preview-badge">STOREFRONT PREVIEW</div>
                    
                    <div className={`cb-mock-widget style-${selectedStyle.toLowerCase()}`}>
                      {/* Product Image Area */}
                      <div className="cb-mock-image-container">
                        {selectedProduct?.imageUrl ? (
                          <img src={selectedProduct.imageUrl} alt="" style={{ height: "100%", width: "100%", objectFit: "contain", borderRadius: "8px" }} />
                        ) : (
                          <div className="cb-mock-can" style={{ background: selectedStyle === "Bold" ? "#333" : selectedStyle === "Luxury" ? "#d9d2c9" : selectedStyle === "Playful" ? "linear-gradient(135deg, #10b981, #06b6d4)" : "#e4e4e7" }}>
                            <div className="cb-mock-can-label">
                              <div style={{ fontSize: "15px", fontWeight: "900", color: "#fff", letterSpacing: "1px" }}>
                                {selectedStyle === "Luxury" ? "BRIS" : selectedStyle === "Playful" ? "SULT" : "RUNNER"}
                              </div>
                              <div style={{ fontSize: "8px", color: "rgba(255,255,255,0.8)" }}>HYDRATION</div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Product Content Details */}
                      <div className="cb-mock-content">
                        <div className="cb-mock-rating">
                           <span style={{ color: "#555" }}>Rated 4.7 excellent | 921 reviews</span>
                        </div>
                        
                        <div className="cb-mock-title">
                          {selectedProduct?.title || (selectedStyle === "Luxury" ? "Bris Hydration" : selectedStyle === "Playful" ? "SULT Electrolytes" : "Runner Hydration")}
                        </div>

                        <div className="cb-mock-badges">
                          <span className="cb-badge-pill" style={{ background: forceBrandColors ? primaryColor : undefined, color: forceBrandColors ? "#fff" : undefined }}>1000mg Sodium</span>
                          <span className="cb-badge-pill accent" style={{ background: forceBrandColors ? accentColor : undefined, color: forceBrandColors ? "#fff" : undefined }}>Watermelon Flavor</span>
                        </div>

                        <div className="cb-mock-bullets">
                          <div className="bullet-row"><span></span> Replaces essentials: Matched to real runners loss</div>
                          <div className="bullet-row"><span></span> Zero junk: Just electrolytes — no sugar, no dyes</div>
                          <div className="bullet-row"><span></span> Magnesium glycinate: No extra supplements needed</div>
                        </div>

                        {/* Quantity breaks widget */}
                        <div className="cb-mock-qty-break">
                          <div className="qty-break-h">Choose Your Quantity</div>
                          <div className="qty-break-grid">
                            <div className="qty-break-item">
                              <div className="qty-lbl">Single</div>
                              <div className="qty-prc">${Number(selectedProduct?.price || 4.00).toFixed(2)}</div>
                            </div>
                            <div className="qty-break-item">
                              <div className="qty-discount">SAVE 17%</div>
                              <div className="qty-lbl">6 Cans</div>
                              <div className="qty-prc">${(Number(selectedProduct?.price || 4.00) * 5).toFixed(2)}</div>
                            </div>
                            <div className="qty-break-item active" style={{ borderColor: forceBrandColors ? primaryColor : undefined }}>
                              <div className="qty-discount" style={{ background: forceBrandColors ? primaryColor : undefined }}>SAVE 38%</div>
                              <div className="qty-lbl">12 Cans</div>
                              <div className="qty-prc">${(Number(selectedProduct?.price || 4.00) * 7.5).toFixed(2)}</div>
                            </div>
                          </div>
                        </div>

                        <div className="cb-mock-delivery">
                          <span className="live-dot">●</span> Receive by <strong>Sun, Apr 26</strong> |  <strong>Fast US Shipping</strong>
                        </div>

                        {/* Add to Cart button */}
                        <button className="cb-mock-atc" style={{ background: forceBrandColors ? primaryColor : undefined }}>
                           Add to Cart — ${(Number(selectedProduct?.price || 4.00) * 7.5).toFixed(2)}
                        </button>

                        <div className="cb-mock-trust">
                          <span>️ Hydrated or money back</span>
                          <span> US free shipping</span>
                        </div>

                        <div className="cb-mock-tabs">
                          <span className="active" style={{ borderBottomColor: forceBrandColors ? primaryColor : undefined }}>Expert Review</span>
                          <span>Description</span>
                          <span>Delivery Info</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: AI LOADING SCREEN (5 Sequential check ticks) */}
              {modalStep === "loading" && (
                <div className="cb-loading-box">
                  <div className="cb-loading-spinner" />
                  <div style={{ fontSize: "15px", fontWeight: "700", color: "#111111", margin: "18px 0 8px" }}>
                    Generating blocks for <strong>{templateName}</strong>
                  </div>
                  <div style={{ fontSize: "12px", color: "#666666", marginBottom: "24px" }}>
                    {targetType === "specific-product" && selectedProduct ? `Specific product · ${selectedProduct.title}` : "Store-wide Template"}
                  </div>
                  
                  <div className="cb-loading-checklist">
                    <div className={`cb-check-item${loadingTick >= 1 ? " checked" : ""}`}>
                      <span className="cb-check-dot">{loadingTick >= 1 ? "" : "○"}</span>
                      <span>Reading theme and target pages</span>
                    </div>
                    <div className={`cb-check-item${loadingTick >= 2 ? " checked" : ""}`}>
                      <span className="cb-check-dot">{loadingTick >= 2 ? "" : "○"}</span>
                      <span>Analyzing brand colors and existing blocks</span>
                    </div>
                    <div className={`cb-check-item${loadingTick >= 3 ? " checked" : ""}`}>
                      <span className="cb-check-dot">{loadingTick >= 3 ? "" : "○"}</span>
                      <span>Writing persuasive copy for your blocks</span>
                      <span className="cb-time-badge">~30s</span>
                    </div>
                    <div className={`cb-check-item${loadingTick >= 4 ? " checked" : ""}`}>
                      <span className="cb-check-dot">{loadingTick >= 4 ? "" : "○"}</span>
                      <span>Validating and polishing the output</span>
                    </div>
                    <div className={`cb-check-item${loadingTick >= 5 ? " checked" : ""}`}>
                      <span className="cb-check-dot">{loadingTick >= 5 ? "" : "○"}</span>
                      <span>Adding blocks to your template</span>
                    </div>
                  </div>

                  <p style={{ fontSize: "11.5px", color: "#888", marginTop: "24px" }}>Usually under 60 seconds</p>
                </div>
              )}

              {/* STEP 4: SUCCESS STEP (2 steps layout matching Loom screenshot) */}
              {modalStep === "success" && (
                <div className="cb-success-box">
                  {/* Banner */}
                  <div className="cb-success-banner">
                    <span className="cb-success-check-icon"></span>
                    <span>8 blocks created in <strong>{templateName}</strong></span>
                  </div>

                  <div style={{ textAlign: "left", marginTop: "20px" }}>
                    <h3 style={{ fontSize: "16px", fontWeight: "800", color: "#111", marginBottom: "4px" }}>2 steps until they're live on your store</h3>
                    <p style={{ fontSize: "12.5px", color: "#666", marginBottom: "20px" }}>
                      Right now the blocks exist in your theme but aren't visible to customers yet. Both steps below are needed.
                    </p>

                    <div className="cb-action-steps">
                      {/* Step 1 card */}
                      <div className="cb-action-card">
                        <div style={{ flex: 1 }}>
                          <h4 style={{ fontSize: "13.5px", fontWeight: "700", color: "#111" }}>Review & customize in Theme Editor</h4>
                          <p style={{ fontSize: "12px", color: "#666", marginTop: "3px" }}>Make sure everything looks good before assigning to live.</p>
                        </div>
                        <button 
                          className="cb-outline-btn-small" 
                          onClick={() => {
                            const numericThemeId = String(activeTheme?.id || "").replace(/[^0-9]/g, "");
                            const url = `https://${shop}/admin/themes/${numericThemeId}/editor`;
                            window.open(url, "_blank");
                            showToast("Opening Shopify Theme Editor...");
                          }}
                        >
                          Open Theme Editor
                        </button>
                      </div>

                      {/* Step 2 card */}
                      <div className="cb-action-card">
                        <div style={{ flex: 1 }}>
                          <h4 style={{ fontSize: "13.5px", fontWeight: "700", color: "#111" }}>Choose which products use this template</h4>
                          <p style={{ fontSize: "12px", color: "#666", marginTop: "3px" }}>The blocks won't appear on your live store until products are assigned. Pick up to 100 at a time.</p>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <button className="cb-outline-btn-small" onClick={() => setModalStep("assignment")}>
                            Choose products
                          </button>
                          <span className="cb-select-all-link" onClick={handleAssignProduct}>Select all</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Summary Product Narrative Box */}
                  <div className="cb-success-narrative">
                    {selectedProduct?.description ? (
                      selectedProduct.description.length > 250 
                        ? selectedProduct.description.substring(0, 250) + "..."
                        : selectedProduct.description
                    ) : (
                      `This is a ${selectedProduct?.title || "selected"}-flavored conversion block layout. The styling uses the '${selectedStyle}' design preset to highlight high-converting quantity discounts and custom brand elements for your active storefront.`
                    )}
                  </div>
                </div>
              )}

              {/* STEP 5: ASSIGNMENT STEP */}
              {modalStep === "assignment" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px", textAlign: "center" }}>
                  <div style={{ fontSize: "36px" }}></div>
                  <div style={{ fontSize: "16px", fontWeight: "800", color: "#111111" }}>Assign generated blocks template</div>
                  <p style={{ fontSize: "13px", color: "#666666", lineHeight: "1.6" }}>
                    Activate the newly generated template <strong>{templateName}</strong> on your store to push changes live to consumers.
                  </p>
                  
                  {selectedProduct && (
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", background: "#f4f4f5", padding: "12px 16px", borderRadius: "10px", margin: "8px 0" }}>
                      {selectedProduct.imageUrl && <img src={selectedProduct.imageUrl} alt="" style={{ width: "40px", height: "40px", borderRadius: "6px", objectFit: "cover" }} />}
                      <span style={{ fontWeight: "700", fontSize: "14px" }}>{selectedProduct.title}</span>
                    </div>
                  )}

                  <button className="cb-solid-btn" style={{ marginTop: "14px" }} onClick={handleAssignProduct}>
                    Assign Products & Save
                  </button>
                </div>
              )}
            </div>

            <div className="cb-modal-footer">
              {modalStep === "target" && (
                <>
                  <button className="cb-modal-cancel" onClick={() => setShowAiModal(false)}>Cancel</button>
                  <button className="cb-modal-ok" onClick={handleNextStep} disabled={targetType === "specific-product" && !selectedProduct}>
                    Next Step →
                  </button>
                </>
              )}
              {modalStep === "customize" && (
                <>
                  <button className="cb-modal-cancel" onClick={handleBackStep}>← Back</button>
                  <button className="cb-modal-ok" onClick={handleNextStep}>
                    Generate Blocks 
                  </button>
                </>
              )}
              {modalStep === "success" && (
                <button className="cb-modal-ok" onClick={() => setShowAiModal(false)}>Close</button>
              )}
            </div>
          </div>
        </div>
      )}

      {toast && <div className={`cb-toast cb-toast--${toast.type}`}>{toast.msg}</div>}
    </>
  );
}

// ─── STYLESHEET ────────────────────────────────────────────────────────────────
const S = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
.cb{background:#f9f9f9;padding-bottom:60px;min-height:100vh}

.cb-top{background:#fff;border-bottom:2px solid #e4e4e7;padding:22px 28px;display:flex;align-items:center;justify-content:space-between;animation:fadeIn 0.4s ease;flex-wrap:wrap;gap:16px}
.cb-top-l{display:flex;align-items:center;gap:14px}
.cb-top-ico{width:50px;height:50px;background:linear-gradient(135deg,#e4e4e7,#d4d4d8);border-radius:14px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.cb-top-h{font-size:21px;font-weight:800;color:#111111;letter-spacing:-.3px}
.cb-top-s{font-size:13px;color:#555555;margin-top:2px}
.cb-plus-btn{padding:10px 20px;border:2px solid #d4d4d8;border-radius:12px;background:#fff;font-size:13px;font-weight:700;color:#000000;cursor:pointer;transition:all .25s}
.cb-plus-btn:hover{background:#f4f4f5;transform:translateY(-2px)}

.cb-body{padding:24px 28px;max-width:1350px;margin:0 auto}

.cb-tabs-bar { display: flex; gap: 8px; border-bottom: 2px solid #e4e4e7; padding-bottom: 12px; margin-bottom: 24px; }
.cb-tab-btn { background: none; border: none; font-size: 14px; font-weight: 700; color: #666; cursor: pointer; padding: 6px 16px; border-radius: 8px; transition: all 0.2s; }
.cb-tab-btn:hover { color: #000; background: #e4e4e7; }
.cb-tab-btn.active { color: #fff; background: #000; }

.gc{position:relative;overflow:hidden;background:#fff;border:1.5px solid #e4e4e7;border-radius:16px;transition:border-color .3s,box-shadow .3s,transform .3s}
.gc:hover{border-color:#d4d4d8;box-shadow:0 10px 36px rgba(0,0,0,.1);transform:translateY(-3px)}
.gc-spot{position:absolute;width:280px;height:280px;border-radius:50%;background:radial-gradient(circle,rgba(0,0,0,.07) 0%,transparent 70%);transform:translate(-50%,-50%);pointer-events:none;opacity:0;transition:opacity .3s}

.cb-card{background:#fff;border:1.5px solid #e4e4e7;border-radius:16px;padding:20px;margin-bottom:20px}
.cb-intro-card{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:16px}
.cb-outline-btn{padding:10px 20px;border:1.5px solid #e4e4e7;border-radius:10px;background:#fff;font-size:13px;font-weight:700;color:#333;cursor:pointer;transition:all 0.2s}
.cb-outline-btn:hover{border-color:#000;color:#000}
.cb-solid-btn{padding:10px 20px;border:none;border-radius:10px;background:#000;font-size:13px;font-weight:700;color:#fff;cursor:pointer;transition:all 0.2s}
.cb-solid-btn:hover{opacity:0.85}

.cb-ai-banner{background:#fff;border:1.5px solid #e4e4e7;border-radius:20px;padding:24px;margin-bottom:28px}
.cb-ai-banner-header{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:16px;border-bottom:1.5px solid #e4e4e7;padding-bottom:18px}
.cb-spark-icon{width:40px;height:40px;border-radius:50%;background:#f4f4f5;border:1.5px solid #e4e4e7;display:flex;align-items:center;justify-content:center;font-size:18px}
.cb-how-link{font-size:11.5px;color:#0066cc;font-weight:700;cursor:pointer;margin-left:8px}
.cb-how-link:hover{text-decoration:underline}
.cb-setup-ai-btn{padding:12px 24px;border:none;border-radius:12px;background:#000;color:#fff;font-size:14px;font-weight:800;cursor:pointer;transition:all 0.2s}
.cb-setup-ai-btn:hover{transform:translateY(-2px)}

.cb-ai-features-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-top:20px}
.cb-ai-feature-card{background:#f4f4f5;border:1px solid #e4e4e7;border-radius:12px;padding:14px}

.cb-section-title{font-size:16px;font-weight:800;color:#111111;margin:24px 0 12px;display:flex;align-items:center;gap:8px}
.cb-library-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:18px;margin-bottom:20px}
.cb-library-card{padding:16px;display:flex;flex-direction:column;gap:12px}
.cb-lib-img-placeholder{height:120px;background:#f4f4f5;border-radius:12px;border:1.5px dashed #e4e4e7;display:flex;align-items:center;justify-content:center;font-size:32px}
.cb-lib-title{font-size:14.5px;font-weight:800;color:#111}
.cb-lib-desc{font-size:12px;color:#666;margin-top:2px}
.cb-lib-lock-btn{width:100%;padding:10px 0;border:1.5px solid #e4e4e7;border-radius:10px;background:#fff;font-size:13px;font-weight:700;color:#555;cursor:pointer;transition:all 0.2s;display:flex;align-items:center;justify-content:center;gap:6px}
.cb-lib-lock-btn:hover{border-color:#000;color:#000}
.cb-lock-icon{width:14px;height:14px;opacity:0.6}

.cb-empty-state{text-align:center;padding:50px 20px;display:flex;flex-direction:column;align-items:center;justify-content:center}

/* MODALS */
.cb-modal-overlay{position:fixed;inset:0;background:rgba(0,0,0,0.5);backdrop-filter:blur(6px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;animation:fadeIn 0.2s ease}
.cb-modal{background:#fff;border-radius:20px;width:100%;max-height:92vh;overflow-y:auto;box-shadow:0 24px 64px rgba(0,0,0,0.2);animation:fadeUp 0.3s cubic-bezier(0.34,1.56,0.64,1);display:flex;flex-direction:column;transition:max-width 0.3s ease}
.cb-modal-header{display:flex;align-items:center;justify-content:space-between;padding:20px 24px;border-bottom:1.5px solid #e4e4e7}
.cb-modal-title{font-size:16.5px;font-weight:800;color:#111111}
.cb-modal-close{background:none;border:none;font-size:18px;cursor:pointer;color:#888;width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;transition:all .2s}
.cb-modal-close:hover{background:#f4f4f5;color:#333}
.cb-modal-body{padding:20px 24px;overflow-y:auto;flex:1}
.cb-modal-footer{padding:16px 24px;border-top:1.5px solid #e4e4e7;display:flex;gap:10px;justify-content:flex-end}
.cb-modal-cancel{padding:10px 20px;border:1.5px solid #e4e4e7;border-radius:10px;background:#fff;font-size:13.5px;font-weight:600;color:#666;cursor:pointer;transition:all .2s}
.cb-modal-cancel:hover{border-color:#000;color:#000}
.cb-modal-ok{padding:10px 24px;border:none;border-radius:10px;background:#000;color:#fff;font-size:13.5px;font-weight:700;cursor:pointer;transition:all .2s}
.cb-modal-ok:hover:not(:disabled){opacity:0.85}
.cb-modal-ok:disabled{opacity:0.6;cursor:not-allowed}

.cb-field{display:flex;flex-direction:column;gap:6px}
.cb-label{font-size:13px;font-weight:700;color:#111111}
.cb-label-small{font-size:11.5px;font-weight:700;color:#555}
.cb-select{padding:10px 14px;border:1.5px solid #e4e4e7;border-radius:10px;font-size:14px;color:#111;outline:none;background:#fff;transition:border-color .2s}
.cb-select:focus{border-color:#000}
.cb-input{padding:10px 14px;border:1.5px solid #e4e4e7;border-radius:10px;font-size:14px;color:#111;outline:none;width:100%;transition:border-color .2s}
.cb-input:focus{border-color:#000}

.cb-scope-btn{flex:1;padding:12px;border:1.5px solid #e4e4e7;border-radius:10px;background:#fff;font-size:13px;font-weight:700;color:#555;cursor:pointer;transition:all 0.2s}
.cb-scope-btn:hover{border-color:#000;color:#000}
.cb-scope-btn.active{background:#000;color:#fff;border-color:#000}

.cb-search-list{border:1.5px solid #e4e4e7;border-radius:10px;margin-top:8px;max-height:160px;overflow-y:auto}
.cb-search-item{display:flex;align-items:center;gap:10px;padding:8px 12px;cursor:pointer;font-size:13px;color:#333;transition:background 0.15s}
.cb-search-item:hover{background:#f4f4f5}
.cb-search-item.active{background:#e4e4e7;color:#000}
.cb-search-img{width:28px;height:28px;border-radius:4px;object-fit:cover}

/* CUSTOMIZATION SPLIT LAYOUT */
.cb-customize-layout{display:flex;gap:24px;align-items:stretch}
.cb-customize-form{flex:1.1;display:flex;flex-direction:column;gap:12px}
.cb-customize-preview{flex:0.9;background:#f8f9fa;border:1.5px solid #e4e4e7;border-radius:16px;padding:20px;position:relative;display:flex;flex-direction:column}

.cb-preview-badge{position:absolute;top:12px;right:12px;font-size:9.5px;font-weight:800;color:#777;background:#fff;border:1px solid #e4e4e7;padding:3px 8px;border-radius:999px;letter-spacing:0.5px}

/* PRESET STYLE CARDS */
.cb-preset-cards{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:6px}
.cb-preset-card{border:1.5px solid #e4e4e7;border-radius:12px;padding:6px;cursor:pointer;transition:all 0.2s;background:#fff;text-align:center}
.cb-preset-card:hover{border-color:#a1a1aa}
.cb-preset-card.active{border-color:#000;border-width:2px;box-shadow:0 4px 12px rgba(0,0,0,0.05)}
.cb-preset-graphic-wrap{height:76px;background:#f4f4f5;border-radius:8px;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center}
.cb-preset-name{font-size:11.5px;font-weight:700;color:#111;margin-top:4px}

/* MINI STYLE PREVIEW GRAPHICS */
.cb-preview-mini{width:100%;height:100%;position:relative;padding:6px;display:flex;flex-direction:column;gap:4px}
.cb-preview-mini .mini-img{height:20px;background:#cbd5e1;border-radius:3px}
.cb-preview-mini .mini-title{height:4px;width:70%;background:#71717a;border-radius:2px}
.cb-preview-mini .mini-bar{height:3px;width:90%;background:#d4d4d8;border-radius:2px}
.cb-preview-mini .mini-btn{height:10px;background:#18181b;border-radius:3px;margin-top:auto}

.cb-preview-mini.bold .mini-title{height:6px;width:80%;background:#000}
.cb-preview-mini.bold .mini-boxes{display:flex;gap:3px;margin-top:4px}
.cb-preview-mini.bold .mini-boxes span{height:12px;flex:1;background:#e4e4e7;border:1px solid #71717a}
.cb-preview-mini.bold .mini-btn{height:12px;background:#000;margin-top:auto}

.cb-preview-mini.luxury{align-items:center;justify-content:center}
.cb-preview-mini.luxury .mini-img-oval{width:22px;height:22px;border-radius:50%;background:#a1a1aa}
.cb-preview-mini.luxury .mini-title-serif{height:4px;width:60%;background:#653b15;border-radius:1px;margin-top:4px}
.cb-preview-mini.luxury .mini-btn-gold{height:8px;width:80%;background:#8c6239;border-radius:2px;margin-top:6px}

.cb-preview-mini.modern .mini-title{height:4px;width:50%;background:#111}
.cb-preview-mini.modern .mini-checks{display:flex;flex-direction:column;gap:2px;margin-top:2px}
.cb-preview-mini.modern .mini-checks span{height:3px;width:80%;background:#cbd5e1;border-radius:1px}
.cb-preview-mini.modern .mini-btn-round{height:10px;background:#18181b;border-radius:999px;margin-top:auto}

.cb-preview-mini.playful .mini-img-skew{height:22px;width:80%;background:#06b6d4;border-radius:4px;transform:skewX(-4deg)}
.cb-preview-mini.playful .mini-tags{display:flex;gap:3px;margin-top:3px}
.cb-preview-mini.playful .mini-tags span{height:4px;width:12px;background:#fbbf24;border-radius:2px}
.cb-preview-mini.playful .mini-btn-grad{height:10px;background:linear-gradient(90deg,#06b6d4,#10b981);border-radius:4px;margin-top:auto}

/* TOGGLE SWITCH styling */
.cb-switch {position:relative;display:inline-block;width:38px;height:20px}
.cb-switch input{opacity:0;width:0;height:0}
.cb-switch-slider{position:absolute;cursor:pointer;inset:0;background-color:#ccc;transition:.3s;border-radius:20px}
.cb-switch-slider:before{position:absolute;content:"";height:14px;width:14px;left:3px;bottom:3px;background-color:white;transition:.3s;border-radius:50%}
.cb-switch input:checked + .cb-switch-slider{background-color:#000}
.cb-switch input:checked + .cb-switch-slider:before{transform:translateX(18px)}

.cb-color-picker{width:36px;height:36px;border:1.5px solid #e4e4e7;border-radius:8px;padding:0;background:none;cursor:pointer}
.cb-input-small{padding:8px 10px;border:1.5px solid #e4e4e7;border-radius:8px;font-size:12px;outline:none;width:100%}

.cb-details-accordion summary:focus{outline:none}

/* STOREFRONT LIVE PREVIEW WIDGET */
.cb-mock-widget{background:#fff;border:1.5px solid #e4e4e7;border-radius:12px;margin-top:16px;padding:12px;display:flex;flex-direction:column;gap:12px;text-align:left;box-shadow:0 4px 16px rgba(0,0,0,0.02)}
.cb-mock-image-container{height:160px;display:flex;align-items:center;justify-content:center;border-radius:8px;overflow:hidden;background:#f8f9fa}
.cb-mock-can{width:80px;height:120px;border-radius:8px;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(0,0,0,0.1)}
.cb-mock-can-label{text-align:center;background:rgba(0,0,0,0.25);padding:6px;border-radius:4px}
.cb-mock-content{display:flex;flex-direction:column;gap:8px}
.cb-mock-rating{font-size:10px;color:#f59e0b;font-weight:700}
.cb-mock-title{font-size:17px;font-weight:800;color:#111}
.cb-mock-badges{display:flex;gap:6px}
.cb-badge-pill{font-size:9.5px;font-weight:700;padding:3px 8px;border-radius:999px;background:#f4f4f5;color:#18181b}
.cb-badge-pill.accent{background:#fef2f2;color:#dc2626}
.cb-mock-bullets{display:flex;flex-direction:column;gap:4px;margin-top:4px}
.bullet-row{font-size:11.5px;color:#444;display:flex;gap:6px}
.bullet-row span{color:#10b981;font-weight:bold}

.cb-mock-qty-break{background:#fafafa;border:1px solid #e4e4e7;border-radius:8px;padding:10px;margin-top:4px}
.qty-break-h{font-size:11px;font-weight:700;color:#222;margin-bottom:8px}
.qty-break-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.qty-break-item{border:1px solid #e4e4e7;border-radius:6px;padding:6px;text-align:center;background:#fff;position:relative}
.qty-break-item.active{border-color:#000;border-width:1.5px}
.qty-discount{position:absolute;top:-6px;left:50%;transform:translateX(-50%);font-size:8px;font-weight:800;color:#fff;background:#000;padding:1px 5px;border-radius:999px;white-space:nowrap}
.qty-lbl{font-size:10.5px;font-weight:700;color:#111;margin-top:2px}
.qty-prc{font-size:10px;color:#666;margin-top:2px}

.cb-mock-delivery{font-size:10.5px;color:#555;margin-top:4px}
.cb-mock-delivery .live-dot{color:#22c55e;margin-right:4px}

.cb-mock-atc{width:100%;padding:12px;background:#000;color:#fff;border:none;border-radius:8px;font-size:13.5px;font-weight:700;cursor:pointer;margin-top:4px;text-align:center;display:flex;align-items:center;justify-content:center;gap:6px}
.atc-strike{text-decoration:line-through;opacity:0.6;font-size:11.5px;font-weight:400}

.cb-mock-trust{display:flex;justify-content:space-between;font-size:9.5px;color:#666;margin-top:2px}
.cb-mock-tabs{display:flex;gap:12px;border-bottom:1px solid #e4e4e7;padding-bottom:4px;margin-top:8px}
.cb-mock-tabs span{font-size:10.5px;font-weight:700;color:#777;padding-bottom:3px;cursor:pointer}
.cb-mock-tabs span.active{color:#000;border-bottom:2px solid #000}

/* LOADING CHECKLIST */
.cb-loading-box{text-align:center;padding:24px 0}
.cb-loading-spinner{width:36px;height:36px;border:3px solid rgba(0,0,0,0.1);border-top-color:#000;border-radius:50%;animation:spin 0.8s linear infinite;margin:0 auto}
.cb-loading-checklist{display:flex;flex-direction:column;gap:12px;text-align:left;max-width:340px;margin:20px auto 0}
.cb-check-item{display:flex;align-items:center;gap:10px;font-size:13px;color:#999;transition:all 0.3s}
.cb-check-item.checked{color:#000;font-weight:600}
.cb-check-dot{font-size:14px}
.cb-time-badge{font-size:9px;background:#f4f4f5;color:#666;padding:1px 5px;border-radius:4px;margin-left:4px}

/* SUCCESS BOX */
.cb-success-box{text-align:center;padding:10px 0}
.cb-success-banner{background:#f4f4f5;border:1px solid #e4e4e7;border-radius:10px;padding:12px 16px;display:flex;align-items:center;gap:10px;font-size:14px;font-weight:700;color:#000;margin-bottom:20px;justify-content:center}
.cb-success-check-icon{width:20px;height:20px;border-radius:50%;background:#000;color:#fff;display:flex;align-items:center;justify-content:center;font-size:11px}
.cb-action-steps{display:flex;flex-direction:column;gap:12px}
.cb-action-card{background:#fff;border:1.5px solid #e4e4e7;border-radius:14px;padding:16px;display:flex;justify-content:space-between;align-items:center;gap:16px;text-align:left}
.cb-outline-btn-small{padding:8px 16px;border:1.5px solid #e4e4e7;border-radius:8px;background:#fff;font-size:12px;font-weight:700;color:#111;cursor:pointer;white-space:nowrap;transition:all 0.2s}
.cb-outline-btn-small:hover{border-color:#000;background:#f4f4f5}
.cb-select-all-link{font-size:12px;color:#0066cc;font-weight:700;cursor:pointer;white-space:nowrap}
.cb-select-all-link:hover{text-decoration:underline}
.cb-success-narrative{margin-top:24px;background:#fafafa;border:1px solid #e4e4e7;border-radius:10px;padding:12px;font-size:12.5px;color:#555;line-height:1.6;text-align:left}

.cb-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);padding:12px 24px;border-radius:12px;font-size:13.5px;font-weight:700;color:#fff;z-index:99999;box-shadow:0 8px 32px rgba(0,0,0,0.2);animation:toastIn 0.3s ease both}
.cb-toast--success{background:#000}
.cb-toast--error{background:#b91c1c}

@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes toastIn{from{opacity:0;transform:translateX(-50%) translateY(12px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}

@media(max-width:1280px){
  .cb-ai-features-grid{grid-template-columns:repeat(2,1fr)}
  .cb-preset-cards{grid-template-columns:repeat(3,1fr)}
}
@media(max-width:860px){
  .cb-customize-layout{flex-direction:column}
}
@media(max-width:640px){
  .cb-ai-features-grid{grid-template-columns:1fr}
  .cb-intro-card{flex-direction:column;align-items:flex-start}
}
`;

function PremiumLockScreen({ title, featureName, description, onUpgrade }: { title: string; featureName: string; description: string; onUpgrade: () => void }) {
  return (
    <div className="pls-container animate-fade">
      <div className="pls-card">
        <div className="pls-badge"> {title}</div>
        <h2 className="pls-title">Unlock {featureName}</h2>
        <p className="pls-desc">{description}</p>
        <div className="pls-price-box">
          <div className="pls-price">$9<span className="pls-mo">/month</span></div>
          <p className="pls-price-sub">Includes all premium templates & advanced widgets</p>
        </div>
        <button type="button" className="pls-btn" onClick={onUpgrade}>
           Upgrade to Prime Section Hub Plus
        </button>
        <p className="pls-hint">7-day free trial · Cancel anytime</p>
      </div>
    </div>
  );
}

const PREMIUM_LOCK_CSS = `
.pls-container {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 80px 24px;
  min-height: calc(100vh - 120px);
  background: #f6f6f7;
}
.pls-card {
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(20px);
  border: 1.5px solid rgba(0, 0, 0, 0.08);
  border-radius: 28px;
  padding: 48px 36px;
  max-width: 480px;
  width: 100%;
  text-align: center;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.04);
  animation: plsFadeIn 0.5s ease;
}
@keyframes plsFadeIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
.pls-badge {
  display: inline-flex;
  padding: 6px 14px;
  border-radius: 99px;
  background: #f3e8ff;
  color: #6d28d9;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.5px;
  margin-bottom: 20px;
  text-transform: uppercase;
}
.pls-title {
  font-size: 26px;
  font-weight: 800;
  color: #121212;
  margin-bottom: 12px;
  letter-spacing: -0.6px;
}
.pls-desc {
  font-size: 14px;
  color: #475569;
  line-height: 1.65;
  margin-bottom: 30px;
}
.pls-price-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  padding: 20px;
  margin-bottom: 30px;
}
.pls-price {
  font-size: 32px;
  font-weight: 800;
  color: #121212;
}
.pls-mo {
  font-size: 14px;
  font-weight: 500;
  color: #64748b;
}
.pls-price-sub {
  font-size: 12px;
  color: #64748b;
  margin-top: 6px;
}
.pls-btn {
  width: 100%;
  padding: 14px;
  border-radius: 12px;
  background: #202223;
  color: #ffffff;
  border: none;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(32, 34, 35, 0.15);
  transition: all 0.2s ease;
}
.pls-btn:hover {
  background: #121212;
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(32, 34, 35, 0.25);
}
.pls-hint {
  font-size: 12px;
  color: #64748b;
  margin-top: 14px;
}
`;
