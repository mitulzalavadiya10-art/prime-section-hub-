import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useLoaderData, useFetcher, useNavigate } from "react-router";
import { useState, useEffect } from "react";
import {
  Page,
  Layout,
  Card,
  Tabs,
  BlockStack,
  InlineStack,
  Text,
  Badge,
  Button,
  EmptyState,
  TextField,
  Grid,
  Box,
  Divider,
  Modal,
} from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { SECTIONS, Section } from "../data/sections";
import { getShopPlan } from "../subscription.server";
import { TEMPLATE_CATEGORIES } from "../data/templatesData";
import { useTranslation } from "react-i18next";
import { withTranslatedSection } from "../utils/sectionI18n";
import { useMemo } from "react";
import LanguageSwitcher from "../components/LanguageSwitcher";
import { LazyMediaImage, LazyVideo } from "../components/LazyCatalogMedia";

import { CDN } from "~/constants/cdn";
const P = CDN; // alias kept for map entries below

// Exact map of section IDs to preview assets matching app.sections.tsx
const SECTION_PREVIEW_ASSETS: Record<string, string> = {
  "atelier-hero-slider": `${CDN}/atelier-hero-slider/1791536108194-Atelier_Hero_Slider-one.png`,
  "luxury-hero-slider": `${CDN}/luxury-hero-slider/1791521819634-Multi-Layout_Slideshow-one.mp4`,
  "sticky-scroll-lookbook": `${CDN}/sticky-lookbook/1791365281940-Sticky_Lookbook-two.mp4`,
  "bouncing-image-hero": `${CDN}/bouncing-image-hero/1790835594954-Bouncing_Image_Hero-white.mp4`,
  "cursor-trail-hero": `${CDN}/cursor-trail-hero/1790763770209-Cursor_Trail_Hero-white__1_.mp4`,
  "telescope-brand-zoom": `${CDN}/telescope-brand-zoom/1790071863636-Telescope_Brand_Zoom.mp4`,
  "editorial-story-stepper": `${CDN}/editorial-story-stepper/1791368489751-Editorial_Story_Stepper-3__1_.mp4`,
  "helix-showcase-carousel": `${CDN}/helix-showcase-carousel/helix-showcase-carousel-main-video.mp4`,
  "helix-stacking-cards": `${CDN}/helix-stacking-cards/helix-stacking-cards-main-video.mp4`,
  "egoiste-3d-lookbook": `${CDN}/egoiste-3d-lookbook/egoiste-3d-lookbook-main-video.mp4`,
  "egoiste-duo-floating-spotlight": `${CDN}/egoiste-duo-floating-spotlight/egoiste-duo-floating-main-video.mp4`,
  "luxury-numbered-faq-accordion": `${CDN}/luxury-numbered-faq-accordion/luxury-numbered-faq-accordion.mp4`,
  "luxury-bento-hotspot-lookbook": `${CDN}/luxury-bento-hotspot-lookbook/luxury-bento-hotspot-lookbook.png`,
  "luxury-split-countdown-banner": `${CDN}/luxury-split-countdown-banner/luxury-split-countdown-banner.png`,
  "shop-by-concern-tabs": `${CDN}/shop-by-concern-tabs/shop-by-concern-tabs.mp4`,
  "instagram-connect-mosaic": `${CDN}/instagram-connect-mosaic/instagram-mosaic-grid.png`,
  "stacked-deck-testimonial-slider": `${CDN}/stacked-deck-testimonial-slider/stacked-card-testimonials.mp4`,
  "luxury-expandable-activity-grid": `${CDN}/luxury-expandable-activity-grid/expandable-activity-grid.mp4`,
  "expandable-marquee-hero-banner": `${CDN}/expandable-marquee-hero-banner/1791539855848-video1.mp4`,
  "luxury-curved-arc-scroll-carousel": `${CDN}/luxury-curved-arc-scroll-carousel/curved-arc-scroll-carousel.mp4`,
  "beauty-essentials-accordion": `${CDN}/beauty-essentials-accordion/beauty-essentials-according.mp4`,
  "botanical-routine-showcase": `${CDN}/botanical-routine-showcase/botanical-routine-showcase.mp4`,
  "luxury-vertical-title-category-grid": `${CDN}/luxury-vertical-title-category-grid/luxury-category-grid.png`,
  "editorial-craft-spotlight": `${CDN}/editorial-craft-spotlight/editorial-craft-spotlight.png`,
  "editorial-review-card-showcase": `${CDN}/editorial-review-card-showcase/editorial-review-card-showcase.png`,
  "editorial-enduring-value-grid": `${CDN}/editorial-enduring-value-grid/editorial-enduring-value-grid.png`,
  "editorial-latest-stories-grid": `${CDN}/editorial-latest-stories-grid/editorial-latest-stories-grid.png`,
  "luxury-feelings-editorial-footer": `${CDN}/luxury-feelings-editorial-footer/feelings-editorial-footer.png`,
  "explore-icons-product-grid": `${CDN}/explore-icons-product-grid/explore-icons-product-grid.png`,
  "luxury-editorial-product-spotlight": `${CDN}/luxury-editorial-product-spotlight/luxury-editorial-spotlight.png`,
  "editorial-category-hover-showcase": `${CDN}/editorial-category-hover-showcase/editorial-category-hover-video.mp4`,
  "luxury-editorial-blog-slider": `${CDN}/luxury-editorial-blog-slider/editorial-blog-slider.png`,
  "luxury-split-testimonial-cards": `${CDN}/luxury-split-testimonial-cards/split-testimonial-cards.png`,
  "luxury-omniva-mega-header": `${CDN}/luxury-omniva-mega-header/luxury-omniva-mega-header.gif`,
  "luxury-prestige-announcement-bar": `${CDN}/luxury-prestige-announcement-bar/prestige-announcement-bar.png`,
  "luxury-omniva-footer": `${CDN}/luxury-omniva-footer/omniva-luxury-footer.png`,
  "luxury-trust-features-bar": `${CDN}/luxury-trust-features-bar/trust-features-bar.png`,
  "luxury-mix-match-bundle": `${CDN}/luxury-mix-match-bundle/mix-&-match-lookbook-updated.png`,
  "luxury-tabbed-product-showcase": `${CDN}/luxury-tabbed-product-showcase/top-selling-showcase-updated.png`,
  "luxury-stroke-marquee": `${CDN}/luxury-stroke-marquee/luxury-stroke-marquee.png`,
  "luxury-mosaic-categories": `${CDN}/luxury-mosaic-categories/luxury-mosaic-categories.png`,
  "luxury-nouk-header": `${CDN}/luxury-nouk-header/luxury-mega-menu-header.png`,
  "luxury-editorial-footer": `${CDN}/luxury-editorial-footer/luxury-editorial-footer.png`,
  "minimal-trust-features": `${CDN}/minimal-trust-features/minimal-trust-features.png`,
  "editorial-news-grid": `${CDN}/editorial-news-grid/editorial-news-grid.png`,
  "trending-jewellery-hero": `${CDN}/trending-jewellery-hero/trending-jewellery-hero.png`,
  "editorial-split-banner": `${CDN}/editorial-split-banner/editorial-split-banner.png`,
  "tiered-gift-promo-banner": `${CDN}/tiered-gift-promo-banner/gift-promo-banner.png`,
  "shop-stud-showcase": `${CDN}/shop-stud-showcase/shop-stud-showcase.png`,
  "scrolling-text-marquee": `${CDN}/scrolling-text-marquee/scrolling-text-marquee.png`,
  "editorial-minimal-hero": `${CDN}/editorial-minimal-hero/editorial-minimal-hero.png`,
  "interactive-lookbook-hotspots": `${CDN}/interactive-lookbook-hotspots/shop-the-look-hotspots.png`,
  "luxury-dynamic-header": `${CDN}/luxury-dynamic-header/luxury-dynamic-header.png`,
  "luxury-animated-announcement-bar": `${CDN}/luxury-animated-announcement-bar/luxury-announcement-bar.png`,
  "prestige-luxury-footer": `${CDN}/prestige-luxury-footer/prestige-luxury-footer.png`,
  "luxury-instagram-gallery": `${CDN}/luxury-instagram-gallery/luxury-instagram-gallery.png`,
  "luxury-avatar-quote-slider": `${CDN}/luxury-avatar-quote-slider/luxury-avatar-quote-slider.png`,
  "artisan-craft-story-banner": `${CDN}/artisan-craft-story-banner/artisan-craft-story-banner.png`,
  "editorial-magazine-grid": `${CDN}/editorial-magazine-grid/editorial-magazine-grid.png`,
  "luxury-countdown-hero": `${CDN}/luxury-countdown-hero/luxury-countdown-hero.png`,
  "sticky-story-showcase": `${CDN}/sticky-story-showcase/sticky-story-showcase-video.mp4`,
  "fj-trending-spotlight": `${CDN}/fj-trending-spotlight/curated-trending-duo.png`,
  "minimal-product-grid": `${CDN}/minimal-product-grid/minimal-product-grid.png`,
  "brand-mission-statement": `${CDN}/brand-mission-statement/brand-goal-statement.png`,
  "celebshine-about-iconic": `${CDN}/celebshine-about-iconic/celebshine-about-iconic-story-desktop.png`,
  "debeers-collections-grid": `${CDN}/debeers-collections-grid/debeers-jewellery-grid.png`,
  "buccellati-category-carousel": `${CDN}/buccellati-category-carousel/buccellati-categories.gif`,
  "fj-split-duo-banner": `${CDN}/fj-split-duo-banner/fernando-jorge-split.png`,
  "diff-shape-bubbles-slider": `${CDN}/diff-shape-bubbles-slider/diff-shape-bubbles-slider.gif`,
  "scroll-before-after-transform": `${CDN}/scroll-before-after-transform/scroll-driven-beforeafter-transform.gif`,
  "release-tabbed-collection-slider": `${CDN}/release-tabbed-collection-slider/release-tabbed-collection-slider.png`,
  "maison-editorial-mosaic": `${CDN}/maison-editorial-mosaic/maison-editorial-mosaic.png`,
  "animated-countdown-timer": `${CDN}/animated-countdown-timer/countdown-alt.png`,
  "hover-image-showcase": `${CDN}/hover-image-showcase/hover-image-showcase-preview.mp4`,
  "staggered-reviews": `${CDN}/staggered-reviews/staggered-reviews-preview.png`,
  "luxury-story-parallax": `${CDN}/luxury-story-parallax/luxury-story-parallax-preview.png`,
  "shop-by-category": `${CDN}/shop-by-category/shop-by-category-preview.png`,
  "promo-split-banner": `${CDN}/promo-split-banner/promo-split-banner.png`,
  "dynamic-hero-slider": `${CDN}/dynamic-hero-slider/dynamic-hero-slider.png`,
  "fully-customizable-reels-section": `${CDN}/fully-customizable-reels-section/fully-customizable-reels-section.mp4`,
  "floating-mini-reel": `${CDN}/floating-mini-reel/small-reel.gif`,
  "shoppable-reels": `${CDN}/shoppable-reels/shoppable-reels-preview.png`,
  "stretch-event-countdown": `${CDN}/stretch-event-countdown/stretch-event-countdown.png`,
  "loved-by-customers": `${CDN}/loved-by-customers/loved-by-customers.png`,
  "premium-split-testimonials": `${CDN}/premium-split-testimonials/split-testimonials-alt.png`,
  "collection-arch-slider": `${CDN}/collection-arch-slider/arch-slider-collection.gif`,
  "shop-by-shape": `${CDN}/shop-by-shape/shop-by-shape.gif`,
  "jewelry-reveal-text": `${CDN}/jewelry-reveal-text/text-animation.gif`,
  "custom-about-excellence": `${CDN}/custom-about-excellence/about-excellence.png`,
  "custom-features-bar": `${CDN}/custom-features-bar/custom-trust-features.png`,
  "custom-elephant-newsletter": `${CDN}/custom-elephant-newsletter/elephant-newsletter.png`,
  "theory-hero-banner": `${CDN}/theory-hero-banner/theory-hero-banner.png`,
  "alo-split-promo": `${CDN}/alo-split-promo/alo-hero-section.png`,
  "purevea-glass-split": `${CDN}/purevea-glass-split/purevea-glass-split.png`,
  "stiletto-dynamic-hero": `${CDN}/stiletto-dynamic-hero/stiletto-dynamic-hero-ezgif.com-video-to-gif-converter.gif`,
  "stiletto-chic-hero": `${CDN}/stiletto-chic-hero/stiletto-chic-hero.png`,
  "trust-badges-bar": `${CDN}/trust-badges-bar/trust-badges-bar-preview.png`,
  "faq-accordion": `${CDN}/faq-accordion/faq-accordion-preview.png`,
  "hero-split": `${CDN}/hero-split/hero-split-preview.png`,
  "newsletter-signup": `${CDN}/newsletter-signup/newsletter-signup-preview.png`,
  "collections-showcase": `${CDN}/collections-showcase/collections-showcase-preview.png`,
  "trend-report-slider": `${CDN}/trend-report-slider/trend-report-slider-preview.png`,
  "sticky-collection-slider": `${CDN}/sticky-collection-slider/sticky-collection-slider-preview.png`,
  "logo-marquee-ticker": `${CDN}/logo-marquee-ticker/logo-marquee-ticker-preview.png`,
  "editorial-image-ticker": `${CDN}/editorial-image-ticker/logo-marquee-ticker-preview.png`,
  "before-after-slider": `${CDN}/before-after-slider/before-after-slider-preview.png`,
  "photo-review-carousel": `${CDN}/photo-review-carousel/photo-review-carousel-preview.png`,
  "discover-shapes-slider": `${CDN}/discover-shapes-slider/discover-shapes-slider.gif`,
  "bulletproof-footer": `${CDN}/bulletproof-footer/footer-image.png`,
  "grown-brilliance-footer": `${CDN}/grown-brilliance-footer/gb-footer.png`,
  "build-your-ring-banner": `${CDN}/build-your-ring-banner/build-you-ring.gif`,
};

