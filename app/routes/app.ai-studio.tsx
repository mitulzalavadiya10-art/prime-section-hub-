import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useLoaderData, useFetcher, useRevalidator, useNavigate } from "react-router";
import { authenticate } from "../shopify.server";
import { useRef, useCallback, useEffect, useState, lazy, Suspense } from "react";
import db from "../db.server";
import { getShopPlan, DEVELOPER_SHOPS } from "../subscription.server";
import { getCached, setCached, invalidateShopCache } from "../utils/cache.server";

// Import modular AI Studio panel components
import { BrandScannerPanel } from "../components/ai-studio/BrandScannerPanel";
import { SectionRecommenderPanel } from "../components/ai-studio/SectionRecommenderPanel";
import { ColorPalettePanel } from "../components/ai-studio/ColorPalettePanel";
import { FaqPanel } from "../components/ai-studio/FaqPanel";
import { ProductDescPanel } from "../components/ai-studio/ProductDescPanel";
import { MetaTagsPanel } from "../components/ai-studio/MetaTagsPanel";
import { StoreAuditPanel } from "../components/ai-studio/StoreAuditPanel";
import { PushNotificationsPanel } from "../components/ai-studio/PushNotificationsPanel";
import { SectionBuilderPanel } from "../components/ai-studio/SectionBuilderPanel";
import { VisionAiPanel } from "../components/ai-studio/VisionAiPanel";
import { CopyAiPanel } from "../components/ai-studio/CopyAiPanel";
import { InjectedSectionsPanel } from "../components/ai-studio/InjectedSectionsPanel";
import shoppingCartIcon from "../assets/images/shopping-cart.svg";
import checkIcon from "../assets/images/check.svg";
import settingsIcon from "../assets/images/settings.svg";
import pencilIcon from "../assets/images/pencil.svg";
import chartIcon from "../assets/images/chart-histogram.svg";
import starIcon from "../assets/images/star.svg";
import usersIcon from "../assets/images/users.svg";
import heartIcon from "../assets/images/heart.svg";
import eyeIcon from "../assets/images/eye.svg";
import bookmarkIcon from "../assets/images/bookmark.svg";
import commentIcon from "../assets/images/comment-alt.svg";
import globeIcon from "../assets/images/globe.svg";
import bellIcon from "../assets/images/bell.svg";
import editIcon from "../assets/images/edit.svg";
import lockIcon from "../assets/images/lock.svg";
import paperPlaneIcon from "../assets/images/paper-plane.svg";
import speechBubbleIcon from "../assets/images/speech-bubble.png";
import voiceMessageIcon from "../assets/images/voice-message-app.png";
import userIcon from "../assets/images/user.svg";
import shieldIcon from "../assets/images/shield.png";
import browserIcon from "../assets/images/browser.png";
import notificationPng from "../assets/images/notification.png";
import { Page, Card, Button, Banner, BlockStack, Text, Badge, Frame, Toast, InlineStack } from "@shopify/polaris";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../components/LanguageSwitcher";

// --- LOADER --------------------------------------------------------------------
export const loader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { session, admin } = await authenticate.admin(request);
    const shop = session.shop;

    const cacheKey = `ai_studio_${shop}`;
    const cachedData = getCached<any>(cacheKey);
    if (cachedData) {
      return cachedData;
    }

    const adminShopsEnv = process.env.ADMIN_SHOPS ? process.env.ADMIN_SHOPS.split(",") : [];
    const isAdmin = DEVELOPER_SHOPS.includes(shop) || adminShopsEnv.includes(shop);

    // Fetch plan, check push subscriptions, get generated copies, query latest broadcasts,
    // load Shopify products, and perform filesystem reads in parallel using Promise.all.
    const [plan, pushSub, generatedCopies, rawBroadcast, prodJson, aiSectionsData] = await Promise.all([
      getShopPlan(shop),
      (db as any).pushSubscription.findFirst({ where: { shop } }).catch(() => null),
      (db as any).generatedCopy.findMany({ where: { shop }, orderBy: { createdAt: "desc" }, take: 20 }),
      (db as any).latestBroadcast.findFirst({ orderBy: { createdAt: "desc" } }).catch(() => null),
      Promise.resolve(null as any),
      (async () => {
        let aiSections: { filename: string; name: string; content: string; isInstalled: boolean; isDefault: boolean; previewImage?: string }[] = [];
        let totalSizeKB = 0;
        try {
          const fs = await import("fs");
          const path = await import("path");
          
          const blocksDir = path.join(process.cwd(), "extensions", "theme-sections", "blocks");
          const backupDir = path.join(process.cwd(), "blocks_backup");
          const previewsDir = path.join(process.cwd(), "public", "generated-previews");
          
          const getPreviewImage = (filename: string) => {
            const nameWithoutExt = filename.replace(".liquid", "");
            const extensions = ["png", "jpg", "jpeg", "webp"];
            for (const ext of extensions) {
              if (fs.existsSync(path.join(previewsDir, `${nameWithoutExt}.${ext}`))) {
                return `/generated-previews/${nameWithoutExt}.${ext}`;
              }
            }
            return undefined;
          };
          
          let totalSizeBytes = 0;
          
          if (fs.existsSync(blocksDir)) {
            const files = fs.readdirSync(blocksDir);
            for (const file of files) {
              if (file.endsWith(".liquid")) {
                const stats = fs.statSync(path.join(blocksDir, file));
                totalSizeBytes += stats.size;
                
                if (file === "app-embed.liquid") continue;
                
                const content = fs.readFileSync(path.join(blocksDir, file), "utf-8");
                let name = file;
                try {
                  const schemaMatch = content.match(/{%\s*schema\s*%}([\s\S]*?){%\s*endschema\s*%}/);
                  if (schemaMatch && schemaMatch[1]) {
                    const schemaJson = JSON.parse(schemaMatch[1].trim());
                    if (schemaJson.name) name = schemaJson.name;
                  }
                } catch (_) {}
                aiSections.push({
                  filename: file,
                  name,
                  content,
                  isInstalled: true,
                  isDefault: !file.startsWith("prime-section-hub-") && !file.startsWith("ai-section-hub-"),
                  previewImage: getPreviewImage(file),
                });
              }
            }
          }
          
          if (fs.existsSync(backupDir)) {
            const files = fs.readdirSync(backupDir);
            for (const file of files) {
              if (file.endsWith(".liquid") && file !== "app-embed.liquid") {
                const content = fs.readFileSync(path.join(backupDir, file), "utf-8");
                let name = file;
                try {
                  const schemaMatch = content.match(/{%\s*schema\s*%}([\s\S]*?){%\s*endschema\s*%}/);
                  if (schemaMatch && schemaMatch[1]) {
                    const schemaJson = JSON.parse(schemaMatch[1].trim());
                    if (schemaJson.name) name = schemaJson.name;
                  }
                } catch (_) {}
                aiSections.push({
                  filename: file,
                  name,
                  content,
                  isInstalled: false,
                  isDefault: !file.startsWith("prime-section-hub-") && !file.startsWith("ai-section-hub-"),
                  previewImage: getPreviewImage(file),
                });
              }
            }
          }
          
          totalSizeKB = Math.round((totalSizeBytes / 1024) * 10) / 10;
        } catch (_) {}
        return { aiSections, totalSizeKB };
      })()
    ]);

    const isPushSubscribed = !!pushSub;
    const aiSections = aiSectionsData?.aiSections || [];
    const totalSizeKB = aiSectionsData?.totalSizeKB || 0;

    let storeProducts: any[] = [];
    if (prodJson?.data?.products?.nodes) {
      storeProducts = prodJson.data.products.nodes.map((p: any) => ({
        id: p.id,
        title: p.title,
        productType: p.productType || "N/A",
        tags: p.tags?.join(", ") || "N/A",
        description: p.description || "",
        imageUrl: p.featuredImage?.url || "",
        price: p.priceRangeV2?.minVariantPrice?.amount || "0",
        currency: p.priceRangeV2?.minVariantPrice?.currencyCode || "USD"
      }));
    }

    let latestBroadcast = null;
    if (rawBroadcast) {
      latestBroadcast = {
        id: rawBroadcast.id,
        title: rawBroadcast.title,
        body: rawBroadcast.body,
        url: rawBroadcast.url,
        timestamp: new Date(rawBroadcast.createdAt).getTime(),
      };
    }

    const resData = { shop, plan, aiSections, totalSizeKB, generatedCopies, storeProducts, isPushSubscribed, latestBroadcast, isAdmin, serverError: null };
    return setCached(cacheKey, resData, 60000);
  } catch (err: any) {
    if (err instanceof Response) {
      throw err;
    }
    return {
      shop: "",
      plan: "free",
      aiSections: [],
      totalSizeKB: 0,
      generatedCopies: [],
      storeProducts: [],
      isPushSubscribed: false,
      latestBroadcast: null,
      isAdmin: false,
      serverError: {
        message: err.message || "Unknown error",
        stack: err.stack || ""
      }
    };
  }
};

export const shouldRevalidate = ({ formMethod, actionResult }: any) => {
  if (formMethod && formMethod !== "GET") return true;
  if (actionResult) return true;
  return false;
};

// --- ACTION --------------------------------------------------------------------
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const formData = await request.formData();
  const intent = formData.get("intent") as string;

  if (intent === "delete_ai_section") {
    const filename = formData.get("filename") as string;
    if (filename) {
      try {
        const fs = await import("fs");
        const path = await import("path");
        const filePath = path.join(process.cwd(), "extensions", "theme-sections", "blocks", filename);
        const backupPath = path.join(process.cwd(), "blocks_backup", filename);
        
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
        if (fs.existsSync(backupPath)) {
          fs.unlinkSync(backupPath);
        }
        return { success: true, deletedAISection: true };
      } catch (err: any) {
        console.error("Error deleting section file:", err);
        return { error: `Failed to delete section: ${err.message}` };
      }
    }
    return { error: "Filename missing" };
  }

  if (intent === "toggle_ai_install") {
    const filename = formData.get("filename") as string;
    const isInstalled = formData.get("isInstalled") === "true";
    if (filename) {
      try {
        const fs = await import("fs");
        const path = await import("path");
        
        const blocksDir = path.join(process.cwd(), "extensions", "theme-sections", "blocks");
        const backupDir = path.join(process.cwd(), "blocks_backup");
        
        if (!fs.existsSync(blocksDir)) fs.mkdirSync(blocksDir, { recursive: true });
        if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
        
        const currentPath = path.join(isInstalled ? blocksDir : backupDir, filename);
        const targetPath = path.join(isInstalled ? backupDir : blocksDir, filename);
        
        if (fs.existsSync(currentPath)) {
          fs.renameSync(currentPath, targetPath);
          return { success: true, toggledAISection: true };
        }
        return { error: "File not found. It may have already been moved or deleted." };
      } catch (err: any) {
        console.error("Error toggling section file install:", err);
        return { error: `Failed to move section file: ${err.message}` };
      }
    }
    return { error: "Filename missing" };
  }

  if (intent === "delete_copy") {
    const id = formData.get("id") as string;
    if (id) {
      await (db as any).generatedCopy.deleteMany({ where: { id, shop } });
      return { success: true, deletedCopy: true };
    }
    return { error: "ID missing" };
  }

  return { error: "Invalid action" };
};

// --- HELPERS -------------------------------------------------------------------
function AnimNum({ n, sfx = "" }: { n: number; sfx?: string }) {
  const [v, setV] = useState(0);
  const r = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      obs.disconnect();
      let cur = 0;
      const step = n / 50;
      const t = setInterval(() => {
        cur += step;
        if (cur >= n) { setV(n); clearInterval(t); } else setV(Math.floor(cur));
      }, 25);
    }, { threshold: 0.5 });
    if (r.current) obs.observe(r.current);
    return () => obs.disconnect();
  }, [n]);
  return <span ref={r}>{v}{sfx}</span>;
}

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

const BellHeaderIcon = () => (
  <img
    src={notificationPng}
    alt="Alerts"
    style={{
      width: "16px",
      height: "16px",
      objectFit: "contain",
      filter: "brightness(0) invert(1)",
      display: "inline-block",
      verticalAlign: "middle",
    }}
  />
);