import { getCached, setCached, invalidateShopCache } from "../utils/cache.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const cacheKey = `help_loader_${shop}`;
  const cachedData = getCached<any>(cacheKey);
  if (cachedData) {
    return cachedData;
  }

  const [saved, plan] = await Promise.all([
    db.savedSection.findMany({
      where: { shop },
      orderBy: { savedAt: "desc" },
    }),
    getShopPlan(shop),
  ]);

  const result = { saved, sections: SECTIONS, shop, plan };
  return setCached(cacheKey, result, 60000);
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const formData = await request.formData();
  const actionType = formData.get("actionType");
  const sectionId = formData.get("sectionId") as string;
  const sectionName = (formData.get("sectionName") as string) || "";
  const category = (formData.get("category") as string) || "";

  if (actionType === "toggle_save") {
    const existing = await db.savedSection.findUnique({
      where: { shop_sectionId: { shop, sectionId } },
    });
    if (existing) {
      await db.savedSection.delete({
        where: { shop_sectionId: { shop, sectionId } },
      });
      return Response.json({ unsaved: true, sectionId });
    } else {
      await db.savedSection.create({
        data: { shop, sectionId, sectionName, category },
      });
      return Response.json({ saved: true, sectionId });
    }
  }
  return Response.json({ error: "Invalid action" });
};

export const shouldRevalidate = ({ formMethod, actionResult, defaultShouldRevalidate }: any) => {
  if (formMethod && formMethod !== "GET") return true;
  if (actionResult) return true;
  return defaultShouldRevalidate;
};

// HELPER: Find Section Location Info (Explore Sections vs Homepage Templates)
function getSectionLocationInfo(sec: Section) {
  let matchingTemplateName = "";
  let matchingCategoryName = "";

  if (TEMPLATE_CATEGORIES && Array.isArray(TEMPLATE_CATEGORIES)) {
    for (const cat of TEMPLATE_CATEGORIES) {
      if (cat.variants && Array.isArray(cat.variants)) {
        for (const variant of cat.variants) {
          if (variant.sections && variant.sections.some((s: any) => s.id === sec.id)) {
            matchingTemplateName = variant.name;
            matchingCategoryName = cat.name;
            break;
          }
        }
      }
      if (matchingTemplateName) break;
    }
  }

  if (sec.isTemplateOnly || matchingTemplateName) {
    return {
      type: "template" as const,
      locationName: "Homepage Templates",
      path: "/app/homepage-templates",
      badgeText: "Homepage Template Suite",
      details: matchingTemplateName
        ? `Template Suite: "${matchingTemplateName}" (${matchingCategoryName})`
        : "Exclusive Homepage Template Suite Section",
      instructions: `This section is part of the "${matchingTemplateName || 'Homepage Template'}" suite. Navigate to Homepage Templates, select this template suite, and click "Import Template" or "Add to Theme".`,
    };
  }

  return {
    type: "explore" as const,
    locationName: "Explore Sections Catalog",
    path: `/app/sections?category=${sec.category}`,
    badgeText: "Explore Sections Catalog",
    details: `Category: ${sec.category.toUpperCase()}`,
    instructions: `This section is located in Explore Sections under the "${sec.category.toUpperCase()}" category. Navigate to Explore Sections, filter by category, find "${sec.name}", and click "Add to Theme" to inject it into your active theme.`,
  };
}