// --- MAIN PAGE -----------------------------------------------------------------
// --- AI STUDIO SECTION ---------------------------------------------------------
function AIStudioSection({ plan, shop, aiSections = [], totalSizeKB = 0, generatedCopies = [], navigate, storeProducts = [], isPushSubscribed = false, latestBroadcast = null, isAdmin = false }: { plan: any; shop: string; aiSections?: any[]; totalSizeKB?: number; generatedCopies?: any[]; navigate: any; storeProducts?: any[]; isPushSubscribed?: boolean; latestBroadcast?: any; isAdmin?: boolean }) {
  const { t } = useTranslation();
  const fetcher = useFetcher<any>();
  const revalidator = useRevalidator();
  const userAiSections = aiSections.filter((sec: any) => !sec.isDefault);
  const [activeTab, rawSetActiveTab] = useState<
    | "brand"
    | "recommender"
    | "product_desc"
    | "faq"
    | "copy"
    | "colors"
    | "audit"
    | "meta_tags"
    | "liquid"
    | "vision"
    | "manage"
    | "push_notif"
  >("brand");

  const setActiveTab = (tabId: typeof activeTab) => {
    rawSetActiveTab(tabId);
  };

  const [liquidPrompt, setLiquidPrompt] = useState("");
  const [liquidStyle, setLiquidStyle] = useState("minimal");
  const [generatedLiquid, setGeneratedLiquid] = useState("");
  const [copyContext, setCopyContext] = useState("");
  const [copyType, setCopyType] = useState("headline");
  const [copyVariations, setCopyVariations] = useState<any[]>([]);
  const [brandResult, setBrandResult] = useState<any>(null);
  const [uploadedImage, setUploadedImage] = useState<{ base64: string; mimeType: string; preview: string } | null>(null);
  const [visionDescription, setVisionDescription] = useState("");
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const [injectResult, setInjectResult] = useState<string>("");
  const [injectedSectionName, setInjectedSectionName] = useState<string>("");
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [activeGuideTab, setActiveGuideTab] = useState<string>("brand");

  const [colorMood, setColorMood] = useState("");
  const [colorStoreType, setColorStoreType] = useState("fashion");
  const [colorHarmony, setColorHarmony] = useState("complementary");

  const [faqInput, setFaqInput] = useState("");
  const [faqTone, setFaqTone] = useState("friendly");
  const [faqCount, setFaqCount] = useState("8");

  const [descTone, setDescTone] = useState("professional");
  const [descPersonality, setDescPersonality] = useState("");
  const [descSelectedProduct, setDescSelectedProduct] = useState("all");
  const [activeDescProductIdx, setActiveDescProductIdx] = useState(0);

  const [metaPageType, setMetaPageType] = useState("product");
  const [metaSelectedProduct, setMetaSelectedProduct] = useState("");
  const [metaFocusKeyword, setMetaFocusKeyword] = useState("");

  const [pushCampaignType, setPushCampaignType] = useState("flash_sale");
  const [pushProductName, setPushProductName] = useState("");
  const [pushDiscount, setPushDiscount] = useState("");
  const [pushTone, setPushTone] = useState("urgent");

  const loadExamplePrompt = (tabId: typeof activeTab) => {
    setShowGuideModal(false);
    setActiveTab(tabId);
    if (tabId === "liquid") {
      setLiquidPrompt("A split hero banner layout. On the left side, render a high-quality product cover image picker. On the right side, add a center-aligned text card with a light blue badge 'SUMMER SALE', a bold serif header 'Step Into Fresh Styles', a short description paragraph, and a pill-shaped button 'Shop Collection' that scale-transforms on mouse hover. Allow setting background colors and text colors dynamically.");
      setLiquidStyle("bold");
    } else if (tabId === "vision") {
      setVisionDescription("Replicate this visual block layout structure. Swap font families to a clean modern sans-serif like Outfit. Change background cards to light glassmorphic blur with white borders, and color primary tags yellow with black text. Maintain flex wrapping layout on smaller mobile viewports.");
    } else if (tabId === "copy") {
      setCopyContext("An artisanal brand selling hand-poured lavender and eucalyptus soy wax candles. We use only organic essential oils, wooden wicks, and recyclable amber glass jars. Good for relaxation, eco-friendly luxury.");
      setCopyType("headline");
    } else if (tabId === "colors") {
      setColorMood("Organic pastel sage and warm peach");
      setColorStoreType("beauty");
      setColorHarmony("analogous");
    } else if (tabId === "faq") {
      setFaqInput("A fast-shipping store selling premium wireless noise-canceling headphones. Ships in 2 days. 30-day money-back guarantee. Includes travel case and charging cables. 12-month warranty included.");
      setFaqTone("friendly");
      setFaqCount("6");
    } else if (tabId === "product_desc") {
      setDescPersonality("Sophisticated, clean, nature-inspired, organic luxury");
      setDescTone("luxury");
    } else if (tabId === "meta_tags") {
      setMetaFocusKeyword("handmade organic lavender soap bar");
      setMetaPageType("product");
    } else if (tabId === "push_notif") {
      setPushProductName("Premium Leather Boots");
      setPushDiscount("25% OFF");
      setPushCampaignType("flash_sale");
      setPushTone("exclusive");
    }
    showToast(`Loaded sample inputs for the ${tabId.replace("_", " ").toUpperCase()} tool!`);
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastProcessedDataRef = useRef<any>(null);

  // New state variables for 8 AI Studio features
  const [recommenderResult, setRecommenderResult] = useState<any>(null);
  const [colorPaletteResult, setColorPaletteResult] = useState<any>(null);
  const [faqResult, setFaqResult] = useState<any>(null);
  const [productDescResult, setProductDescResult] = useState<any>(null);
  const [metaTagsResult, setMetaTagsResult] = useState<any>(null);
  const [auditResult, setAuditResult] = useState<any>(null);
  const [pushNotifResult, setPushNotifResult] = useState<any>(null);
  const [pushSubscribed, setPushSubscribed] = useState(isPushSubscribed);

  // Sync state if prop changes (e.g. from revalidator/loader)
  useEffect(() => {
    setPushSubscribed(isPushSubscribed);
  }, [isPushSubscribed]);

  // Setup listener on mount
  useEffect(() => {
    // Also listen for postMessage from the push-subscribe popup
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "PRIME_SECTION_HUB_PUSH_SUBSCRIBED") {
        localStorage.setItem("prime-section-hub_push_subscribed", "true");
        setPushSubscribed(true);
        revalidator.revalidate();
      }
    };

    // Revalidate when user focuses back on the page
    const handleFocus = () => {
      revalidator.revalidate();
    };

    window.addEventListener("message", handleMessage);
    window.addEventListener("focus", handleFocus);
    return () => {
      window.removeEventListener("message", handleMessage);
      window.removeEventListener("focus", handleFocus);
    };
  }, [revalidator]);

  // --- HISTORY MANAGEMENT SYSTEM ---
  const [historyMap, setHistoryMap] = useState<Record<string, any[]>>({});

  useEffect(() => {
    try {
      const keys = [
        "brand", "recommender", "colors", "faq",
        "product_desc", "meta_tags", "audit", "push_notif",
        "liquid", "vision", "copy"
      ];
      const loaded: Record<string, any[]> = {};
      for (const key of keys) {
        const val = localStorage.getItem(`prime-section-hub_history_${key}`);
        loaded[key] = val ? JSON.parse(val) : [];
      }
      setHistoryMap(loaded);
    } catch (e) {}
  }, []);

  const saveToHistory = useCallback((tabId: string, label: string, data: any, inputs: Record<string, any>) => {
    if (!data) return;
    setHistoryMap(prev => {
      const list = prev[tabId] || [];
      const exists = list.some(item => JSON.stringify(item.data) === JSON.stringify(data));
      if (exists) return prev;

      const newEntry = {
        id: Date.now().toString(),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        label,
        data,
        inputs
      };
      const updated = [newEntry, ...list].slice(0, 15);
      localStorage.setItem(`prime-section-hub_history_${tabId}`, JSON.stringify(updated));
      return { ...prev, [tabId]: updated };
    });
  }, []);

  const clearHistory = useCallback((tabId: string) => {
    localStorage.removeItem(`prime-section-hub_history_${tabId}`);
    setHistoryMap(prev => ({ ...prev, [tabId]: [] }));
  }, []);

  const restoreHistoryEntry = useCallback((tabId: string, entry: any) => {
    const { data, inputs } = entry;
    if (tabId === "brand") {
      setBrandResult(data);
    } else if (tabId === "recommender") {
      setRecommenderResult(data);
    } else if (tabId === "colors") {
      setColorPaletteResult(data);
      if (inputs.colorMood !== undefined) setColorMood(inputs.colorMood);
      if (inputs.colorStoreType !== undefined) setColorStoreType(inputs.colorStoreType);
      if (inputs.colorHarmony !== undefined) setColorHarmony(inputs.colorHarmony);
    } else if (tabId === "faq") {
      setFaqResult(data);
      if (inputs.faqInput !== undefined) setFaqInput(inputs.faqInput);
      if (inputs.faqTone !== undefined) setFaqTone(inputs.faqTone);
      if (inputs.faqCount !== undefined) setFaqCount(inputs.faqCount);
    } else if (tabId === "product_desc") {
      setProductDescResult(data);
      if (inputs.descTone !== undefined) setDescTone(inputs.descTone);
      if (inputs.descPersonality !== undefined) setDescPersonality(inputs.descPersonality);
    } else if (tabId === "meta_tags") {
      setMetaTagsResult(data);
      if (inputs.metaPageType !== undefined) setMetaPageType(inputs.metaPageType);
      if (inputs.metaSelectedProduct !== undefined) setMetaSelectedProduct(inputs.metaSelectedProduct);
      if (inputs.metaFocusKeyword !== undefined) setMetaFocusKeyword(inputs.metaFocusKeyword);
    } else if (tabId === "audit") {
      setAuditResult(data);
    } else if (tabId === "push_notif") {
      setPushNotifResult(data);
      if (inputs.pushCampaignType !== undefined) setPushCampaignType(inputs.pushCampaignType);
      if (inputs.pushProductName !== undefined) setPushProductName(inputs.pushProductName);
      if (inputs.pushDiscount !== undefined) setPushDiscount(inputs.pushDiscount);
      if (inputs.pushTone !== undefined) setPushTone(inputs.pushTone);
    } else if (tabId === "liquid") {
      setGeneratedLiquid(data.generatedLiquid);
      if (inputs.liquidPrompt !== undefined) setLiquidPrompt(inputs.liquidPrompt);
      if (inputs.liquidStyle !== undefined) setLiquidStyle(inputs.liquidStyle);
    } else if (tabId === "vision") {
      setGeneratedLiquid(data.generatedLiquid);
      if (inputs.visionDescription !== undefined) setVisionDescription(inputs.visionDescription);
      if (inputs.uploadedImage !== undefined) setUploadedImage(inputs.uploadedImage);
    } else if (tabId === "copy") {
      setCopyVariations(data);
      if (inputs.copyContext !== undefined) setCopyContext(inputs.copyContext);
      if (inputs.copyType !== undefined) setCopyType(inputs.copyType);
    }
  }, []);

  // Listen to results to trigger history save
  useEffect(() => {
    if (brandResult) {
      saveToHistory("brand", "Shopify Store Brand Audit Scan", brandResult, {});
    }
  }, [brandResult, saveToHistory]);

  useEffect(() => {
    if (recommenderResult) {
      saveToHistory("recommender", "Store Theme Active Sections Audit Scan", recommenderResult, {});
    }
  }, [recommenderResult, saveToHistory]);

  useEffect(() => {
    if (colorPaletteResult) {
      saveToHistory("colors", `Mood: ${colorMood || "Default"} | Niche: ${colorStoreType} | Harmony: ${colorHarmony}`, colorPaletteResult, {
        colorMood, colorStoreType, colorHarmony
      });
    }
  }, [colorPaletteResult, saveToHistory]);

  useEffect(() => {
    if (faqResult && faqInput) {
      saveToHistory("faq", `Q&A: ${faqInput.substring(0, 20)}... | Tone: ${faqTone} | Count: ${faqCount}`, faqResult, {
        faqInput, faqTone, faqCount
      });
    }
  }, [faqResult, saveToHistory]);

  useEffect(() => {
    if (productDescResult) {
      saveToHistory("product_desc", `Desc Tone: ${descTone} | Personality: ${descPersonality || "Default"}`, productDescResult, {
        descTone, descPersonality
      });
    }
  }, [productDescResult, saveToHistory]);

  useEffect(() => {
    if (metaTagsResult) {
      saveToHistory("meta_tags", `SEO: ${metaPageType} | Focus: ${metaFocusKeyword || "General"}`, metaTagsResult, {
        metaPageType, metaSelectedProduct, metaFocusKeyword
      });
    }
  }, [metaTagsResult, saveToHistory]);

  useEffect(() => {
    if (auditResult) {
      saveToHistory("audit", "CRO audit: UX, Speed, and Trust Factors Scan", auditResult, {});
    }
  }, [auditResult, saveToHistory]);

  useEffect(() => {
    if (pushNotifResult && pushProductName) {
      saveToHistory("push_notif", `Push Campaign: ${pushCampaignType} | Prod: ${pushProductName} | Disc: ${pushDiscount}%`, pushNotifResult, {
        pushCampaignType, pushProductName, pushDiscount, pushTone
      });
    }
  }, [pushNotifResult, saveToHistory]);

  useEffect(() => {
    if (generatedLiquid) {
      if (activeTab === "liquid") {
        saveToHistory("liquid", `Liquid Code Req: ${liquidPrompt.substring(0, 20)}... | Style: ${liquidStyle}`, { generatedLiquid }, {
          liquidPrompt, liquidStyle
        });
      } else if (activeTab === "vision") {
        saveToHistory("vision", `Vision Screenshot Converter | Notes: ${visionDescription.substring(0, 20) || "None"}`, { generatedLiquid }, {
          visionDescription, uploadedImage
        });
      }
    }
  }, [generatedLiquid, saveToHistory]);

  useEffect(() => {
    if (copyVariations && copyVariations.length > 0) {
      saveToHistory("copy", `Copy: ${copyType} | Context: ${copyContext.substring(0, 20)}...`, copyVariations, {
        copyContext, copyType
      });
    }
  }, [copyVariations, saveToHistory]);




  const isLoading = fetcher.state !== "idle";

  const showToast = useCallback((msg: string, type: "success" | "error" = "success") => {
    // Toast disabled per user request
  }, []);

  // Process AI responses
  useEffect(() => {
    const d = fetcher.data as any;
    if (!d) return;
    if (lastProcessedDataRef.current === d) return;
    lastProcessedDataRef.current = d;

    if (!d.success && d.error) {
      console.error("AI Error:", d.error);
      alert("AI Error: " + d.error);
      showToast(d.error || t("ai_studio.toast_error"), "error");
      return;
    }
    if (d.sentCount !== undefined) {
      alert(` Broadcast complete! Sent to ${d.sentCount} active merchants.`);
      return;
    }
    if (d.data?.brandAnalysis) {
      setBrandResult(d.data);
      showToast(t("ai_studio.toast_brand_complete"));
    }
    if (d.data?.liquidCode) {
      setGeneratedLiquid(d.data.liquidCode);
      showToast(t("ai_studio.toast_section_generated"));
      setShowPreviewModal(true); // Auto popup preview modal on generation!
    }
    if (d.data?.variations) {
      setCopyVariations(d.data.variations);
      showToast(t("ai_studio.toast_copy_ready"));
      revalidator.revalidate();
    }
    if (d.deletedCopy) {
      showToast(t("ai_studio.toast_copy_deleted"));
      revalidator.revalidate();
    }
    if (d.data?.message) {
      setInjectResult(d.data.message);
      if (d.data?.sectionName) {
        setInjectedSectionName(d.data.sectionName);
      }
      setShowConfirmModal(false);
      showToast(t("ai_studio.toast_section_injected"));
      revalidator.revalidate();
    }
    if (d.deletedAISection) {
      showToast(t("ai_studio.toast_section_deleted"));
      revalidator.revalidate();
    }
    if (d.toggledAISection) {
      showToast(t("ai_studio.toast_install_updated"));
      revalidator.revalidate();
    }

    // Capture 8 new AI Studio responses
    if (d.data?.recommendations) {
      setRecommenderResult(d.data);
      showToast(t("ai_studio.toast_recommendations"));
    }
    if (d.data?.palette) {
      setColorPaletteResult(d.data.palette);
      showToast(t("ai_studio.toast_palette"));
    }
    if (d.data?.faqs) {
      setFaqResult(d.data);
      showToast(t("ai_studio.toast_faqs"));
    }
    if (d.data?.productDescriptions) {
      setProductDescResult(d.data.productDescriptions);
      setActiveDescProductIdx(0);
      showToast(t("ai_studio.toast_product_desc"));
    }
    if (d.data?.metaTags) {
      setMetaTagsResult(d.data.metaTags);
      showToast(t("ai_studio.toast_meta"));
    }
    if (d.data?.audit) {
      setAuditResult(d.data.audit);
      showToast(t("ai_studio.toast_audit"));
    }
    if (d.data?.notifications) {
      setPushNotifResult(d.data);
      showToast(t("ai_studio.toast_push"));
    }
  }, [fetcher.data, showToast, revalidator]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      const base64 = result.split(",")[1];
      setUploadedImage({ base64, mimeType: file.type, preview: result });
    };
    reader.readAsDataURL(file);
  };

  const runBrandScan = () => {
    fetcher.submit({ actionType: "brand_scan" }, { method: "POST", action: "/api/ai" });
  };

  const runLiquidGen = () => {
    if (!liquidPrompt.trim()) { showToast(t("ai_studio.toast_enter_description"), "error"); return; }
    setInjectedSectionName(""); // Reset for new generation
    fetcher.submit({ actionType: "generate_liquid", prompt: liquidPrompt, style: liquidStyle }, { method: "POST", action: "/api/ai" });
  };

  const runImageToLayout = () => {
    if (!uploadedImage) { showToast(t("ai_studio.toast_upload_image"), "error"); return; }
    setInjectedSectionName(""); // Reset for new generation
    fetcher.submit({ actionType: "image_to_layout", imageData: uploadedImage.base64, mimeType: uploadedImage.mimeType, userDescription: visionDescription }, { method: "POST", action: "/api/ai" });
  };

  const runCopyGen = () => {
    if (!copyContext.trim()) { showToast(t("ai_studio.toast_describe_product"), "error"); return; }
    fetcher.submit({ actionType: "generate_copy", context: copyContext, copyType }, { method: "POST", action: "/api/ai" });
  };

  const injectLiquid = () => {
    if (!generatedLiquid.trim()) { showToast(t("ai_studio.toast_no_code"), "error"); return; }
    const params: Record<string, string> = { actionType: "inject_liquid", liquidCode: generatedLiquid };
    if (injectedSectionName) {
      params.sectionName = injectedSectionName;
    }
    if (uploadedImage) {
      params.imageData = uploadedImage.base64;
      params.mimeType = uploadedImage.mimeType;
    }
    fetcher.submit(params, { method: "POST", action: "/api/ai" });
  };

  // Submit functions for 8 new AI Studio features
  const runRecommender = () => {
    const installedList = aiSections.map((s: any) => s.name).join(", ");
    fetcher.submit({ actionType: "recommend_sections", installedSections: installedList }, { method: "POST", action: "/api/ai" });
  };

  const runColorPalette = () => {
    fetcher.submit({
      actionType: "generate_color_palette",
      mood: colorMood,
      storeType: colorStoreType,
      harmony: colorHarmony
    }, { method: "POST", action: "/api/ai" });
  };

  const runFaqGen = () => {
    fetcher.submit({
      actionType: "generate_faq",
      userInput: faqInput,
      tone: faqTone,
      faqCount
    }, { method: "POST", action: "/api/ai" });
  };

  const runProductDesc = () => {
    fetcher.submit({
      actionType: "generate_product_descriptions",
      tone: descTone,
      brandPersonality: descPersonality,
      selectedProductId: descSelectedProduct
    }, { method: "POST", action: "/api/ai" });
  };

  const runMetaTags = () => {
    fetcher.submit({
      actionType: "generate_meta_tags",
      pageType: metaPageType,
      selectedProduct: metaSelectedProduct,
      focusKeyword: metaFocusKeyword
    }, { method: "POST", action: "/api/ai" });
  };

  const runStoreAudit = () => {
    const installedList = aiSections.map((s: any) => s.name).join(", ");
    fetcher.submit({
      actionType: "store_audit",
      installedSections: installedList,
      appPlan: plan || "free"
    }, { method: "POST", action: "/api/ai" });
  };

  const runPushNotif = () => {
    fetcher.submit({
      actionType: "generate_push_notifications",
      campaignType: pushCampaignType,
      productName: pushProductName,
      discount: pushDiscount,
      tone: pushTone
    }, { method: "POST", action: "/api/ai" });
  };

  const hasGrowthAccess = true;
  const tabDefs: { id: typeof activeTab; label: string; comingSoon?: boolean }[] = [
    { id: "brand", label: "Brand Scanner" },
    { id: "recommender", label: "Section Recommender" },
    { id: "product_desc", label: "Product Description" },
    { id: "faq", label: "FAQ Generator" },
    { id: "copy", label: "Copy AI" },
    { id: "colors", label: "Color Palette" },
    { id: "audit", label: "Store Audit" },
    { id: "meta_tags", label: "Meta Tags" },
    { id: "liquid", label: "Section Builder ✦ Soon", comingSoon: true },
    { id: "vision", label: "Vision AI ✦ Soon", comingSoon: true },
  ];


  const saveBarRef = useRef<any>(null);
  const isAiStudioDirty = (liquidPrompt || "").trim() !== "" || (faqInput || "").trim() !== "" || (copyContext || "").trim() !== "";

  useEffect(() => {
    const saveBar = saveBarRef.current;
    if (saveBar) {
      const onSaveEvent = (e: Event) => {
        e.preventDefault();
        if (activeTab === "liquid") runLiquidGen();
        else if (activeTab === "vision") runImageToLayout();
        else if (activeTab === "faq") runFaqGen();
        else if (activeTab === "copy") runCopyGen();
      };
      const onDiscardEvent = (e: Event) => {
        e.preventDefault();
        setLiquidPrompt("");
        setFaqInput("");
        setCopyContext("");
      };

      saveBar.addEventListener("submit", onSaveEvent);
      saveBar.addEventListener("discard", onDiscardEvent);

      return () => {
        saveBar.removeEventListener("submit", onSaveEvent);
        saveBar.removeEventListener("discard", onDiscardEvent);
      };
    }
  }, [isAiStudioDirty, activeTab, liquidPrompt, faqInput, copyContext]);

  return (
    <div className="ai-container-embed">
      {isAiStudioDirty && (
        // @ts-ignore
        <ui-save-bar ref={saveBarRef} id="ai-studio-save-bar">
          <button variant="primary" id="save-button">{t("ai_studio.generate_ai")}</button>
          <button id="discard-button">{t("ai_studio.clear_prompt")}</button>
        </ui-save-bar>
      )}

      {/* Code Preview Modal */}
      {showPreviewModal && (
        <div className="ai-modal-overlay" onClick={() => setShowPreviewModal(false)}>
          <div className="ai-modal" onClick={e => e.stopPropagation()}>
            <div className="ai-modal-header">
              <div className="ai-modal-title">{t("ai_studio.inspect_modal_title")}</div>
              <button className="ai-modal-close" onClick={() => setShowPreviewModal(false)}></button>
            </div>
            <div className="ai-modal-body">
              <p style={{ fontSize: "13.5px", color: "#555555", lineHeight: "1.5" }}>
                {t("ai_studio.code_instructions")}
              </p>
              <pre className="ai-code-block">{generatedLiquid}</pre>
            </div>
            <div className="ai-modal-footer">
              <button className="ai-modal-cancel" onClick={() => setShowPreviewModal(false)}>{t("common.close")}</button>
              <button
                className="ai-modal-confirm"
                onClick={() => {
                  navigator.clipboard.writeText(generatedLiquid);
                  showToast(t("ai_studio.toast_code_copied"));
                }}
              >
                 Copy Code
              </button>
              <button
                className="ai-modal-confirm"
                style={{ background: "linear-gradient(135deg, #18181b, #000000)" }}
                onClick={() => {
                  setShowPreviewModal(false);
                  setShowConfirmModal(true);
                }}
              >
                 Inject into Theme
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Theme Injection Confirmation Modal */}
      {showConfirmModal && (
        <div className="ai-modal-overlay" onClick={() => setShowConfirmModal(false)}>
          <div className="ai-modal" style={{ maxWidth: "480px" }} onClick={e => e.stopPropagation()}>
            <div className="ai-modal-header">
              <div className="ai-modal-title">
                {injectedSectionName ? " Section Already Injected" : " Confirm Theme Injection"}
              </div>
              <button className="ai-modal-close" onClick={() => setShowConfirmModal(false)}></button>
            </div>
            <div className="ai-modal-body">
              {injectedSectionName ? (
                <>
                  <p style={{ fontSize: "14px", color: "#b91c1c", fontWeight: "700", marginBottom: "8px" }}>
                    You have already injected this section as <code>{injectedSectionName}</code>.
                  </p>
                  <p style={{ fontSize: "13px", color: "#666666", lineHeight: "1.6" }}>
                    Injecting it again will update the existing file with your new changes. Do you want to proceed and overwrite it?
                  </p>
                </>
              ) : (
                <>
                  <p style={{ fontSize: "14px", color: "#111111", fontWeight: "700" }}>
                    Are you sure you want to add this section directly to your live Shopify theme?
                  </p>
                  <p style={{ fontSize: "13px", color: "#666666", lineHeight: "1.6" }}>
                    This will create a new file under the <code>sections/</code> folder of your active theme. It will immediately become available in your Theme Customizer list.
                  </p>
                </>
              )}
            </div>
            <div className="ai-modal-footer">
              <button className="ai-modal-cancel" onClick={() => setShowConfirmModal(false)}>Cancel</button>
              <button
                className="ai-modal-confirm"
                style={{ background: injectedSectionName ? "linear-gradient(135deg, #dc2626, #ef4444)" : undefined }}
                onClick={injectLiquid}
                disabled={isLoading}
              >
                {isLoading ? <><span className="ai-spin" /> Injecting...</> : injectedSectionName ? "Overwrite & Update" : "Inject Section"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Examples & Interactive Guide Modal */}
      {showGuideModal && (
        <div className="ai-guide-modal-overlay" onClick={() => setShowGuideModal(false)}>
          <div className="ai-guide-modal" onClick={e => e.stopPropagation()}>
            <div className="ai-guide-modal-header">
              <div className="ai-guide-modal-title">Prime Section Hub AI Studio Guide &amp; Examples</div>
              <button className="ai-modal-close" onClick={() => setShowGuideModal(false)}></button>
            </div>
            
            <div style={{ display: "flex", flexDirection: "row", padding: 0, overflow: "hidden", flex: 1 }}>
              {/* Sidebar Tabs */}
              <div className="ai-guide-sidebar">
                {[
                  { id: "brand", label: "Brand Scanner", icon: "" },
                  { id: "recommender", label: "Section Recommender", icon: "" },
                  { id: "product_desc", label: "Product Description", icon: "" },
                  { id: "faq", label: "FAQ Generator", icon: "" },
                  { id: "copy", label: "Copy AI", icon: "" },
                  { id: "colors", label: "Color Palette", icon: "" },
                  { id: "audit", label: "Store Audit", icon: "" },
                  { id: "meta_tags", label: "Meta Tags", icon: "" },
                  { id: "liquid", label: "Section Builder", icon: "" },
                  { id: "vision", label: "Vision AI", icon: "" },
                ].map((item) => {
                  const isActive = activeGuideTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveGuideTab(item.id)}
                      className={`ai-guide-sidebar-btn${isActive ? " active" : ""}`}
                    >
                      {item.icon ? <span style={{ fontSize: "16px" }}>{item.icon}</span> : null}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Main Content Pane */}
              <div className="ai-guide-content">
                {activeGuideTab === "brand" && (
                  <>
                    <h3 className="ai-guide-title-tag">Brand Scanner</h3>
                    <p className="ai-guide-desc">
                      Automatically queries your active Shopify theme files, CSS stylesheet variables, typography setup, and your top 3 best-selling products. It uses AI to assemble a detailed, custom brand profile.
                    </p>
                    <div className="ai-guide-card">
                      <div className="ai-guide-card-title">How it works</div>
                      <ul className="ai-guide-list">
                        <li>Loads store configuration values (`config/settings_data.json`) automatically.</li>
                        <li>Identifies your store's target audience and niche.</li>
                        <li>Generates copywriting advice, CSS custom property codes, and custom sections ideas to design next.</li>
                      </ul>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setShowGuideModal(false); setActiveTab("brand"); }}
                      className="ai-guide-try-btn"
                    >
                      Go to Brand Scanner
                    </button>
                  </>
                )}

                {activeGuideTab === "recommender" && (
                  <>
                    <h3 className="ai-guide-title-tag">Section Recommender</h3>
                    <p className="ai-guide-desc">
                      Scans your active storefront sections and cross-references them against CRO benchmarks for your specific industry to point out layout features you are missing.
                    </p>
                    <div className="ai-guide-card">
                      <div className="ai-guide-card-title">Expected Outputs</div>
                      <ul className="ai-guide-list">
                        <li>Identifies gaps in your landing page funnel structures.</li>
                        <li>Suggests customized, niche-appropriate section layouts.</li>
                        <li>Generates copy-paste descriptions you can immediately feed into the Section Builder.</li>
                      </ul>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setShowGuideModal(false); setActiveTab("recommender"); }}
                      className="ai-guide-try-btn"
                    >
                      Go to Section Recommender
                    </button>
                  </>
                )}

                {activeGuideTab === "colors" && (
                  <>
                    <h3 className="ai-guide-title-tag">Color Palette</h3>
                    <p className="ai-guide-desc">
                      Generate custom HSL colors matching accessibility contrast rules (WCAG guidelines). Enter your desired mood and store category to generate a cohesive design tokens palette.
                    </p>
                    <div className="ai-guide-example-box">
                      <div className="ai-guide-example-title">Example Settings</div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <div className="ai-guide-example-text"><strong>Brand Mood:</strong> "Pastel sage green and soft peach"</div>
                        <div className="ai-guide-example-text"><strong>Store Category:</strong> Beauty &amp; Cosmetics</div>
                        <div className="ai-guide-example-text"><strong>Harmony:</strong> Cohesive Analogous</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadExamplePrompt("colors")}
                      className="ai-guide-try-btn"
                    >
                      Load Color Example &amp; Try
                    </button>
                  </>
                )}

                {activeGuideTab === "faq" && (
                  <>
                    <h3 className="ai-guide-title-tag">FAQ Generator</h3>
                    <p className="ai-guide-desc">
                      Avoid customer support tickets. Generate frequently asked questions with details about shipping times, product features, and return policies.
                    </p>
                    <div className="ai-guide-example-box">
                      <div className="ai-guide-example-title">Example Input Context</div>
                      <div className="ai-guide-example-text">
                        "Selling high-end noise-canceling headphones. Ships in 2 days. 30-day money-back guarantee. Includes travel case and charging cables. 12-month warranty included."
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadExamplePrompt("faq")}
                      className="ai-guide-try-btn"
                    >
                      Load FAQ Example &amp; Try
                    </button>
                  </>
                )}

                {activeGuideTab === "product_desc" && (
                  <>
                    <h3 className="ai-guide-title-tag">Product Description</h3>
                    <p className="ai-guide-desc">
                      Transform generic details into high-converting descriptions. Select any product from your store and generate benefit-focused copy with SEO keyword tags.
                    </p>
                    <div className="ai-guide-example-box">
                      <div className="ai-guide-example-title">Example Setup</div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <div className="ai-guide-example-text"><strong>Personality:</strong> "Sophisticated, organic, sustainable luxury"</div>
                        <div className="ai-guide-example-text"><strong>Tone:</strong> Luxury</div>
                        <div className="ai-guide-example-text"><strong>Benefit:</strong> Generates short pitch hook, feature list, and tags syncing back to Shopify.</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadExamplePrompt("product_desc")}
                      className="ai-guide-try-btn"
                    >
                      Load Description Example &amp; Try
                    </button>
                  </>
                )}

                {activeGuideTab === "meta_tags" && (
                  <>
                    <h3 className="ai-guide-title-tag">Meta Tags</h3>
                    <p className="ai-guide-desc">
                      Optimize how your store looks on Google search results. Keep titles under 60 characters and descriptions under 160 characters automatically to prevent Google truncation.
                    </p>
                    <div className="ai-guide-example-box">
                      <div className="ai-guide-example-title">Example Input</div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <div className="ai-guide-example-text"><strong>Focus Keyword:</strong> "handmade organic lavender soap bar"</div>
                        <div className="ai-guide-example-text"><strong>Page Type:</strong> Product page</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadExamplePrompt("meta_tags")}
                      className="ai-guide-try-btn"
                    >
                      Load SEO Example &amp; Try
                    </button>
                  </>
                )}

                {activeGuideTab === "audit" && (
                  <>
                    <h3 className="ai-guide-title-tag">Store Audit</h3>
                    <p className="ai-guide-desc">
                      Run a simulated Conversion Rate Optimization (CRO) audit of your shop configurations. Evaluates page layout structure, speed bottlenecks, and trust factors.
                    </p>
                    <div className="ai-guide-card">
                      <div className="ai-guide-card-title">CRO Checklists &amp; Outputs</div>
                      <ul className="ai-guide-list">
                        <li>CRO health score out of 100.</li>
                        <li>Detailed checklist covering trust, speed, product bundling layout structures.</li>
                        <li>Corrective action plans tailored to your store setup.</li>
                      </ul>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setShowGuideModal(false); setActiveTab("audit"); }}
                      className="ai-guide-try-btn"
                    >
                      Go to Store Audit
                    </button>
                  </>
                )}

                {activeGuideTab === "push_notif" && isAdmin && (
                  <>
                    <h3 className="ai-guide-title-tag">Push Notification</h3>
                    <p className="ai-guide-desc">
                      Create time-limited campaign notifications. Adheres strictly to push notification lengths (Title max 35 characters, Body max 75 characters).
                    </p>
                    <div className="ai-guide-example-box">
                      <div className="ai-guide-example-title">Example Inputs</div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <div className="ai-guide-example-text"><strong>Campaign:</strong> Flash Sale</div>
                        <div className="ai-guide-example-text"><strong>Product:</strong> Premium Leather Boots</div>
                        <div className="ai-guide-example-text"><strong>Discount:</strong> 25% OFF</div>
                        <div className="ai-guide-example-text"><strong>Tone:</strong> Exclusive</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadExamplePrompt("push_notif")}
                      className="ai-guide-try-btn"
                    >
                      Load Push Example &amp; Try
                    </button>
                  </>
                )}

                {activeGuideTab === "liquid" && (
                  <>
                    <h3 className="ai-guide-title-tag">Section Builder</h3>
                    <p className="ai-guide-desc">
                      Type a description of any custom layout, choose a style, and build complete responsive Liquid blocks that inject directly into your Shopify theme editor.
                    </p>
                    <div className="ai-guide-example-box">
                      <div className="ai-guide-example-title">Recommended Sample Prompt</div>
                      <div className="ai-guide-example-text">
                        "A split hero banner layout. On the left side, render a high-quality product cover image picker. On the right side, add a center-aligned text card with a light blue badge 'SUMMER SALE', a bold serif header 'Step Into Fresh Styles', a short description paragraph, and a pill-shaped button 'Shop Collection' that scale-transforms on mouse hover. Allow setting background colors and text colors dynamically."
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadExamplePrompt("liquid")}
                      className="ai-guide-try-btn"
                    >
                      Load Builder Example &amp; Try
                    </button>
                  </>
                )}

                {activeGuideTab === "vision" && (
                  <>
                    <h3 className="ai-guide-title-tag">Vision AI</h3>
                    <p className="ai-guide-desc">
                      Upload any image or screenshot of a webpage layout, specify custom changes (like dark mode, colors, sizing), and let the vision engine write identical Liquid code.
                    </p>
                    <div className="ai-guide-example-box">
                      <div className="ai-guide-example-title">Sample Custom Instructions</div>
                      <div className="ai-guide-example-text">
                        "Replicate this visual block layout structure. Swap font families to a clean modern sans-serif like Outfit. Change background cards to light glassmorphic blur with white borders, and color primary tags yellow with black text. Maintain flex wrapping layout on smaller mobile viewports."
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadExamplePrompt("vision")}
                      className="ai-guide-try-btn"
                    >
                      Load Vision Example &amp; Try
                    </button>
                  </>
                )}

                {activeGuideTab === "copy" && (
                  <>
                    <h3 className="ai-guide-title-tag">Copy AI</h3>
                    <p className="ai-guide-desc">
                      Generate high-converting advertising texts, headline copy, or button phrases. Returns 3 tone-varied variations (Friendly, Bold, Luxury) that you can immediately copy.
                    </p>
                    <div className="ai-guide-example-box">
                      <div className="ai-guide-example-title">Sample Description Context</div>
                      <div className="ai-guide-example-text">
                        "An artisanal brand selling hand-poured lavender and eucalyptus soy wax candles. We use only organic essential oils, wooden wicks, and recyclable amber glass jars. Good for relaxation, eco-friendly luxury."
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadExamplePrompt("copy")}
                      className="ai-guide-try-btn"
                    >
                      Load Copy Example &amp; Try
                    </button>
                  </>
                )}
              </div>
            </div>
            
            <div className="ai-modal-footer" style={{ flexShrink: 0 }}>
              <button className="ai-modal-cancel" onClick={() => setShowGuideModal(false)}>Close Guide</button>
            </div>
          </div>
        </div>
      )}

      {/* Main Page Layout */}
      <Page fullWidth>
        <div className="ai-header-bar">
          <div className="ai-header-left">
            <h1 className="ai-page-title">{t("ai_studio.title")}</h1>
            <p className="ai-page-subtitle">{t("ai_studio.subtitle")}</p>
          </div>
          <div className="ai-header-right" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <LanguageSwitcher compact />
            <button
              type="button"
              className="ai-header-btn ai-header-btn--black"
              onClick={() => {
                window.open(
                  `/push-subscribe?shop=${encodeURIComponent(shop)}`,
                  "PushSubscribe",
                  "width=480,height=600,left=250,top=120"
                );
              }}
            >
              <img
                src={notificationPng}
                alt=""
                className="ai-header-btn-img"
              />
              <span>Alerts</span>
            </button>
            <button
              type="button"
              className="ai-header-btn ai-header-btn--black"
              onClick={() => setShowGuideModal(true)}
            >
              Examples &amp; Guide
            </button>
          </div>
        </div>

        <div className="ai-tabs-wrap">
          {tabDefs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`ai-tab-pill${activeTab === t.id ? " active" : ""}`}
              onClick={() => setActiveTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="ai-content">
        {/* Past Generations History Dropdown */}
        {activeTab !== "manage" && historyMap[activeTab] && historyMap[activeTab].length > 0 && (
          <div className="ai-history-bar" style={{ display: "flex", gap: "10px", alignItems: "center", background: "#f4f4f5", border: "1.5px solid #d4d4d8", borderRadius: "12px", padding: "10px 16px", marginBottom: "20px" }}>
            <span style={{ fontSize: "14px" }}></span>
            <span style={{ fontSize: "13px", fontWeight: "700", color: "#0f5132" }}>Past Generations History:</span>
            <select
              style={{ flex: 1, padding: "8px 12px", borderRadius: "10px", border: "1.5px solid #cbd5e1", fontSize: "13px", background: "#fff", outline: "none", color: "#111111" }}
              onChange={(e) => {
                const selectedId = e.target.value;
                if (!selectedId) return;
                const entry = historyMap[activeTab].find(item => item.id === selectedId);
                if (entry) {
                  restoreHistoryEntry(activeTab, entry);
                }
              }}
              defaultValue=""
            >
              <option value="">-- Load a past generation --</option>
              {historyMap[activeTab].map((item: any) => (
                <option key={item.id} value={item.id}>
                  [{item.timestamp}] {item.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="ai-copy-btn"
              style={{ color: "#dc2626", borderColor: "#fca5a5" }}
              onClick={() => {
                if (confirm("Clear history for this tab?")) {
                  clearHistory(activeTab);
                }
              }}
            >
              Clear
            </button>
          </div>
        )}
        {activeTab === "brand" && (
          <BrandScannerPanel
            brandResult={brandResult}
            isLoading={isLoading}
            runBrandScan={runBrandScan}
            setLiquidPrompt={setLiquidPrompt}
            setActiveTab={setActiveTab}
            showToast={showToast}
          />
        )}
        {activeTab === "recommender" && (
          <SectionRecommenderPanel
            recommenderResult={recommenderResult}
            isLoading={isLoading}
            runRecommender={runRecommender}
            setLiquidPrompt={setLiquidPrompt}
            setActiveTab={setActiveTab}
            showToast={showToast}
          />
        )}
        {activeTab === "colors" && (
          <ColorPalettePanel
            hasGrowthAccess={hasGrowthAccess}
            navigate={navigate}
            colorPaletteResult={colorPaletteResult}
            isLoading={isLoading}
            runColorPalette={runColorPalette}
            colorMood={colorMood}
            setColorMood={setColorMood}
            colorStoreType={colorStoreType}
            setColorStoreType={setColorStoreType}
            colorHarmony={colorHarmony}
            setColorHarmony={setColorHarmony}
            setLiquidPrompt={setLiquidPrompt}
            setActiveTab={setActiveTab}
            showToast={showToast}
          />
        )}
        {activeTab === "faq" && (
          <FaqPanel
            faqResult={faqResult}
            isLoading={isLoading}
            runFaqGen={runFaqGen}
            faqInput={faqInput}
            setFaqInput={setFaqInput}
            faqTone={faqTone}
            setFaqTone={setFaqTone}
            faqCount={faqCount}
            setFaqCount={setFaqCount}
            setLiquidPrompt={setLiquidPrompt}
            setActiveTab={setActiveTab}
            showToast={showToast}
          />
        )}
        {activeTab === "product_desc" && (
          <ProductDescPanel
            productDescResult={productDescResult}
            isLoading={isLoading}
            runProductDesc={runProductDesc}
            descTone={descTone}
            setDescTone={setDescTone}
            descPersonality={descPersonality}
            setDescPersonality={setDescPersonality}
            activeDescProductIdx={activeDescProductIdx}
            setActiveDescProductIdx={setActiveDescProductIdx}
            showToast={showToast}
            storeProducts={storeProducts}
            descSelectedProduct={descSelectedProduct}
            setDescSelectedProduct={setDescSelectedProduct}
          />
        )}
        {activeTab === "meta_tags" && (
          <MetaTagsPanel
            metaTagsResult={metaTagsResult}
            isLoading={isLoading}
            runMetaTags={runMetaTags}
            metaPageType={metaPageType}
            setMetaPageType={setMetaPageType}
            metaFocusKeyword={metaFocusKeyword}
            setMetaFocusKeyword={setMetaFocusKeyword}
            metaSelectedProduct={metaSelectedProduct}
            setMetaSelectedProduct={setMetaSelectedProduct}
            showToast={showToast}
            storeProducts={storeProducts}
          />
        )}
        {activeTab === "audit" && (
          <StoreAuditPanel
            auditResult={auditResult}
            isLoading={isLoading}
            runStoreAudit={runStoreAudit}
            showToast={showToast}
          />
        )}
        {activeTab === "push_notif" && isAdmin && (
          <PushNotificationsPanel
            pushNotifResult={pushNotifResult}
            isLoading={isLoading}
            runPushNotif={runPushNotif}
            pushCampaignType={pushCampaignType}
            setPushCampaignType={setPushCampaignType}
            pushDiscount={pushDiscount}
            setPushDiscount={setPushDiscount}
            pushProductName={pushProductName}
            setPushProductName={setPushProductName}
            pushTone={pushTone}
            setPushTone={setPushTone}
            showToast={showToast}
          />
        )}
        {activeTab === "liquid" && (
          <SectionBuilderPanel
            hasGrowthAccess={hasGrowthAccess}
            isLoading={isLoading}
            activeTab={activeTab}
            liquidPrompt={liquidPrompt}
            setLiquidPrompt={setLiquidPrompt}
            liquidStyle={liquidStyle}
            setLiquidStyle={setLiquidStyle}
            runLiquidGen={runLiquidGen}
            generatedLiquid={generatedLiquid}
            setGeneratedLiquid={setGeneratedLiquid}
            setInjectedSectionName={setInjectedSectionName}
            setShowPreviewModal={setShowPreviewModal}
            setShowConfirmModal={setShowConfirmModal}
            injectResult={injectResult}
            aiSections={aiSections}
            navigate={navigate}
            showToast={showToast}
            fetcher={fetcher}
          />
        )}
        {activeTab === "vision" && (
          <VisionAiPanel
            hasGrowthAccess={hasGrowthAccess}
            isLoading={isLoading}
            activeTab={activeTab}
            uploadedImage={uploadedImage}
            handleImageUpload={handleImageUpload}
            fileInputRef={fileInputRef}
            visionDescription={visionDescription}
            setVisionDescription={setVisionDescription}
            runImageToLayout={runImageToLayout}
            generatedLiquid={generatedLiquid}
            setGeneratedLiquid={setGeneratedLiquid}
            setInjectedSectionName={setInjectedSectionName}
            setShowPreviewModal={setShowPreviewModal}
            setShowConfirmModal={setShowConfirmModal}
            injectResult={injectResult}
            aiSections={aiSections}
            navigate={navigate}
            showToast={showToast}
            fetcher={fetcher}
          />
        )}
        {activeTab === "copy" && (
          <CopyAiPanel
            copyContext={copyContext}
            setCopyContext={setCopyContext}
            copyType={copyType}
            setCopyType={setCopyType}
            runCopyGen={runCopyGen}
            isLoading={isLoading}
            copyVariations={copyVariations}
            generatedCopies={generatedCopies}
            showToast={showToast}
            fetcher={fetcher}
          />
        )}
        {activeTab === "manage" && (
          <InjectedSectionsPanel
            totalSizeKB={totalSizeKB}
            userAiSections={userAiSections}
            isLoading={isLoading}
            setGeneratedLiquid={setGeneratedLiquid}
            setInjectedSectionName={setInjectedSectionName}
            setShowPreviewModal={setShowPreviewModal}
            fetcher={fetcher}
          />
        )}


          </div>
      </Page>
    </div>
  );
}


export default function AIStudioPage() {
  const { shop, plan, aiSections, totalSizeKB, generatedCopies, storeProducts, isPushSubscribed, latestBroadcast, isAdmin, serverError } = useLoaderData<typeof loader>();
  const navigate = useNavigate();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);


  if (serverError) {
    return (
      <div style={{ padding: 40, color: "red", background: "#fee2e2", fontFamily: "monospace", minHeight: "100vh" }}>
        <h1 style={{ fontSize: 24, marginBottom: 16 }}>Loader Critical Error:</h1>
        <p><b>Message:</b> {serverError.message}</p>
        <pre style={{ marginTop: 16, background: "#ef4444", color: "#fff", padding: 16, borderRadius: 8, overflow: "auto" }}>
          {serverError.stack}
        </pre>
      </div>
    );
  }

  return (
    <div className="bq">
      <style dangerouslySetInnerHTML={{ __html: S }} />

      <div className="bq-body">
        <AIStudioSection plan={plan} shop={shop} aiSections={aiSections || []} totalSizeKB={totalSizeKB || 0} generatedCopies={generatedCopies || []} navigate={navigate} storeProducts={storeProducts || []} isPushSubscribed={isPushSubscribed} latestBroadcast={latestBroadcast} isAdmin={isAdmin} />

        {/* CUSTOMER REVIEWS */}
        <div className="bq-section-title"> What merchants are saying</div>
        <div className="bq-reviews">
          <GlowCard cls="bq-review">
            <div className="bq-review-stars">{"".repeat(5)}</div>
            <div className="bq-review-text">"The AI Section Builder created a custom FAQ section for my store in 10 seconds. Saved me hours of coding!"</div>
            <div className="bq-review-author">priyanshi.</div>
            <div className="bq-review-role">Fashion Store · 2,400+ orders/month</div>
          </GlowCard>
          <GlowCard cls="bq-review">
            <div className="bq-review-stars">{"".repeat(5)}</div>
            <div className="bq-review-text">"I used the Brand Scanner and Color Palette tools to redesign my product page colors. Conversion rate grew by 15%!"</div>
            <div className="bq-review-author">Mitul Zalavadiya.</div>
            <div className="bq-review-role">Electronics Store · 1,800+ orders/month</div>
          </GlowCard>
          <GlowCard cls="bq-review">
            <div className="bq-review-stars">{"".repeat(5)}</div>
            <div className="bq-review-text">"The Vision AI layout generator is magical. I uploaded a screenshot of a design I liked, and it built the Liquid code perfectly."</div>
            <div className="bq-review-author">shrushti s.</div>
            <div className="bq-review-role">Beauty Brand · 900+ orders/month</div>
          </GlowCard>
        </div>
      </div>
    </div>
  );
}

const S = `
/* Guide Modal Premium styling */
.ai-guide-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  z-index: 99999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  animation: fi 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.ai-guide-modal {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 24px;
  border: 1px solid rgba(24, 24, 27, 0.08);
  width: 100%;
  max-width: 900px;
  height: 85vh;
  box-shadow: 0 40px 100px -20px rgba(15, 23, 42, 0.25), 0 0 0 1px rgba(15, 23, 42, 0.03);
  display: flex;
  flex-direction: column;
  animation: fu 0.4s cubic-bezier(0.16, 1, 0.3, 1);
  overflow: hidden;
}

.ai-guide-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 28px;
  border-bottom: 1px solid rgba(228, 228, 231, 0.8);
  background: #fafafa;
}

.ai-guide-modal-title {
  font-family: 'Outfit', sans-serif;
  font-size: 19px;
  font-weight: 900;
  letter-spacing: -0.5px;
  background: linear-gradient(135deg, #111111, #18181b);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.ai-guide-sidebar {
  width: 240px;
  background: linear-gradient(180deg, #f8fafc, #f1f5f9);
  border-right: 1px solid rgba(228, 228, 231, 0.8);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  padding: 16px 12px;
  gap: 6px;
}

.ai-guide-sidebar-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 14px;
  border-radius: 12px;
  border: none;
  background: transparent;
  color: #4b5563;
  cursor: pointer;
  font-weight: 600;
  font-size: 13px;
  text-align: left;
  transition: all 0.2s ease;
}

.ai-guide-sidebar-btn:hover {
  background: rgba(226, 232, 240, 0.8);
  color: #0f172a;
}

.ai-guide-sidebar-btn.active {
  background: linear-gradient(135deg, #1e293b, #0f172a) !important;
  color: #ffffff !important;
  box-shadow: 0 8px 16px -4px rgba(15, 23, 42, 0.2);
}

.ai-guide-content {
  flex: 1;
  padding: 32px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
  background: #ffffff;
}

.ai-guide-title-tag {
  font-family: 'Outfit', sans-serif;
  font-size: 22px;
  font-weight: 900;
  color: #0f172a;
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  letter-spacing: -0.5px;
}

.ai-guide-desc {
  font-size: 14px;
  color: #475569;
  line-height: 1.7;
  margin: 0;
}

.ai-guide-card {
  background: #f8fafc;
  border: 1px solid rgba(226, 232, 240, 0.8);
  border-radius: 16px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ai-guide-card-title {
  font-size: 12px;
  font-weight: 800;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.8px;
}

.ai-guide-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding-left: 20px;
  font-size: 13.5px;
  color: #334155;
  line-height: 1.6;
}

.ai-guide-example-box {
  background: #fafafa;
  border: 1px solid #e4e4e7;
  border-radius: 16px;
  padding: 20px;
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ai-guide-example-title {
  font-size: 12px;
  font-weight: 800;
  color: #18181b;
  text-transform: uppercase;
  letter-spacing: 0.8px;
}

.ai-guide-example-text {
  font-size: 13.5px;
  color: #18181b;
  line-height: 1.65;
  font-style: italic;
  margin: 0;
  padding-left: 12px;
  border-left: 3px solid #18181b;
}

.ai-guide-try-btn {
  background: linear-gradient(135deg, #18181b, #000000);
  color: #ffffff;
  border: none;
  border-radius: 14px;
  padding: 14px 28px;
  font-weight: 700;
  font-size: 14px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-shadow: 0 8px 24px -6px rgba(0, 0, 0, 0.2);
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  width: 100%;
}

.ai-guide-try-btn:hover {
  background: #000000;
  transform: translateY(-2px);
  box-shadow: 0 12px 28px -4px rgba(0, 0, 0, 0.3);
}

.ai-guide-try-btn:active {
  transform: translateY(0);
}



@keyframes fu{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
@keyframes fi{from{opacity:0}to{opacity:1}}
@keyframes fl{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes sh{0%{background-position:-200% 0}100%{background-position:200% 0}}
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
body{margin:0}
.bq{background:#f8fafc;padding-bottom:60px;min-height:100vh;color:#1e293b}

.bq-top{background:#fff;border-bottom:2px solid #e2e8f0;padding:22px 28px;display:flex;align-items:center;justify-content:space-between;animation:fi 0.4s ease;flex-wrap:wrap;gap:16px}
.bq-top-l{display:flex;align-items:center;gap:14px}
.bq-top-ico{width:50px;height:50px;background:linear-gradient(135deg,#e2e8f0,#cbd5e1);border-radius:14px;display:flex;align-items:center;justify-content:center;animation:fl 3s ease-in-out infinite;flex-shrink:0}
.bq-top-ico img{width:26px;height:26px;opacity:.7}
.bq-top-h{font-size:21px;font-weight:800;color:#0f172a;letter-spacing:-.3px}
.bq-top-s{font-size:13px;color:#64748b;margin-top:2px}
.bq-top-s b{color:#0f172a;font-weight:700}
.bq-plus{display:flex;align-items:center;gap:8px;padding:10px 20px;border:2px solid #e2e8f0;border-radius:12px;background:#fff;font-size:13px;font-weight:700;color:#0f172a;cursor:pointer;transition:all .25s}
.bq-plus:hover{background:#f1f5f9;transform:translateY(-2px);box-shadow:0 6px 16px rgba(0,0,0,.08)}
.bq-plus img{width:16px;height:16px;opacity:.7}

.bq-body{padding:24px 28px;max-width:1350px;margin:0 auto}

.gc{position:relative;overflow:hidden;background:#fff;border:1px solid #e2e8f0;border-radius:20px;transition:border-color .3s,box-shadow .3s,transform .3s;box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05);}
.gc:hover{border-color:#cbd5e1;box-shadow:0 12px 24px -10px rgba(0,0,0,.08);transform:translateY(-3px)}
.gc-spot{position:absolute;width:280px;height:280px;border-radius:50%;background:radial-gradient(circle,rgba(99,102,241,.08) 0%,transparent 70%);transform:translate(-50%,-50%);pointer-events:none;opacity:0;transition:opacity .3s}


.bq-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:18px;animation:fu .5s ease .05s both}
.bq-stat{padding:20px 18px;text-align:center}
.bq-stat-icon-wrap{width:44px;height:44px;background:#f4f4f5;border-radius:12px;display:flex;align-items:center;justify-content:center;margin:0 auto 10px;transition:all .3s}
.bq-stat:hover .bq-stat-icon-wrap{background:#d4d4d8;transform:scale(1.1) rotate(6deg)}
.bq-stat-svg{width:22px;height:22px;opacity:.75}
.bq-stat-n{font-size:32px;font-weight:800;color:#000000;margin-bottom:2px;line-height:1}
.bq-stat-l{font-size:11px;color:#666666;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;margin-top:4px}
.bq-stat-hint{font-size:11px;color:#aaa;margin-top:4px}

.bq-hero{padding:52px 28px;text-align:center;margin-bottom:16px;animation:fu .5s ease .1s both}
.bq-hero-bg{position:absolute;inset:0;background:radial-gradient(ellipse at 15% 85%,rgba(0,0,0,.07) 0%,transparent 55%),radial-gradient(ellipse at 85% 15%,rgba(0,0,0,.05) 0%,transparent 50%);pointer-events:none}
.bq-hero-ico{width:200px;height:200px;margin:0 auto 22px;display:flex;align-items:center;justify-content:center}
.bq-hero-h{font-size:21px;font-weight:800;color:#111111;margin-bottom:10px}
.bq-hero-p{font-size:14px;color:#555555;line-height:1.7;margin-bottom:30px}
.bq-btn{display:inline-flex;align-items:center;gap:10px;background:linear-gradient(135deg,#000000,#222222);color:#fff;border:none;border-radius:12px;padding:14px 32px;font-size:15px;font-weight:800;cursor:pointer;transition:all .3s;position:relative;overflow:hidden}
.bq-btn::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.18),transparent);background-size:200% 100%;animation:sh 2.5s infinite}
.bq-btn:hover{transform:translateY(-2px);box-shadow:0 10px 28px rgba(0,0,0,.35)}
.bq-btn img{width:18px;height:18px;filter:brightness(0) invert(1)}
.bq-trial{font-size:12.5px;color:#666666;margin-top:14px;display:flex;align-items:center;justify-content:center;gap:6px}
.bq-trial img{width:13px;height:13px;opacity:.6}

/* BUNDLES GRID */
.bq-bundles-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;margin-bottom:20px;animation:fu .5s ease .1s both}
.bq-bundle-card{padding:18px}
.bq-bundle-header{display:flex;align-items:center;gap:12px;margin-bottom:12px}
.bq-bundle-img{width:48px;height:48px;border-radius:10px;object-fit:cover;border:1px solid #e4e4e7;flex-shrink:0}
.bq-bundle-info{flex:1}
.bq-bundle-title{font-size:14px;font-weight:700;color:#111111}
.bq-bundle-product{font-size:12px;color:#666666;margin-top:2px}
.bq-bundle-status{font-size:11px;font-weight:700;padding:3px 10px;border-radius:999px;background:#f0ede8;color:#888}
.bq-bundle-status.active{background:#f4f4f5;color:#222222}
.bq-tiers-row{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}
.bq-tier-chip{display:flex;align-items:center;gap:4px;background:#fafafa;border:1px solid #d4d4d8;border-radius:8px;padding:4px 10px}
.bq-tier-chip-qty{font-size:12px;font-weight:700;color:#111111}
.bq-tier-chip-disc{font-size:11px;color:#000000;font-weight:600}
.bq-bundle-actions{display:flex;gap:8px}

.bq-add-card{cursor:pointer;min-height:140px;display:flex;align-items:center;justify-content:center;border:2px dashed #d4d4d8 !important;background:rgba(244,244,245,0.4) !important}
.bq-add-card:hover{background:rgba(244,244,245,0.8) !important;border-color:#000000 !important}
.bq-add-card-inner{display:flex;flex-direction:column;align-items:center;gap:8px;color:#000000;font-size:13px;font-weight:600}
.bq-add-plus{font-size:32px;font-weight:300;line-height:1}

.bq-act{display:flex;align-items:center;gap:6px;padding:7px 12px;border:1.5px solid #e4e4e7;border-radius:8px;background:#fff;font-size:12px;font-weight:600;color:#444;cursor:pointer;white-space:nowrap;transition:all .2s}
.bq-act:hover{border-color:#000000;color:#000000}
.bq-act:disabled{opacity:0.5;cursor:not-allowed}
.bq-act--danger{color:#dc2626;border-color:#fecaca}
.bq-act--danger:hover{background:#fef2f2;border-color:#ef4444}

.bq-feats{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:16px}
.bq-feat{padding:22px 18px;animation:fu .5s ease both}
.bq-feat:nth-child(1){animation-delay:.35s}
.bq-feat:nth-child(2){animation-delay:.45s}
.bq-feat:nth-child(3){animation-delay:.55s}
.bq-feat-ico{width:42px;height:42px;background:#f4f4f5;border-radius:11px;display:flex;align-items:center;justify-content:center;margin-bottom:13px;transition:all .3s}
.bq-feat:hover .bq-feat-ico{background:#d4d4d8;transform:scale(1.15) rotate(-6deg)}
.bq-feat-ico img{width:21px;height:21px;opacity:.7}
.bq-feat-h{font-size:14px;font-weight:700;color:#111111;margin-bottom:6px}
.bq-feat-p{font-size:12.5px;color:#666666;line-height:1.6}
.bq-feat-bar{height:3px;background:linear-gradient(90deg,#000000,#3f3f46);border-radius:2px;margin-top:14px;width:0;transition:width .7s ease}
.bq-feat:hover .bq-feat-bar{width:100%}

/* SECTION TITLE */
.bq-section-title{font-size:16px;font-weight:800;color:#111111;margin:24px 0 12px;display:flex;align-items:center;gap:8px}

/* HOW IT WORKS */
.bq-how{background:#fff;border:1.5px solid #e4e4e7;border-radius:16px;padding:22px 24px;margin-bottom:18px;animation:fu .5s ease .15s both}
.bq-how-title{font-size:15px;font-weight:800;color:#111111;margin-bottom:16px}
.bq-how-steps{display:flex;align-items:flex-start;gap:12px}
.bq-how-step{flex:1;display:flex;gap:12px;align-items:flex-start}
.bq-how-num{width:28px;height:28px;background:linear-gradient(135deg,#000000,#222222);color:#fff;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;flex-shrink:0;margin-top:2px}
.bq-how-body{}
.bq-how-h{font-size:13px;font-weight:700;color:#111111;margin-bottom:4px}
.bq-how-p{font-size:12px;color:#666666;line-height:1.6}
.bq-how-arrow{font-size:20px;color:#d4d4d8;flex-shrink:0;margin-top:6px;font-weight:300}

/* REVIEWS */
.bq-reviews{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:20px}
.bq-review{padding:20px;animation:fu .5s ease both}
.bq-review-stars{font-size:14px;margin-bottom:10px}
.bq-review-text{font-size:13px;color:#444444;line-height:1.6;margin-bottom:12px;font-style:italic}
.bq-review-author{font-size:13px;font-weight:700;color:#111111}
.bq-review-role{font-size:11px;color:#666666;margin-top:2px}

/* TIPS */
.bq-tips{display:flex;flex-direction:column;gap:10px;margin-bottom:20px}
.bq-tip{background:#fff;border:1.5px solid #e4e4e7;border-radius:12px;padding:14px 18px;display:flex;align-items:flex-start;gap:12px;font-size:13px;color:#444444;line-height:1.6;transition:border-color .2s,box-shadow .2s}
.bq-tip:hover{border-color:#d4d4d8;box-shadow:0 4px 12px rgba(0,0,0,.08)}
.bq-tip-icon{font-size:20px;flex-shrink:0;margin-top:1px}
.bq-tip b{color:#111111}

/* MODAL */
.bq-modal-overlay{position:fixed;inset:0;background:rgba(0,0,0,0.5);backdrop-filter:blur(6px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;animation:fi 0.2s ease}
.bq-modal{background:#fff;border-radius:20px;width:100%;max-width:560px;max-height:90vh;overflow-y:auto;box-shadow:0 24px 64px rgba(0,0,0,0.2);animation:fu 0.3s cubic-bezier(0.34,1.56,0.64,1)}
.bq-modal-header{display:flex;align-items:center;justify-content:space-between;padding:20px 24px;border-bottom:1px solid #e4e4e7}
.bq-modal-title{font-size:17px;font-weight:800;color:#111111}
.bq-modal-close{background:none;border:none;font-size:18px;cursor:pointer;color:#888;width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;transition:all .2s}
.bq-modal-close:hover{background:#f0ede8;color:#333}
.bq-modal-body{padding:20px 24px;display:flex;flex-direction:column;gap:18px}
.bq-modal-footer{padding:16px 24px;border-top:1px solid #e4e4e7;display:flex;gap:10px;justify-content:flex-end}
.bq-modal-cancel{padding:10px 20px;border:1.5px solid #e4e4e7;border-radius:10px;background:#fff;font-size:14px;font-weight:600;color:#666;cursor:pointer;transition:all .2s}
.bq-modal-cancel:hover{border-color:#000000;color:#000000}
.bq-modal-save{padding:10px 24px;border:none;border-radius:10px;background:linear-gradient(135deg,#000000,#222222);color:#fff;font-size:14px;font-weight:700;cursor:pointer;transition:all .2s;box-shadow:0 4px 12px rgba(0,0,0,0.3)}
.bq-modal-save:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 8px 20px rgba(0,0,0,0.4)}
.bq-modal-save:disabled{opacity:0.6;cursor:not-allowed}

.bq-field{display:flex;flex-direction:column;gap:6px}
.bq-label{font-size:13px;font-weight:700;color:#111111}
.bq-input{padding:10px 14px;border:1.5px solid #e4e4e7;border-radius:10px;font-size:14px;color:#111111;outline:none;transition:border-color .2s}
.bq-input:focus{border-color:#000000;box-shadow:0 0 0 3px rgba(0,0,0,0.1)}
.bq-search-row{display:flex;gap:8px}
.bq-search-btn{padding:10px 16px;border:1.5px solid #d4d4d8;border-radius:10px;background:#f4f4f5;color:#000000;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;transition:all .2s}
.bq-search-btn:hover{background:#d4d4d8}
.bq-search-btn:disabled{opacity:0.6;cursor:not-allowed}
.bq-product-list{border:1.5px solid #e4e4e7;border-radius:10px;overflow:hidden;max-height:200px;overflow-y:auto}
.bq-product-item{display:flex;align-items:center;gap:10px;padding:10px 14px;cursor:pointer;transition:background .15s;font-size:13px;color:#111111}
.bq-product-item:hover{background:#fafafa}
.bq-product-item.selected{background:#f4f4f5}
.bq-product-img{width:36px;height:36px;border-radius:6px;object-fit:cover;flex-shrink:0}
.bq-product-check{margin-left:auto;color:#000000;font-weight:700}
.bq-selected-product{display:flex;align-items:center;gap:10px;padding:10px 14px;background:#f4f4f5;border:1.5px solid #d4d4d8;border-radius:10px;font-size:13px;font-weight:600;color:#111111}
.bq-selected-product img{width:32px;height:32px;border-radius:6px;object-fit:cover}
.bq-selected-product button{margin-left:auto;background:none;border:none;cursor:pointer;color:#000000;font-size:16px}

.bq-tier-row{display:flex;align-items:center;gap:8px;margin-bottom:8px}
.bq-tier-input{padding:8px 10px;border:1.5px solid #e4e4e7;border-radius:8px;font-size:13px;color:#111111;outline:none;width:70px;transition:border-color .2s}
.bq-tier-input:focus{border-color:#000000}
.bq-tier-label{width:120px}
.bq-tier-sep{font-size:12px;color:#666666;white-space:nowrap}
.bq-tier-del{background:none;border:none;cursor:pointer;color:#dc2626;font-size:16px;padding:4px;border-radius:6px;transition:background .15s}
.bq-tier-del:hover{background:#fef2f2}
.bq-add-tier{display:flex;align-items:center;gap:6px;padding:8px 14px;border:1.5px dashed #d4d4d8;border-radius:8px;background:transparent;color:#000000;font-size:13px;font-weight:600;cursor:pointer;transition:all .2s;margin-top:4px}
.bq-add-tier:hover{background:#f4f4f5;border-color:#000000}

.ai-container-embed { background: transparent; color: #111111; border-radius: 0; overflow: visible; border: none; padding-bottom: 24px; text-align: left; box-shadow: none; }
.ai-content { padding: 20px 0 0 0 !important; display: flex; flex-direction: column; gap: 20px; }

/* Responsive Media Queries for All Screen Sizes */
@media(max-width:1280px){
  .bq-body{padding: 16px 20px;}
  .ai-content{padding: 16px 0 0 0 !important;}
  .bq-feats, .bq-stats, .bq-reviews { grid-template-columns: repeat(3, 1fr) !important; gap: 12px; }
  .ai-info-cards { grid-template-columns: repeat(3, 1fr) !important; gap: 10px; }
}

@media(max-width:960px){
  .bq-feats, .bq-stats, .bq-reviews { grid-template-columns: repeat(2, 1fr) !important; }
  .ai-info-cards { grid-template-columns: repeat(2, 1fr) !important; }
  .ai-style-grid { grid-template-columns: repeat(3, 1fr) !important; }
  .ai-guide-sidebar { width: 200px; padding: 12px 8px; }
  .ai-guide-content { padding: 20px; gap: 16px; }
}

@media(max-width:768px){
  .bq-body{padding: 12px;}
  .ai-content{padding: 14px 0 0 0 !important; gap: 14px;}
  .ai-panel-header{flex-direction: column; align-items: stretch !important; gap: 8px; padding: 4px 0 8px 0; background: transparent; border: none;}
  .ai-panel-header > div{width: 100%;}
  .ai-panel-header button{width: 100%; justify-content: center;}
  
  .ai-history-bar{flex-direction: column; align-items: stretch; gap: 8px; padding: 12px;}
  .ai-history-bar select{width: 100% !important;}
  .ai-history-bar button{width: 100% !important; text-align: center;}
  
  .ai-info-cards { grid-template-columns: 1fr !important; }
  .ai-style-grid { grid-template-columns: repeat(2, 1fr) !important; }
  .bq-bundles-grid{grid-template-columns: 1fr;}
  .bq-feats, .bq-stats, .bq-reviews { grid-template-columns: 1fr !important; }
  
  /* Generic 2-col inline style override on mobile */
  [style*="gridTemplateColumns: 1fr 1fr"], 
  [style*="grid-template-columns: 1fr 1fr"], 
  [style*="grid-template-columns: repeat(2, 1fr)"],
  [style*="gridTemplateColumns: \"1fr 1fr\""] {
    grid-template-columns: 1fr !important;
    gap: 12px !important;
  }
  
  /* Guide Modal Mobile */
  .ai-guide-modal { height: 92vh; max-height: 92vh; border-radius: 16px; }
  .ai-guide-modal > div:nth-child(2) { flex-direction: column !important; }
  .ai-guide-sidebar {
    width: 100% !important;
    flex-direction: row !important;
    overflow-x: auto !important;
    border-right: none !important;
    border-bottom: 1px solid rgba(228, 228, 231, 0.8) !important;
    padding: 8px 12px !important;
    flex-shrink: 0;
    white-space: nowrap;
    gap: 6px !important;
  }
  .ai-guide-sidebar-btn { padding: 6px 12px !important; font-size: 12px !important; border-radius: 8px !important; flex-shrink: 0; }
  .ai-guide-content { padding: 16px !important; gap: 12px !important; }
  .ai-guide-title-tag { font-size: 17px !important; }

  /* Generic Modals */
  .ai-modal { width: 95%; max-height: 92vh; border-radius: 16px; }
  .ai-modal-header { padding: 14px 16px; }
  .ai-modal-body { padding: 16px 14px; gap: 12px; }
  .ai-modal-footer { padding: 12px 14px; flex-direction: column-reverse; gap: 8px; }
  .ai-modal-footer button { width: 100% !important; }
}

@media(max-width:480px){
  .ai-style-grid { grid-template-columns: 1fr 1fr !important; }
  .bq-top { padding: 12px; flex-wrap: wrap; }
  .bq-top-h { font-size: 16px; }
  .bq-plus { font-size: 12px; padding: 8px 12px; }
  .ai-btn { padding: 11px 16px; font-size: 13px; }
}

/* AI STUDIO TABS - flex-wrap so all tabs are visible in rows without dropdown */
.ai-tabs-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
  margin-bottom: 4px;
  padding: 0;
  border-bottom: none;
  width: 100%;
}
.ai-tab-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 10px;
  background: #ffffff;
  border: 1.5px solid #e4e4e7;
  font-size: 13px;
  font-weight: 600;
  color: #555555;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  white-space: nowrap;
}
.ai-tab-pill:hover {
  background: #f4f4f5;
  color: #111111;
  border-color: #d4d4d8;
  transform: translateY(-1px);
}
.ai-tab-pill.active {
  background: #18181b !important;
  color: #ffffff !important;
  border-color: #18181b !important;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
}

/* AI STUDIO HEADER BAR */
.ai-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 4px 0 12px 0;
  width: 100%;
}
.ai-header-left {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ai-page-title {
  font-size: 24px;
  font-weight: 800;
  color: #111111;
  letter-spacing: -0.5px;
  margin: 0;
  line-height: 1.2;
}
.ai-page-subtitle {
  font-size: 13.5px;
  color: #64748b;
  margin: 0;
  line-height: 1.4;
}
.ai-header-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.ai-header-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 10px;
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
  border: none;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  white-space: nowrap;
}
.ai-header-btn--black {
  background: #18181b !important;
  color: #ffffff !important;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
}
.ai-header-btn--black:hover {
  background: #000000 !important;
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2);
}
.ai-header-btn-img {
  width: 17px;
  height: 17px;
  object-fit: contain;
  filter: brightness(0) invert(1);
  display: inline-block;
}

/* Polaris alignment resets */
.ai-container-embed .Polaris-Page {
  padding-left: 0 !important;
  padding-right: 0 !important;
}
.ai-container-embed .Polaris-Page__Content {
  padding-left: 0 !important;
  padding-right: 0 !important;
}

/* VIEW TOGGLE */
.bq-view-toggle { display: flex; background: #f4f4f5; padding: 4px; border-radius: 10px; border: 1.5px solid #e4e4e7; margin-left: auto; margin-right: 16px; }
.bq-toggle-btn { padding: 8px 16px; font-size: 13px; font-weight: 700; color: #555; background: transparent; border: none; border-radius: 8px; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; gap: 6px; }
.bq-toggle-btn:hover { color: #000; }
.bq-toggle-btn.active { background: #fff; color: #000; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08); }

.ai-toast { position: fixed; top: 20px; right: 20px; z-index: 99999; padding: 12px 18px; border-radius: 12px; font-size: 13px; font-weight: 600; display: flex; align-items: center; gap: 10px; box-shadow: 0 8px 32px rgba(0,0,0,0.12); border: 1.5px solid #e4e4e7; animation: toastIn 0.35s cubic-bezier(0.34,1.56,0.64,1); max-width: 400px; }
.ai-toast button { background: none; border: none; cursor: pointer; font-size: 14px; opacity: 0.7; color: inherit; margin-left: auto; }
.ai-toast--success { background: #f4f4f5; color: #18181b; border-color: #d4d4d8; }
.ai-toast--error { background: #fdf2f2; color: #c53030; border-color: #fde8e8; }
@keyframes toastIn { from { transform: translateX(120%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }

.ai-header { position: relative; overflow: hidden; padding: 40px 32px 30px; border-bottom: 1.5px solid #e4e4e7; background: radial-gradient(ellipse at 50% 120%, #f4f4f5 0%, transparent 60%); }
.ai-header-inner { position: relative; max-width: 900px; margin: 0 auto; text-align: center; }
.ai-header-badge { display: inline-flex; align-items: center; gap: 6px; background: #f4f4f5; border: 1px solid #d4d4d8; color: #18181b; border-radius: 999px; padding: 5px 14px; font-size: 12px; font-weight: 600; margin-bottom: 16px; }
.ai-header-title { font-size: 36px; font-weight: 900; color: #111111; letter-spacing: -1.5px; margin: 0 0 12px; }
.ai-grad { background: linear-gradient(135deg, #111111, #18181b, #27272a); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
.ai-header-sub { font-size: 14.5px; color: #555555; max-width: 560px; margin: 0 auto; line-height: 1.65; }

.ai-tabs {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  padding: 24px 32px;
  border-bottom: 1px solid #f1f5f9;
  background: linear-gradient(to bottom, #ffffff, #fafbfb);
}
.ai-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 10px 18px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  color: #475569;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02);
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  text-align: center;
  white-space: nowrap;
}
.ai-tab:hover {
  color: #0f172a;
  background: #f8fafc;
  border-color: #cbd5e1;
  transform: translateY(-2px);
  box-shadow: 0 6px 12px -4px rgba(0, 0, 0, 0.05);
}
.ai-tab--active {
  color: #ffffff !important;
  background: linear-gradient(135deg, #18181b, #000000);
  border-color: transparent;
  box-shadow: 0 8px 20px -6px rgba(0, 0, 0, 0.2);
}
.ai-tab--active:hover {
  color: #ffffff !important;
  background: linear-gradient(135deg, #27272a, #18181b);
  transform: translateY(-2px);
  box-shadow: 0 8px 24px -4px rgba(0, 0, 0, 0.25);
}
.ai-tab-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.ai-tab-icon-img {
  width: 16px;
  height: 16px;
  object-fit: contain;
  transition: filter 0.2s ease;
  filter: opacity(0.75);
}
.ai-tab:hover .ai-tab-icon-img {
  filter: opacity(1);
}
.ai-tab--active .ai-tab-icon-img {
  filter: brightness(0) invert(1) opacity(1) !important;
}

.ai-content { padding: 20px 0 0 0 !important; display: flex; flex-direction: column; gap: 20px; }
.ai-panel { display: flex; flex-direction: column; gap: 20px; }
.ai-panel-header { display: flex; gap: 16px; align-items: flex-start; background: transparent; border: none; border-radius: 0; padding: 2px 0 6px 0; }
.ai-panel-icon { font-size: 28px; flex-shrink: 0; }
.ai-panel-title { font-size: 18px; font-weight: 800; color: #111111; margin-bottom: 4px; }
.ai-panel-desc { font-size: 13px; color: #555555; line-height: 1.6; }

.ai-info-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.ai-info-card { display: flex; gap: 12px; align-items: center; background: #ffffff; border: 1.5px solid #e4e4e7; border-radius: 14px; padding: 14px; }
.ai-info-icon { font-size: 20px; flex-shrink: 0; }
.ai-info-title { font-size: 13px; font-weight: 700; color: #111111; margin-bottom: 2px; }
.ai-info-desc { font-size: 11.5px; color: #666666; }

.ai-btn { padding: 13px 24px; border-radius: 12px; font-size: 14px; font-weight: 700; border: none; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; justify-content: center; transition: all 0.2s; width: 100%; }
.ai-btn--primary { background: linear-gradient(135deg, #111111, #222222); color: #fff; box-shadow: 0 4px 16px rgba(0,0,0,0.15); }
.ai-btn--primary:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.25); }
.ai-btn--primary:disabled { opacity: 0.55; cursor: not-allowed; transform: none; box-shadow: none; }
.ai-btn--inject { background: linear-gradient(135deg, #18181b, #27272a); color: #fff; width: 100%; box-shadow: 0 4px 16px rgba(0,0,0,0.1); }
.ai-btn--inject:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.15); }
.ai-btn--inject:disabled { opacity: 0.55; cursor: not-allowed; }

.ai-form-group { display: flex; flex-direction: column; gap: 8px; }
.ai-label { font-size: 13px; font-weight: 700; color: #444444; }
.ai-textarea { background: #ffffff; border: 1.5px solid #e4e4e7; border-radius: 12px; padding: 14px 16px; font-size: 13.5px; color: #111111; resize: vertical; outline: none; width: 100%; font-family: inherit; line-height: 1.6; transition: border-color 0.2s; }
.ai-textarea::placeholder { color: #aaaaaa; }
.ai-textarea:focus { border-color: #18181b; box-shadow: 0 0 0 3px rgba(24,24,27,0.1); }

.ai-style-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.ai-style-btn { padding: 10px 8px; border-radius: 10px; background: #ffffff; border: 1.5px solid #e4e4e7; color: #555555; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.2s; text-align: center; }
.ai-style-btn:hover { border-color: #d4d4d8; color: #18181b; }
.ai-style-btn--active { background: #f4f4f5; border-color: #18181b; color: #18181b; }

.ai-result-box { background: #f4f4f5; border: 1.5px solid #d4d4d8; border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 16px; animation: fadeUp 0.4s ease; }
@keyframes fadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
.ai-result-title { font-size: 14px; font-weight: 800; color: #18181b; }
.ai-result-header { display: flex; align-items: center; justify-content: space-between; }
.ai-copy-btn { padding: 6px 14px; border-radius: 8px; background: #ffffff; border: 1.5px solid #d4d4d8; color: #18181b; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s; }
.ai-copy-btn:hover { background: #f4f4f5; color: #1b5e20; }

.ai-code-block { background: #f9f9f9; border: 1.5px solid #e4e4e7; border-radius: 12px; padding: 16px; font-size: 12px; color: #18181b; overflow-x: auto; white-space: pre; max-height: 320px; overflow-y: auto; font-family: 'Courier New', monospace; }
.ai-inject-section { background: #ffffff; border: 1.5px solid #e4e4e7; border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
.ai-inject-info { display: flex; flex-direction: column; gap: 4px; }
.ai-inject-info strong { font-size: 13px; color: #18181b; }
.ai-inject-info span { font-size: 12px; color: #666666; }
.ai-inject-success { background: #e8f5e9; border: 1.5px solid #c8e6c9; border-radius: 10px; padding: 12px; font-size: 12.5px; color: #18181b; line-height: 1.6; }

.ai-brand-summary { background: #ffffff; border: 1.5px solid #e4e4e7; border-radius: 12px; padding: 14px; font-size: 13.5px; color: #111111; line-height: 1.65; box-shadow: 0 2px 10px rgba(0,0,0,0.01); }
.ai-colors-grid { display: flex; flex-wrap: wrap; gap: 10px; }
.ai-color-chip { display: flex; gap: 10px; align-items: center; background: #ffffff; border: 1.5px solid #e4e4e7; border-radius: 10px; padding: 10px 14px; }
.ai-color-dot { width: 20px; height: 20px; border-radius: 50%; border: 1.5px solid #e4e4e7; flex-shrink: 0; }
.ai-color-key { font-size: 11px; color: #666666; margin-bottom: 2px; }
.ai-color-val { font-size: 13px; font-weight: 700; color: #111111; }

.ai-tips { display: flex; flex-direction: column; gap: 8px; }
.ai-tips-title { font-size: 13px; font-weight: 700; color: #18181b; margin-bottom: 4px; }
.ai-tip { display: flex; gap: 10px; align-items: flex-start; font-size: 13px; color: #555555; line-height: 1.6; }
.ai-tip-num { background: #f4f4f5; color: #18181b; border: 1.5px solid #d4d4d8; border-radius: 50%; width: 22px; height: 22px; min-width: 22px; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; }

.ai-dropzone { border: 2px dashed #d4d4d8; border-radius: 16px; padding: 40px; text-align: center; cursor: pointer; transition: all 0.2s; position: relative; overflow: hidden; background: #f4f4f5; }
.ai-dropzone:hover { border-color: #18181b; background: #e4e4e7; }
.ai-dropzone--has-image { padding: 0; border-style: solid; border-color: #d4d4d8; min-height: 200px; }
.ai-dropzone-icon { font-size: 40px; margin-bottom: 12px; }
.ai-dropzone-text { font-size: 14px; font-weight: 700; color: #111111; margin-bottom: 4px; }
.ai-dropzone-sub { font-size: 12px; color: #666666; }
.ai-preview-img { width: 100%; max-height: 280px; object-fit: cover; border-radius: 14px; display: block; }
.ai-dropzone-overlay { position: absolute; inset: 0; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; opacity: 0; transition: opacity 0.2s; border-radius: 14px; font-size: 13px; font-weight: 700; color: #fff; }
.ai-dropzone--has-image:hover .ai-dropzone-overlay { opacity: 1; }

.ai-copy-grid { display: flex; flex-direction: column; gap: 12px; }
.ai-copy-card { background: #ffffff; border: 1.5px solid #e4e4e7; border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
.ai-copy-tone { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; color: #18181b; background: #f4f4f5; border: 1px solid #d4d4d8; border-radius: 999px; padding: 3px 10px; width: fit-content; }
.ai-copy-text { font-size: 16px; font-weight: 700; color: #111111; line-height: 1.5; }
.ai-copy-use { padding: 7px 16px; border-radius: 8px; border: 1.5px solid #d4d4d8; background: #ffffff; color: #18181b; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s; width: fit-content; }
.ai-copy-use:hover { background: #f4f4f5; color: #1b5e20; border-color: #18181b; }
.ai-spin { width: 14px; height: 14px; border: 2px solid rgba(0,0,0,0.15); border-top-color: #18181b; border-radius: 50%; animation: spin 0.7s linear infinite; display: inline-block; }

.ai-guide-card { background: #ffffff; border: 1.5px solid #e4e4e7; border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 12px; margin-top: 8px; }
.ai-guide-title { font-size: 14px; font-weight: 800; color: #18181b; display: flex; align-items: center; gap: 6px; }
.ai-guide-steps { display: flex; flex-direction: column; gap: 8px; }
.ai-guide-step { font-size: 13px; color: #555555; line-height: 1.5; display: flex; gap: 8px; }
.ai-guide-step strong { color: #111111; }

.ai-modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); backdrop-filter: blur(4px); z-index: 99999; display: flex; align-items: center; justify-content: center; padding: 20px; animation: fi 0.2s ease; }
.ai-modal { background: #ffffff; border-radius: 20px; border: 1.5px solid #e4e4e7; width: 100%; max-width: 680px; max-height: 90vh; overflow-y: auto; box-shadow: 0 24px 64px rgba(0,0,0,0.1); display: flex; flex-direction: column; animation: fu 0.3s cubic-bezier(0.34,1.56,0.64,1); }
.ai-modal-header { display: flex; align-items: center; justify-content: space-between; padding: 20px 24px; border-bottom: 1.5px solid #e4e4e7; }
.ai-modal-title { font-size: 17px; font-weight: 800; color: #111111; }
.ai-modal-close { background: none; border: none; font-size: 18px; cursor: pointer; color: #888; width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; transition: all .2s; }
.ai-modal-close:hover { background: #f0ede8; color: #333; }
.ai-modal-body { padding: 24px; display: flex; flex-direction: column; gap: 16px; overflow-y: auto; }
.ai-modal-footer { padding: 16px 24px; border-top: 1.5px solid #e4e4e7; display: flex; gap: 10px; justify-content: flex-end; }
.ai-modal-cancel { padding: 10px 20px; border: 1.5px solid #e4e4e7; border-radius: 10px; background: #fff; font-size: 14px; font-weight: 600; color: #666; cursor: pointer; transition: all .2s; }
.ai-modal-cancel:hover { border-color: #000; color: #000; }
.ai-modal-confirm { padding: 10px 24px; border: none; border-radius: 10px; background: linear-gradient(135deg, #18181b, #000000); color: #fff; font-size: 14px; font-weight: 700; cursor: pointer; transition: all .2s; box-shadow: 0 4px 12px rgba(0,0,0,0.15); }
.ai-modal-confirm:hover { transform: translateY(-1px); box-shadow: 0 8px 20px rgba(0,0,0,0.25); }

/* WARNING CARD STYLES */
.ai-warning-card { display: flex; gap: 14px; align-items: flex-start; background: #fcfcfc; border: 1.5px solid #e4e4e7; border-radius: 16px; padding: 20px; margin-top: 32px; box-shadow: 0 4px 12px rgba(0,0,0,0.02); }
.ai-warning-icon { font-size: 24px; flex-shrink: 0; }
.ai-warning-title { font-size: 14.5px; font-weight: 800; color: #111111; margin-bottom: 4px; }
.ai-warning-text { font-size: 12.5px; color: #555555; line-height: 1.65; }

/* PREMIUM LOCK STYLES */
.ai-locked-panel { display: flex !important; align-items: center; justify-content: center; min-height: 580px; background: #f8fafc; position: relative; border: 1px solid #e2e8f0; border-radius: 20px; margin: 10px 0; overflow: hidden; }
.ai-locked-mockup { position: absolute; inset: 0; display: flex; opacity: 0.15; filter: blur(5px); pointer-events: none; user-select: none; }
.mock-sidebar { width: 200px; background: #ffffff; border-right: 1px solid #e2e8f0; padding: 20px; display: flex; flex-direction: column; gap: 12px; }
.mock-item { background: #e2e8f0; border-radius: 4px; }
.skeleton-h { height: 16px; width: 80%; }
.skeleton-p { height: 8px; width: 100%; }
.skeleton-btn { height: 32px; width: 100%; background: #cbd5e1; }
.mock-canvas { flex: 1; background: #f1f5f9; padding: 24px; display: flex; flex-direction: column; gap: 16px; }
.mock-header { display: flex; justify-content: space-between; align-items: center; background: #ffffff; padding: 12px 16px; border-radius: 8px; }
.mock-logo { height: 16px; width: 60px; background: #cbd5e1; border-radius: 4px; }
.mock-menu { display: flex; gap: 8px; }
.mock-menu-item { height: 12px; width: 40px; background: #e2e8f0; border-radius: 3px; }
.mock-hero { flex: 1; background: #ffffff; border-radius: 12px; padding: 40px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center; }
.mock-hero-title { height: 24px; width: 60%; background: #cbd5e1; border-radius: 6px; }
.mock-hero-desc { height: 10px; width: 80%; background: #e2e8f0; border-radius: 4px; }
.mock-hero-cta { height: 36px; width: 120px; background: #18181b; border-radius: 6px; }
.ai-locked-overlay { position: relative; z-index: 10; padding: 40px 24px; width: 100%; max-width: 520px; margin: 0 auto; }
.ai-locked-card { display: flex; flex-direction: column; align-items: center; gap: 20px; background: rgba(255, 255, 255, 0.85); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); border: 1px solid rgba(255, 255, 255, 0.7); box-shadow: 0 20px 50px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,1); border-radius: 24px; padding: 36px 30px; animation: fu 0.5s cubic-bezier(0.16, 1, 0.3, 1) both; }
.ai-locked-badge { display: inline-flex; align-items: center; gap: 6px; background: #f4f4f5; border: 1px solid #e4e4e7; color: #000000; border-radius: 999px; padding: 6px 16px; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; }
.ai-locked-badge .sparkle { animation: fl 2.5s ease-in-out infinite; }
.ai-locked-lock-wrap { position: relative; width: 72px; height: 72px; display: flex; align-items: center; justify-content: center; }
.ai-locked-glow { position: absolute; inset: 0; background: radial-gradient(circle, rgba(0,0,0,0.1) 0%, transparent 70%); filter: blur(4px); animation: fi 2s ease-in-out infinite alternate; }
.ai-locked-icon { font-size: 38px; z-index: 2; animation: fl 3s ease-in-out infinite; }
.ai-locked-title { font-size: 26px; font-weight: 900; color: #0f172a; letter-spacing: -0.5px; text-align: center; }
.ai-locked-desc { font-size: 13.5px; color: #475569; line-height: 1.6; text-align: center; }
.ai-locked-bullets { display: flex; flex-direction: column; gap: 12px; width: 100%; margin: 10px 0; }
.ai-locked-bullet { display: flex; align-items: flex-start; gap: 14px; background: rgba(255, 255, 255, 0.6); border: 1px solid rgba(226, 232, 240, 0.8); border-radius: 14px; padding: 12px 16px; transition: all 0.2s; text-align: left; }
.ai-locked-bullet:hover { background: #ffffff; border-color: #cbd5e1; transform: translateY(-1px); }
.bullet-icon { font-size: 20px; background: #f4f4f5; border: 1px solid #e4e4e7; border-radius: 10px; width: 38px; height: 38px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.bullet-title { font-size: 13px; font-weight: 700; color: #0f172a; }
.bullet-desc { font-size: 11.5px; color: #64748b; margin-top: 2px; line-height: 1.4; }
.ai-locked-cta-wrap { width: 100%; text-align: center; display: flex; flex-direction: column; gap: 10px; }
.ai-locked-btn { padding: 15px 32px; border-radius: 14px; font-size: 15px; font-weight: 800; border: none; cursor: pointer; display: inline-flex; align-items: center; gap: 10px; justify-content: center; transition: all 0.25s; background: linear-gradient(135deg, #18181b, #000000); color: #fff; box-shadow: 0 8px 24px rgba(0,0,0,0.15); width: 100%; position: relative; overflow: hidden; }
.ai-locked-btn:hover { transform: translateY(-2px); box-shadow: 0 12px 32px rgba(0,0,0,0.25); }
.ai-locked-btn:active { transform: translateY(0); }
.ai-locked-btn::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent); background-size: 200% 100%; animation: sh 2.5s infinite; }
.ai-locked-subtext { font-size: 11px; color: #94a3b8; }

/* PREMIUM INTERACTIVE GUIDE & TUTORIAL */
.bq-premium-guide {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 32px;
  background: linear-gradient(135deg, #ffffff, #fcfcfd);
  border: 1.5px solid #e4e4e7;
  border-radius: 24px;
  padding: 32px;
  margin-bottom: 28px;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.03);
  animation: fu 0.5s ease both;
}
.bq-guide-left {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.bq-guide-badge {
  background: #f4f4f5;
  border: 1px solid #d4d4d8;
  color: #18181b;
  font-size: 11px;
  font-weight: 800;
  padding: 5px 14px;
  border-radius: 99px;
  width: fit-content;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.bq-guide-title {
  font-size: 24px;
  font-weight: 800;
  color: #111111;
  letter-spacing: -0.5px;
}
.bq-guide-subtitle {
  font-size: 13.5px;
  color: #555555;
  line-height: 1.6;
}
.bq-guide-tabs {
  display: flex;
  gap: 6px;
  background: #f4f4f5;
  padding: 4px;
  border-radius: 12px;
  border: 1px solid #e4e4e7;
  margin-top: 8px;
  margin-bottom: 4px;
}
.bq-guide-tab {
  flex: 1;
  background: transparent;
  border: none;
  font-size: 12px;
  font-weight: 700;
  color: #52525b;
  padding: 8px 12px;
  cursor: pointer;
  border-radius: 8px;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  text-align: center;
}
.bq-guide-tab:hover {
  color: #000;
}
.bq-guide-tab.active {
  background: #ffffff;
  color: #000;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
.bq-guide-tab-content {
  background: rgba(250, 250, 250, 0.65);
  border: 1px solid #e4e4e7;
  border-radius: 16px;
  padding: 24px;
  min-height: 220px;
}
.bq-tab-pane h3 {
  font-size: 14.5px;
  font-weight: 800;
  color: #111111;
  margin-bottom: 10px;
}
.bq-tab-pane p {
  font-size: 12.5px;
  color: #555555;
  line-height: 1.6;
  margin-bottom: 12px;
}
.bq-tab-list {
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12.5px;
  color: #555555;
}
.bq-tab-steps {
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-size: 12.5px;
  color: #555555;
}
.bq-tab-steps li {
  line-height: 1.5;
}
.bq-steps-example {
  background: #ffffff;
  border: 1px solid #e4e4e7;
  border-radius: 8px;
  padding: 10px 14px;
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
}
.bq-guide-right {
  display: flex;
  align-items: center;
  justify-content: center;
}
.bq-mockup-browser {
  width: 100%;
  max-width: 380px;
  background: #ffffff;
  border: 1.5px solid #e4e4e7;
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 20px 50px rgba(0,0,0,0.06);
}
.bq-browser-header {
  background: #f4f4f5;
  border-bottom: 1px solid #e4e4e7;
  padding: 12px 16px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.bq-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.dot-red { background: #ef4444; }
.dot-yellow { background: #f59e0b; }
.dot-green { background: #10b981; }
.bq-browser-url {
  background: #ffffff;
  border: 1px solid #e4e4e7;
  border-radius: 6px;
  font-size: 11px;
  color: #52525b;
  padding: 4px 12px;
  margin-left: 8px;
  flex: 1;
  text-align: left;
  display: flex;
  align-items: center;
  gap: 6px;
  box-shadow: inset 0 1px 2px rgba(0,0,0,0.02);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bq-browser-page {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.bq-mock-product-info {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.bq-mock-badge {
  background: #000;
  color: #fff;
  font-size: 8px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 4px;
  width: fit-content;
  letter-spacing: 0.5px;
}
.bq-mock-title {
  font-size: 16px;
  font-weight: 800;
  color: #111111;
}
.bq-mock-price {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 14px;
}
.bq-mock-price .current {
  font-weight: 800;
  color: #111111;
}
.bq-mock-price .original {
  text-decoration: line-through;
  color: #a1a1aa;
}
.bq-mock-widget {
  border: 1px solid #e4e4e7;
  border-radius: 16px;
  padding: 16px;
  background: #fafafa;
}
.bq-widget-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11.5px;
  font-weight: 800;
  color: #111111;
  margin-bottom: 12px;
}
.bq-widget-header .badge {
  background: #e0f2fe;
  color: #0369a1;
  font-size: 8.5px;
  padding: 2px 8px;
  border-radius: 6px;
  font-weight: 700;
}
.bq-widget-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.bq-widget-option {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #ffffff;
  border: 1px solid #e4e4e7;
  border-radius: 12px;
  padding: 12px;
  cursor: pointer;
  position: relative;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.01);
}
.bq-widget-option:hover {
  border-color: #a1a1aa;
}
.bq-widget-option.selected {
  border-color: #000;
  border-width: 1.5px;
  background: #ffffff;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}
.bq-option-radio {
  width: 16px;
  height: 16px;
  border: 1.5px solid #d4d4d8;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.bq-widget-option.selected .bq-option-radio {
  border-color: #000000;
}
.radio-dot {
  width: 8px;
  height: 8px;
  background: transparent;
  border-radius: 50%;
  display: inline-block;
}
.bq-widget-option.selected .radio-dot {
  background: #000000;
}
.bq-option-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.option-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.option-title-row .qty {
  font-size: 13px;
  font-weight: 700;
  color: #111111;
}
.option-title-row .price {
  font-size: 12.5px;
  font-weight: 700;
  color: #111111;
}
.bq-option-text .sub {
  font-size: 10px;
  color: #71717a;
}
.opt-badge {
  position: absolute;
  top: -8px;
  right: 12px;
  background: #18181b;
  color: #fff;
  font-size: 8px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 99px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.bq-widget-summary {
  margin-top: 14px;
  border-top: 1px dashed #e4e4e7;
  padding-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}
.summary-row {
  display: flex;
  justify-content: space-between;
  color: #52525b;
}
.summary-row strong {
  color: #111;
}
.summary-row .total-price {
  font-size: 14px;
  font-weight: 800;
  color: #000;
}
.summary-savings {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #15803d;
  font-size: 12px;
  font-weight: 700;
  padding: 8px 12px;
  border-radius: 8px;
  text-align: center;
  margin-top: 6px;
  animation: fi 0.3s ease;
}
.bq-mock-buy-btn {
  background: #000;
  color: #fff;
  border: none;
  border-radius: 12px;
  padding: 14px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  text-align: center;
  transition: all 0.25s;
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
}
.bq-mock-buy-btn:hover {
  background: #27272a;
  transform: translateY(-1px);
  box-shadow: 0 8px 20px rgba(0,0,0,0.15);
}
.animate-fade {
  animation: fi 0.3s ease;
}

@media(max-width:960px){
  .bq-premium-guide { grid-template-columns: 1fr !important; gap: 24px; padding: 20px; }
  .bq-guide-right { width: 100%; }
  .bq-mockup-browser { max-width: 100%; }
}

.bq-target-selector {
  display: flex;
  background: #f4f4f5;
  padding: 4px;
  border-radius: 10px;
  border: 1.5px solid #e4e4e7;
  gap: 4px;
}
.bq-target-btn {
  flex: 1;
  padding: 8px;
  font-size: 12px;
  font-weight: 700;
  color: #555;
  background: transparent;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}
.bq-target-btn:hover {
  color: #000;
}
.bq-target-btn.active {
  background: #fff;
  color: #000;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
.bq-info-banner {
  display: flex;
  gap: 12px;
  background: #f0fdf4;
  border: 1.5px solid #bbf7d0;
  border-radius: 12px;
  padding: 14px;
  align-items: center;
}
.bq-info-banner .info-icon {
  font-size: 24px;
}
.bq-info-banner .info-text {
  font-size: 12.5px;
  color: #14532d;
  line-height: 1.5;
}
.bq-bundle-img-fallback {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  border: 1px solid #e4e4e7;
  background: #fafafa;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  flex-shrink: 0;
}
.bq-demo-badge-wrap {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 12px;
  animation: fi 0.3s ease;
}
.bq-demo-badge {
  background: #fef3c7;
  border: 1px solid #fcd34d;
  color: #d97706;
  font-size: 11px;
  font-weight: 700;
  padding: 4px 12px;
  border-radius: 99px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

/* AI Product Selector & Carousel Styles */
.ai-product-carousel {
  display: flex;
  gap: 16px;
  overflow-x: auto;
  padding: 12px 6px 20px 6px;
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 #f8fafc;
}
.ai-product-carousel::-webkit-scrollbar {
  height: 6px;
}
.ai-product-carousel::-webkit-scrollbar-track {
  background: #f8fafc;
  border-radius: 9999px;
}
.ai-product-carousel::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 9999px;
}
.ai-product-carousel::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}

.ai-product-card {
  flex: 0 0 160px;
  cursor: pointer;
  border-radius: 16px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  padding: 16px 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05);
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}
.ai-product-card:hover {
  transform: translateY(-6px);
  box-shadow: 0 12px 20px -8px rgba(0, 0, 0, 0.15);
  border-color: #cbd5e1;
}
.ai-product-card.selected {
  border-color: #18181b;
  background: linear-gradient(145deg, #ffffff, #fafafa);
  box-shadow: 0 10px 25px -5px rgba(24, 24, 27, 0.15), 0 8px 10px -6px rgba(24, 24, 27, 0.1);
  transform: translateY(-4px);
}
.ai-product-card.selected:hover {
  transform: translateY(-6px);
  box-shadow: 0 14px 28px -5px rgba(24, 24, 27, 0.25), 0 10px 12px -6px rgba(24, 24, 27, 0.15);
}

.ai-product-card-indicator {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #18181b;
  box-shadow: 0 0 8px rgba(24, 24, 27, 0.8);
  border: 2px solid #ffffff;
  animation: pulseIndicator 2s infinite;
}

@keyframes pulseIndicator {
  0% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.2); opacity: 0.8; }
  100% { transform: scale(1); opacity: 1; }
}

.ai-product-card-image-wrap {
  width: 70px;
  height: 70px;
  border-radius: 12px;
  overflow: hidden;
  margin-bottom: 12px;
  border: 1px solid #f1f5f9;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: inset 0 2px 4px rgba(0,0,0,0.02);
  transition: all 0.25s ease;
}
.ai-product-card:hover .ai-product-card-image-wrap {
  transform: scale(1.05);
  border-color: #cbd5e1;
}
.ai-product-card.selected .ai-product-card-image-wrap {
  border-color: #18181b;
  background: #fafafa;
}

.ai-product-card-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: all 0.25s ease;
}

.ai-product-card-title {
  font-size: 13px;
  font-weight: 700;
  color: #1e293b;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  height: 36px;
  line-height: 1.4;
  margin-bottom: 8px;
  transition: color 0.2s ease;
}
.ai-product-card:hover .ai-product-card-title {
  color: #0f172a;
}
.ai-product-card.selected .ai-product-card-title {
  color: #18181b;
}

.ai-product-card-details {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 100%;
  margin-top: auto;
}

.ai-product-card-type {
  font-size: 10px;
  color: #64748b;
  font-weight: 600;
  background: #f1f5f9;
  padding: 2px 8px;
  border-radius: 20px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
  transition: all 0.2s ease;
}
.ai-product-card:hover .ai-product-card-type {
  background: #e2e8f0;
  color: #475569;
}
.ai-product-card.selected .ai-product-card-type {
  background: #fafafa;
  color: #18181b;
  border: 1px solid #d4d4d8;
}

.ai-product-card-price {
  font-size: 12px;
  font-weight: 800;
  color: #0f172a;
}
.ai-product-card.selected .ai-product-card-price {
  color: #18181b;
}

/* All products card specific */
.ai-product-card-all {
  justify-content: center;
  text-align: center;
}
.ai-product-card-all .all-icon {
  width: 70px;
  height: 70px;
  border-radius: 12px;
  background: linear-gradient(135deg, #18181b, #000000);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  color: #ffffff;
  margin-bottom: 12px;
  box-shadow: 0 4px 12px rgba(24, 24, 27, 0.2);
  transition: all 0.25s ease;
}
.ai-product-card-all:hover .all-icon {
  transform: scale(1.08) rotate(4deg);
  box-shadow: 0 6px 16px rgba(24, 24, 27, 0.3);
}
.ai-product-card-all.selected .all-icon {
  background: linear-gradient(135deg, #27272a, #18181b);
  box-shadow: 0 0 0 3px rgba(24, 24, 27, 0.15), 0 6px 16px rgba(24, 24, 27, 0.25);
}

/* Premium Product Selector Container */
.ai-product-selector-container {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.02);
  margin-top: 10px;
  margin-bottom: 20px;
}

.ai-product-selector-header {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 16px;
  border-bottom: 1px solid #f1f5f9;
  padding-bottom: 16px;
}

@media (min-width: 640px) {
  .ai-product-selector-header {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.ai-search-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1;
  max-width: 320px;
}

.ai-search-icon {
  position: absolute;
  left: 12px;
  color: #94a3b8;
  font-size: 14px;
  pointer-events: none;
}

.ai-product-search {
  width: 100%;
  padding: 10px 36px 10px 36px;
  font-size: 13px;
  border: 1.5px solid #e2e8f0;
  border-radius: 12px;
  outline: none;
  background: #f8fafc;
  transition: all 0.2s ease;
}

.ai-product-search:focus {
  background: #ffffff;
  border-color: #18181b;
  box-shadow: 0 0 0 3px rgba(24, 24, 27, 0.08);
}

.ai-clear-search {
  position: absolute;
  right: 12px;
  background: none;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  font-size: 12px;
  padding: 4px;
}

.ai-clear-search:hover {
  color: #64748b;
}

.ai-category-tabs {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 4px;
  scrollbar-width: none;
}

.ai-category-tabs::-webkit-scrollbar {
  display: none;
}

.ai-category-tab-btn {
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  background: #f1f5f9;
  border: 1px solid transparent;
  border-radius: 20px;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.ai-category-tab-btn:hover {
  background: #e2e8f0;
  color: #334155;
}

.ai-category-tab-btn.active {
  background: #18181b;
  color: #ffffff;
  border-color: #18181b;
}

.ai-product-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 16px;
  padding: 8px 4px;
}

.ai-product-grid-scroll-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #94a3b8;
  font-size: 13px;
  gap: 8px;
  padding: 40px;
  text-align: center;
  width: 100%;
  grid-column: 1 / -1;
}

/* Pagination Styles */
.ai-pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #f1f5f9;
}

.ai-pagination-btn {
  padding: 8px 16px;
  font-size: 12px;
  font-weight: 700;
  color: #475569;
  background: #ffffff;
  border: 1.5px solid #e2e8f0;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s ease;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ai-pagination-btn:hover:not(:disabled) {
  border-color: #cbd5e1;
  color: #0f172a;
  background: #f8fafc;
  transform: translateY(-1px);
}

.ai-pagination-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.ai-pagination-info {
  font-size: 12.5px;
  font-weight: 600;
  color: #64748b;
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
  background: #fafafa;
  color: #18181b;
  border: 1px solid #d4d4d8;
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