const FAQ_CATEGORY_IDS = [
  "all",
  "getting-started",
  "sections",
  "templates",
  "ai-studio",
  "instagram",
  "performance",
  "saved",
  "billing",
] as const;

const PRIVACY_SECTIONS: Array<{ num: string; title: string; content: string | string[] }> = [
  {
    num: "1",
    title: "Information We Collect",
    content: [
      "Shopify Store Data: Your myshopify.com domain, shop name, owner email, and active theme details.",
      "App Activity & Section Data: Identifiers of installed sections, bookmarked/saved sections, and imported homepage templates.",
      "AI Studio Inputs: Product keywords, names, and text prompts submitted in AI Studio (processed statelessly to generate copy).",
      "Billing & Subscription Data: Subscription plan tier (Free or Pro) and purchase status via Shopify's official Billing API.",
    ],
  },
  {
    num: "2",
    title: "How We Use Your Information",
    content: [
      "To inject, install, and update Liquid theme sections directly into your active Shopify theme files via Shopify Admin APIs.",
      "To maintain your bookmarked/saved sections library and custom configuration settings across theme changes.",
      "To generate AI promotional headlines, product benefit bullets, and marketing copy inside AI Studio.",
      "To manage your plan features (Free vs Pro) and process customer support inquiries.",
    ],
  },
  {
    num: "3",
    title: "Data Storage & Security",
    content: "All data transferred between Shopify, your web browser, and Prime Section Hub servers is encrypted using industry-standard SSL/TLS protocols. We store only the minimal necessary merchant data on secured PostgreSQL databases and NEVER sell, rent, or trade merchant or customer personal data to third parties.",
  },
  {
    num: "4",
    title: "GDPR, CCPA & Merchant Data Rights",
    content: [
      "Right to Access: Merchants may request a complete copy of all store data stored by Prime Section Hub.",
      "Right to Erasure (Right to be Forgotten): Merchants may request full deletion of store data upon app uninstallation.",
      "Automatic Cleanup: Upon uninstalling the app, cached store records and section logs are automatically purged according to Shopify App Store data retention standards.",
    ],
  },
  {
    num: "5",
    title: "Contact & Privacy Support",
    content: "If you have any questions regarding this Privacy Policy or wish to submit a data privacy request, please contact our support team at mitulzalavadiya10@gmail.com.",
  },
];

const TERMS_SECTIONS: Array<{ num: string; title: string; content: string | string[] }> = [
  {
    num: "1",
    title: "Agreement & Acceptance of Terms",
    content: "By installing or using Prime Section Hub from the Shopify App Store or inside your Shopify Admin, you agree to be bound by these Terms of Service. If you do not agree to these terms, please uninstall the App immediately.",
  },
  {
    num: "2",
    title: "Service Description & License Grant",
    content: [
      "Prime Section Hub grants you a non-exclusive, non-transferable, revocable license to access, download, and install our Liquid theme sections, homepage templates, and AI tools on the specific Shopify store where the App is installed.",
      "Free sections are available to all installed stores at no cost.",
      "Pro sections, templates, and premium AI features are unlocked via monthly Pro subscriptions or one-time section purchases.",
    ],
  },
  {
    num: "3",
    title: "Intellectual Property & Code License",
    content: [
      "All Liquid code, CSS, JS scripts, design systems, assets, and templates provided by Prime Section Hub remain the exclusive intellectual property of Mitul Zalavadiya (Prime Section Hub).",
      "Permitted Use: You are permitted to customize section colors, fonts, text, images, and settings for your store's commercial operations.",
      "Prohibited Use: You MAY NOT resell, redistribute, sub-license, share, or publish Prime Section Hub Liquid section code, templates, or assets to third parties, agencies, or other Shopify stores.",
    ],
  },
  {
    num: "4",
    title: "Shopify Billing & Charges",
    content: [
      "All financial transactions, subscriptions, and one-time section unlocks are billed safely and transparently through Shopify's official Billing API.",
      "Charges will appear directly on your regular monthly Shopify invoice.",
    ],
  },
  {
    num: "5",
    title: "Store Performance & Theme Compatibility",
    content: "Our sections are built and tested to comply with Shopify Online Store 2.0 standards and maintain high Lighthouse performance scores. Merchants are responsible for ensuring third-party app scripts on their theme do not conflict with theme layouts.",
  },
  {
    num: "6",
    title: "Uninstallation & Cancellation",
    content: "You can cancel your subscription and stop using the App anytime by uninstalling Prime Section Hub from your Shopify Admin -> Apps menu. Recurring billing stops immediately upon uninstallation.",
  },
];

function RenderSectionPreview({ sec }: { sec: Section }) {
  const asset = SECTION_PREVIEW_ASSETS[sec.id] || sec.previewImage;

  if (!asset) {
    return (
      <div style={{ height: "180px", background: "#f1f2f4", display: "flex", alignItems: "center", justifyContent: "center", color: "#616161", fontWeight: 600, padding: 16, textAlign: "center" }}>
        {sec.name}
      </div>
    );
  }

  const isVideo = asset.endsWith(".mp4") || asset.endsWith(".webm");
  return (
    <div style={{ width: "100%", height: "180px", position: "relative", overflow: "hidden" }}>
      {isVideo ? (
        <LazyVideo
          src={asset}
          sectionName={sec.name}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <LazyMediaImage
          src={asset}
          alt={sec.name}
          sectionName={sec.name}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      )}
    </div>
  );
}

export default function HelpPage() {
  const { t, i18n } = useTranslation();
  const { saved = [], sections = [] } = useLoaderData<typeof loader>();

  const translatedSections = useMemo(
    () => (sections as Section[]).map((s) => withTranslatedSection(s, t)),
    [sections, t, i18n.language]
  );

  const faqs = useMemo(() => {
    const items = t("help.faq_items", { returnObjects: true });
    return Array.isArray(items) ? items as Array<{ cat: string; q: string; a: string }> : [];
  }, [t, i18n.language]);

  const faqCategories = useMemo(
    () =>
      FAQ_CATEGORY_IDS.map((id) => ({
        id,
        label: t(`help.faq_cat_${id === "all" ? "all" : id.replace(/-/g, "_")}`),
      })),
    [t, i18n.language]
  );
  const fetcher = useFetcher<typeof action>();
  const navigate = useNavigate();

  const [selectedTabIndex, setSelectedTabIndex] = useState(0);
  const [savedFilter, setSavedFilter] = useState<"saved" | "all">("saved");
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set(saved.map((s: any) => s.sectionId)));
  const [faqCategory, setFaqCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  // Section location guide modal state
  const [locationModalSection, setLocationModalSection] = useState<Section | null>(null);

  const fetcherData = fetcher.data as any;

  useEffect(() => {
    if (!fetcherData) return;
    if (fetcherData.saved) {
      setSavedIds((prev) => new Set([...prev, fetcherData.sectionId]));
    }
    if (fetcherData.unsaved) {
      setSavedIds((prev) => {
        const next = new Set(prev);
        next.delete(fetcherData.sectionId);
        return next;
      });
    }
  }, [fetcherData]);

  const toggleSaveSection = (sec: Section) => {
    fetcher.submit(
      {
        actionType: "toggle_save",
        sectionId: sec.id,
        sectionName: sec.name,
        category: sec.category,
      },
      { method: "POST" }
    );
  };

  const tabs = [
    { id: "saved", content: t("help.tab_saved", { count: savedIds.size }) },
    { id: "faq", content: t("help.tab_faq") },
    { id: "privacy", content: t("help.tab_privacy") },
    { id: "terms", content: t("help.tab_terms") },
  ];

  const displaySavedSections = savedFilter === "saved"
    ? translatedSections.filter((s) => savedIds.has(s.id))
    : translatedSections;

  const filteredFaqs = faqs.filter((f) => {
    const matchCat = faqCategory === "all" || f.cat === faqCategory;
    const matchSearch = !searchQuery || f.q.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchSearch;
  });

  return (
    <Page>
      <div style={{ maxWidth: "1080px", margin: "0 auto" }}>
        <Box paddingBlockEnd="400">
          <InlineStack align="space-between" blockAlign="center" wrap gap="300">
            <BlockStack gap="100">
              <Text as="h1" variant="headingLg" fontWeight="bold">
                {t("help.title")}
              </Text>
              <Text as="p" variant="bodyMd" tone="subdued">
                {t("help.subtitle")}
              </Text>
            </BlockStack>
            <InlineStack gap="200" align="center" blockAlign="center">
              <LanguageSwitcher compact />
              <Button variant="primary" onClick={() => navigate("/app/sections")}>
                {t("help.explore_catalog_btn")}
              </Button>
            </InlineStack>
          </InlineStack>
        </Box>

        <Layout>
          <Layout.Section>
            <Card padding="0">
              <Tabs tabs={tabs} selected={selectedTabIndex} onSelect={setSelectedTabIndex}>
                <Box padding="400">
                  {/* ── TAB 0: SAVED SECTIONS ── */}
                  {selectedTabIndex === 0 && (
                    <BlockStack gap="400">
                      <InlineStack gap="200">
                        <Button
                          pressed={savedFilter === "saved"}
                          onClick={() => setSavedFilter("saved")}
                        >
                          {t("help.bookmarked", { count: savedIds.size })}
                        </Button>
                        <Button
                          pressed={savedFilter === "all"}
                          onClick={() => setSavedFilter("all")}
                        >
                          {t("help.all_available", { count: translatedSections.length })}
                        </Button>
                      </InlineStack>

                      {displaySavedSections.length === 0 ? (
                        <EmptyState
                          heading={t("help.no_saved_sections")}
                          image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
                          action={{
                            content: t("help.empty_saved_action"),
                            onAction: () => navigate("/app/sections"),
                          }}
                        >
                          <p>{t("help.empty_saved_desc")}</p>
                        </EmptyState>
                      ) : (
                        <Grid>
                          {displaySavedSections.map((sec: Section) => {
                            const isSaved = savedIds.has(sec.id);
                            return (
                              <Grid.Cell key={sec.id} columnSpan={{ xs: 6, sm: 6, md: 4, lg: 4, xl: 4 } as any}>
                                <Card padding="0">
                                  <div style={{ position: "relative" }}>
                                    <RenderSectionPreview sec={sec} />
                                    <button
                                      type="button"
                                      onClick={() => toggleSaveSection(sec)}
                                      style={{
                                        position: "absolute",
                                        top: 10,
                                        right: 10,
                                        width: 32,
                                        height: 32,
                                        borderRadius: "50%",
                                        background: "#ffffff",
                                        border: "1px solid #e3e3e3",
                                        color: isSaved ? "#e11d48" : "#8c8c8c",
                                        fontSize: 16,
                                        cursor: "pointer",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        boxShadow: "0 2px 6px rgba(0,0,0,0.1)",
                                      }}
                                    >
                                      {isSaved ? "♥" : "♡"}
                                    </button>
                                  </div>

                                  <Box padding="300">
                                    <BlockStack gap="200">
                                      <InlineStack align="space-between" blockAlign="center">
                                        <Badge tone="info">{sec.category}</Badge>
                                        <Badge tone={sec.tier === "free" ? "success" : "attention"}>
                                          {sec.tier === "free" ? t("help.free_badge") : t("help.pro_badge")}
                                        </Badge>
                                      </InlineStack>

                                      <h3
                                        style={{
                                          fontSize: "14px",
                                          fontWeight: 700,
                                          color: "#1a1a1a",
                                          margin: 0,
                                          display: "-webkit-box",
                                          WebkitLineClamp: 1,
                                          WebkitBoxOrient: "vertical",
                                          overflow: "hidden",
                                          textOverflow: "ellipsis",
                                          lineHeight: "1.3",
                                          maxHeight: "19px",
                                        }}
                                      >
                                        {sec.name}
                                      </h3>

                                      <p
                                        style={{
                                          fontSize: "12.5px",
                                          color: "#616161",
                                          margin: 0,
                                          lineHeight: "1.45",
                                          display: "-webkit-box",
                                          WebkitLineClamp: 2,
                                          WebkitBoxOrient: "vertical",
                                          overflow: "hidden",
                                          textOverflow: "ellipsis",
                                          maxHeight: "36px",
                                        }}
                                      >
                                        {sec.description}
                                      </p>

                                      <div style={{ marginTop: 8 }}>
                                        <Button
                                          fullWidth
                                          variant="secondary"
                                          onClick={() => setLocationModalSection(sec)}
                                        >
                                          Explore Location & Path
                                        </Button>
                                      </div>
                                    </BlockStack>
                                  </Box>
                                </Card>
                              </Grid.Cell>
                            );
                          })}
                        </Grid>
                      )}
                    </BlockStack>
                  )}

                  {/* ── TAB 1: HELP & FAQS ── */}
                  {selectedTabIndex === 1 && (
                    <BlockStack gap="400">
                      <TextField
                        label={t("help.search_questions")}
                        labelHidden
                        placeholder={t("help.search_placeholder")}
                        value={searchQuery}
                        onChange={setSearchQuery}
                        clearButton
                        onClearButtonClick={() => setSearchQuery("")}
                        autoComplete="off"
                      />

                      <InlineStack gap="200" wrap>
                        {faqCategories.map((cat) => (
                          <Button
                            key={cat.id}
                            size="medium"
                            pressed={faqCategory === cat.id}
                            onClick={() => setFaqCategory(cat.id)}
                          >
                            {cat.label}
                          </Button>
                        ))}
                      </InlineStack>

                      <Divider />

                      {filteredFaqs.length === 0 ? (
                        <Text as="p" tone="subdued">
                          {t("billing.no_matching_faq")}
                        </Text>
                      ) : (
                        <BlockStack gap="300">
                          {filteredFaqs.map((faq, idx) => {
                            const isOpen = openFaqIndex === idx;
                            return (
                              <Card key={idx}>
                                <div
                                  style={{ cursor: "pointer" }}
                                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                                >
                                  <InlineStack align="space-between" blockAlign="center">
                                    <Text as="h4" variant="headingSm" fontWeight="semibold">
                                      {faq.q}
                                    </Text>
                                    <Text as="span" variant="headingSm" tone="subdued">
                                      {isOpen ? "−" : "+"}
                                    </Text>
                                  </InlineStack>

                                  {isOpen && (
                                    <div style={{ marginTop: 12 }}>
                                      <Text as="p" variant="bodyMd" tone="subdued">
                                        {faq.a}
                                      </Text>
                                    </div>
                                  )}
                                </div>
                              </Card>
                            );
                          })}
                        </BlockStack>
                      )}
                    </BlockStack>
                  )}

                  {/* ── TAB 2: PRIVACY POLICY ── */}
                  {selectedTabIndex === 2 && (
                    <BlockStack gap="400">
                      <Text as="h2" variant="headingLg" fontWeight="bold">
                        {t("help.privacy_title", { defaultValue: "Privacy Policy" })}
                      </Text>
                      <Text as="p" variant="bodySm" tone="subdued">
                        {t("help.privacy_updated", { defaultValue: "Last updated: May 25, 2026" })}
                      </Text>
                      <Divider />
                      {((t("help.privacy_sections", { returnObjects: true, defaultValue: PRIVACY_SECTIONS }) as any[]) || PRIVACY_SECTIONS).map((sec: any) => (
                        <BlockStack gap="200" key={sec.num}>
                          <Text as="h3" variant="headingSm" fontWeight="bold">
                            {sec.num}. {sec.title}
                          </Text>
                          {Array.isArray(sec.content) ? (
                            <BlockStack gap="100">
                              {sec.content.map((item: string, i: number) => (
                                <Text key={i} as="p" variant="bodyMd" tone="subdued">
                                  • {item}
                                </Text>
                              ))}
                            </BlockStack>
                          ) : (
                            <Text as="p" variant="bodyMd" tone="subdued">
                              {sec.content}
                            </Text>
                          )}
                        </BlockStack>
                      ))}
                    </BlockStack>
                  )}

                  {/* ── TAB 3: TERMS OF SERVICE ── */}
                  {selectedTabIndex === 3 && (
                    <BlockStack gap="400">
                      <Text as="h2" variant="headingLg" fontWeight="bold">
                        {t("help.terms_title", { defaultValue: "Terms of Service" })}
                      </Text>
                      <Text as="p" variant="bodySm" tone="subdued">
                        {t("help.terms_updated", { defaultValue: "Last updated: May 25, 2026" })}
                      </Text>
                      <Divider />
                      {((t("help.terms_sections", { returnObjects: true, defaultValue: TERMS_SECTIONS }) as any[]) || TERMS_SECTIONS).map((sec: any) => (
                        <BlockStack gap="200" key={sec.num}>
                          <Text as="h3" variant="headingSm" fontWeight="bold">
                            {sec.num}. {sec.title}
                          </Text>
                          {Array.isArray(sec.content) ? (
                            <BlockStack gap="100">
                              {sec.content.map((item: string, i: number) => (
                                <Text key={i} as="p" variant="bodyMd" tone="subdued">
                                  • {item}
                                </Text>
                              ))}
                            </BlockStack>
                          ) : (
                            <Text as="p" variant="bodyMd" tone="subdued">
                              {sec.content}
                            </Text>
                          )}
                        </BlockStack>
                      ))}
                    </BlockStack>
                  )}
                </Box>
              </Tabs>
            </Card>
          </Layout.Section>
        </Layout>

        {/* ── SECTION LOCATION & INSTALLATION GUIDE MODAL ── */}
        {locationModalSection && (() => {
          const translatedSection = withTranslatedSection(locationModalSection, t);
          const locationInfo = getSectionLocationInfo(translatedSection);
          const asset = SECTION_PREVIEW_ASSETS[locationModalSection.id] || locationModalSection.previewImage;
          const isVideo = asset && (asset.endsWith(".mp4") || asset.endsWith(".webm"));

          return (
            <Modal
              open={Boolean(locationModalSection)}
              onClose={() => setLocationModalSection(null)}
              title={t("help.location_modal_title")}
              primaryAction={{
                content: locationInfo.type === "template" ? t("help.location_go_templates") : t("help.location_go_sections"),
                onAction: () => {
                  const search = typeof window !== "undefined" ? (window.location.search || "") : "";
                  const target = locationInfo.path.includes("?")
                    ? `${locationInfo.path}&${search.replace("?", "")}`
                    : `${locationInfo.path}${search}`;
                  navigate(target);
                  setLocationModalSection(null);
                },
              }}
              secondaryActions={[
                {
                  content: t("common.close"),
                  onAction: () => setLocationModalSection(null),
                },
              ]}
            >
              <Modal.Section>
                <BlockStack gap="400">
                  <div style={{ borderRadius: "10px", overflow: "hidden", background: "#f1f2f4", height: "180px" }}>
                    {isVideo ? (
                      <video autoPlay loop muted playsInline src={asset} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : asset ? (
                      <img src={asset} alt={translatedSection.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", fontWeight: 600, color: "#616161" }}>
                        {translatedSection.name}
                      </div>
                    )}
                  </div>

                  <InlineStack align="space-between" blockAlign="center">
                    <Text as="h3" variant="headingMd" fontWeight="bold">
                      {translatedSection.name}
                    </Text>
                    <InlineStack gap="200">
                      <Badge tone="info">{translatedSection.category}</Badge>
                      <Badge tone={translatedSection.tier === "free" ? "success" : "attention"}>
                        {translatedSection.tier === "free" ? t("help.free_badge") : t("help.pro_badge")}
                      </Badge>
                    </InlineStack>
                  </InlineStack>

                  <Text as="p" variant="bodyMd" tone="subdued">
                    {translatedSection.description}
                  </Text>

                  <Box padding="400" background="bg-surface-secondary" borderRadius="300">
                    <BlockStack gap="200">
                      <Text as="h4" variant="headingSm" fontWeight="bold">
                        📍 {t("help.location_label")} {locationInfo.locationName}
                      </Text>
                      <Text as="p" variant="bodySm" fontWeight="semibold">
                        {locationInfo.details}
                      </Text>
                      <Text as="p" variant="bodySm" tone="subdued">
                        {locationInfo.instructions}
                      </Text>
                    </BlockStack>
                  </Box>
                </BlockStack>
              </Modal.Section>
            </Modal>
          );
        })()}
      </div>
    </Page>
  );
}
