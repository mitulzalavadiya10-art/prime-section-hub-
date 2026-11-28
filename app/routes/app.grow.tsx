import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useLoaderData, useFetcher, useSearchParams, useNavigate } from "react-router";
import { useState, useEffect, useRef } from "react";
import { authenticate, apiVersion } from "../shopify.server";
import db from "../db.server";
import { getShopPlan } from "../subscription.server";
import { getCached, setCached, invalidateShopCache } from "../utils/cache.server";
import { planCanAccess } from "../data/plans";
import { SECTIONS } from "../data/sections";
import { getFreeSectionConfig, getSectionDetails } from "../utils/freeSectionHelper.server";

import browserIcon from "../assets/images/browser.png";
import mailInboxIcon from "../assets/images/mail-inbox-app.png";
import starIcon from "../assets/images/star.svg";

import { Page } from "@shopify/polaris";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../components/LanguageSwitcher";

import { CDN } from "~/constants/cdn";

const SECTION_PREVIEW_ASSETS: Record<string, string> = {
  "ambient-category-accordion": `${CDN}/ambient-category-tabs/1792578223340-Ambient_Category_Tabs-3.mp4`,
  "sticky-spread-story-zoom": `${CDN}/spread-zoom-story/1792562020479-Spread_Zoom_Story-1.mp4`,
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
  "sticky-duo-hero-product-grid": `${CDN}/sticky-duo-hero-product-grid/sticky-duo-hero-product-grid.mp4`,
  "shoppable-lookbook-hotspots": `${CDN}/shoppable-lookbook-hotspots/shoppable-lookbook-hotspot.png`,
  "beauty-essentials-accordion": `${CDN}/beauty-essentials-accordion/beauty-essentials-according.mp4`,
  "botanical-routine-showcase": `${CDN}/botanical-routine-showcase/botanical-routine-showcase.mp4`,
  "luxury-vertical-title-category-grid": `${CDN}/luxury-vertical-title-category-grid/luxury-category-grid.png`,
  "spa-beauty-service-showcase": `${CDN}/spa-beauty-service-showcase/spa-beauty-service-showcase.png`,
  "luxury-expandable-banner-grid": `${CDN}/luxury-expandable-banner-grid/luxury-expandable-banner-grid.mp4`,
  "arch-category-hover-showcase": `${CDN}/arch-category-hover-showcase/arch-category-hover-showcase.mp4`,
  "luxury-deals-countdown": `${CDN}/luxury-deals-countdown/luxury-deals-countdown.png`,
  "editorial-beauty-trio": `${CDN}/editorial-beauty-trio/editorial-beauty-trio.png`,
  "nature-care-about-us": `${CDN}/nature-care-about-us/nature-care-about-us.png`,
  "luxury-mosaic-categories": `${CDN}/luxury-mosaic-categories/luxury-mosaic-categories.png`,
  "curated-category-mosaic": `${CDN}/curated-category-mosaic/curated-category-mosaic.png`,
  "product-video-showcase": `${CDN}/product-video-showcase/video-1.mp4`,
  "editorial-craft-spotlight": `${CDN}/editorial-craft-spotlight/editorial-craft-spotlight.png`,
  "editorial-review-card-showcase": `${CDN}/editorial-review-card-showcase/editorial-review-card-showcase.png`,
  "editorial-enduring-value-grid": `${CDN}/editorial-enduring-value-grid/editorial-enduring-value-grid.png`,
  "editorial-latest-stories-grid": `${CDN}/editorial-latest-stories-grid/editorial-latest-stories-grid.png`,
  "luxury-feelings-editorial-footer": `${CDN}/luxury-feelings-editorial-footer/feelings-editorial-footer.png`,
  "editorial-category-hover-showcase": `${CDN}/editorial-category-hover-showcase/editorial-category-hover-video.mp4`,
  "luxury-omniva-mega-header": `${CDN}/luxury-omniva-mega-header/luxury-omniva-mega-header.gif`,
  "luxury-prestige-announcement-bar": `${CDN}/luxury-prestige-announcement-bar/prestige-announcement-bar.png`,
  "luxury-omniva-footer": `${CDN}/luxury-omniva-footer/omniva-luxury-footer.png`,
  "luxury-trust-features-bar": `${CDN}/luxury-trust-features-bar/trust-features-bar.png`,
  "luxury-editorial-blog-slider": `${CDN}/luxury-editorial-blog-slider/editorial-blog-slider.png`,
  "luxury-split-testimonial-cards": `${CDN}/luxury-split-testimonial-cards/split-testimonial-cards.png`,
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
  "editorial-newsletter": `${CDN}/editorial-newsletter/editorial-newsletter.png`,
  "brand-story-grid": `${CDN}/brand-story-grid/brand-story-grid.png`,
  "interactive-story-tabs": `${CDN}/interactive-story-tabs/interactive-story-tabs.png`,
  "editorial-press-quotes": `${CDN}/editorial-press-quotes/editorial-press-quotes.png`,
  "quiet-craft-editorial-split": `${CDN}/quiet-craft-editorial-split/quiet-craft-split.png`,
  "timeless-collections-grid": `${CDN}/timeless-collections-grid/timeless-collections-grid.png`,
  "editorial-lookbook-slider": `${CDN}/editorial-lookbook-slider/editorial-lookbook-slider.png`,
  "stretch-event-countdown": `${CDN}/stretch-event-countdown/stretch-event-countdown.png`,
  "stiletto-chic-hero": `${CDN}/stiletto-chic-hero/stiletto-chic-hero.png`,
  "photo-review-carousel": `${CDN}/photo-review-carousel/photo-review-carousel-preview.png`,
  "animated-countdown-timer": `${CDN}/animated-countdown-timer/countdown-alt.png`,
  "premium-split-testimonials": `${CDN}/premium-split-testimonials/split-testimonials-alt.png`,
  "hover-image-showcase": `${CDN}/hover-image-showcase/hover-image-showcase-preview.mp4`,
  "staggered-reviews": `${CDN}/staggered-reviews/staggered-reviews-preview.png`,
  "luxury-story-parallax": `${CDN}/luxury-story-parallax/luxury-story-parallax-preview.png`,
  "shop-by-shape": `${CDN}/shop-by-shape/shop-by-shape.gif`,
  "shop-by-category": `${CDN}/shop-by-category/shop-by-category-preview.png`,
  "promo-split-banner": `${CDN}/promo-split-banner/promo-split-banner.png`,
  "dynamic-hero-slider": `${CDN}/dynamic-hero-slider/dynamic-hero-slider.png`,
  "collections-showcase": `${CDN}/collections-showcase/collections-showcase-preview.png`,
  "trend-report-slider": `${CDN}/trend-report-slider/trend-report-slider-preview.png`,
  "sticky-collection-slider": `${CDN}/sticky-collection-slider/sticky-collection-slider-preview.png`,
  "collection-arch-slider": `${CDN}/collection-arch-slider/arch-slider-collection.gif`,
  "fully-customizable-reels-section": `${CDN}/fully-customizable-reels-section/fully-customizable-reels-section.mp4`,
  "shoppable-reels": `${CDN}/shoppable-reels/shoppable-reels-preview.png`,
  "floating-mini-reel": `${CDN}/floating-mini-reel/small-reel.gif`,
  "loved-by-customers": `${CDN}/loved-by-customers/loved-by-customers.png`,
  "before-after-slider": `${CDN}/before-after-slider/before-after-slider-preview.png`,
  "logo-marquee-ticker": `${CDN}/logo-marquee-ticker/logo-marquee-ticker-preview.png`,
  "jewelry-reveal-text": `${CDN}/jewelry-reveal-text/text-animation.gif`,
  "custom-about-excellence": `${CDN}/custom-about-excellence/about-excellence.png`,
  "custom-elephant-newsletter": `${CDN}/custom-elephant-newsletter/elephant-newsletter.png`,
  "custom-features-bar": `${CDN}/custom-features-bar/custom-trust-features.png`,
  "discover-shapes-slider": `${CDN}/discover-shapes-slider/discover-shapes-slider.gif`,
  "bulletproof-footer": `${CDN}/bulletproof-footer/footer-image.png`,
  "grown-brilliance-footer": `${CDN}/grown-brilliance-footer/gb-footer.png`,
  "build-your-ring-banner": `${CDN}/build-your-ring-banner/build-you-ring.gif`,
  "theory-hero-banner": `${CDN}/theory-hero-banner/theory-hero-banner.png`,
  "alo-split-promo": `${CDN}/alo-split-promo/alo-hero-section.png`,
  "purevea-glass-split": `${CDN}/purevea-glass-split/purevea-glass-split.png`,
  "stiletto-dynamic-hero": `${CDN}/stiletto-dynamic-hero/stiletto-dynamic-hero-ezgif.com-video-to-gif-converter.gif`,
  "editorial-image-ticker": `${CDN}/editorial-image-ticker/logo-marquee-ticker-preview.png`,
  "maison-editorial-mosaic": `${CDN}/maison-editorial-mosaic/maison-editorial-mosaic.png`,
  "release-tabbed-collection-slider": `${CDN}/release-tabbed-collection-slider/release-tabbed-collection-slider.png`,
  "scroll-before-after-transform": `${CDN}/scroll-before-after-transform/scroll-driven-beforeafter-transform.gif`,
  "diff-shape-bubbles-slider": `${CDN}/diff-shape-bubbles-slider/diff-shape-bubbles-slider.gif`,
  "fj-split-duo-banner": `${CDN}/fj-split-duo-banner/fernando-jorge-split.png`,
  "buccellati-category-carousel": `${CDN}/buccellati-category-carousel/buccellati-categories.gif`,
  "debeers-collections-grid": `${CDN}/debeers-collections-grid/debeers-jewellery-grid.png`,
  "celebshine-about-iconic": `${CDN}/celebshine-about-iconic/celebshine-about-iconic-story-desktop.png`,
  "botanical-brand-showcase": `${CDN}/botanical-brand-showcase/botanical-brand-showcase-1-desktop.png`,
  "inline-image-text": `${CDN}/inline-image-text/inline-image-text.png`,
  "sticky-scroll-images": `${CDN}/sticky-scroll-images/sticky-scroll-images.mp4`,
  "minimal-product-grid": `${CDN}/minimal-product-grid/minimal-product-grid.png`,
  "brand-mission-statement": `${CDN}/brand-mission-statement/brand-goal-statement.png`,
  "fj-trending-spotlight": `${CDN}/fj-trending-spotlight/curated-trending-duo.png`,
  "sticky-story-showcase": `${CDN}/sticky-story-showcase/sticky-story-showcase-video.mp4`,
  "interactive-lookbook-hotspots": `${CDN}/interactive-lookbook-hotspots/shop-the-look-hotspots.png`,
  "luxury-countdown-hero": `${CDN}/luxury-countdown-hero/luxury-countdown-hero.png`,
  "artisan-craft-story-banner": `${CDN}/artisan-craft-story-banner/artisan-craft-story-banner.png`,
  "editorial-magazine-grid": `${CDN}/editorial-magazine-grid/editorial-magazine-grid.png`,
  "luxury-animated-announcement-bar": `${CDN}/luxury-animated-announcement-bar/luxury-announcement-bar.png`,
  "luxury-avatar-quote-slider": `${CDN}/luxury-avatar-quote-slider/luxury-avatar-quote-slider.png`,
  "luxury-instagram-gallery": `${CDN}/luxury-instagram-gallery/luxury-instagram-gallery.png`,
  "prestige-luxury-footer": `${CDN}/prestige-luxury-footer/prestige-luxury-footer.png`,
  "luxury-dynamic-header": `${CDN}/luxury-dynamic-header/luxury-dynamic-header.png`,
  "scrolling-announcement-bar": `${CDN}/scrolling-announcement-bar/scrolling-announcement-bar.png`,
  "luxury-stroke-marquee": `${CDN}/luxury-stroke-marquee/luxury-stroke-marquee.png`,
  "luxury-tabbed-product-showcase": `${CDN}/luxury-tabbed-product-showcase/top-selling-showcase-updated.png`,
  "luxury-mix-match-bundle": `${CDN}/luxury-mix-match-bundle/mix-&-match-lookbook-updated.png`,
  "explore-icons-product-grid": `${CDN}/explore-icons-product-grid/explore-icons-product-grid.png`,
  "luxury-editorial-product-spotlight": `${CDN}/luxury-editorial-product-spotlight/luxury-editorial-spotlight.png`,
  "interactive-scratch-modal-popup": `${CDN}/interactive-scratch-modal-popup/scratch-card-modal-popup-1.png`,
};

const HeartIcon = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    className={className}
    style={{ width: "16px", height: "16px", display: "inline-block", verticalAlign: "middle" }}
  >
    <path d="M17.5,1.917a6.4,6.4,0,0,0-5.5,3.3,6.4,6.4,0,0,0-5.5-3.3A6.8,6.8,0,0,0,0,8.967c0,4.547,4.786,9.513,8.8,12.88a4.974,4.974,0,0,0,6.4,0C19.214,18.48,24,13.514,24,8.967A6.8,6.8,0,0,0,17.5,1.917Zm-3.585,18.4a2.973,2.973,0,0,1-3.83,0C4.947,16.006,2,11.87,2,8.967a4.8,4.8,0,0,1,4.5-5.05A4.8,4.8,0,0,1,11,8.967a1,1,0,0,0,2,0,4.8,4.8,0,0,1,4.5-5.05A4.8,4.8,0,0,1,22,8.967C22,11.87,19.053,16.006,13.915,20.313Z" />
  </svg>
);

// --- LOADER ------------------------------------------------------------------
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const shop = session.shop;

  const cacheKey = `grow_loader_${shop}`;
  const cachedData = getCached<any>(cacheKey);
  if (cachedData) {
    return cachedData;
  }

  // Wrap all DB calls  -  if Neon is temporarily unreachable (cold start / timeout),
  // return safe empty defaults instead of crashing the entire page.
  let plan: any = "free";
  let ideas: any[] = [];
  let votedIdeaIds: string[] = [];
  let monthlyFreeSection: any = {};
  let hasClaimed = false;
  let isInstalled = false;
  let customRequests: any[] = [];
  let storeEnquiries: any[] = [];
  let timeLeftSeconds = 0;
  let dbError = false;
  let email = "N/A";
  let deepLink = "";

  try {
    const [
      dbPlan,
      sub,
      dbIdeas,
      votes,
      freeConfig,
      purchases,
      installedSections,
      dbRequests,
      dbEnquiries,
      themeJson
    ] = await Promise.all([
      getShopPlan(shop),
      db.shopSubscription.findUnique({
        where: { shop },
        select: { merchantEmail: true },
      }).catch(() => null),
      db.sectionIdea.findMany({
        orderBy: { votes: "desc" },
        take: 25,
        include: { SectionVote: true },
      }).catch(() => []),
      db.sectionVote.findMany({
        where: { shop },
        select: { ideaId: true },
      }).catch(() => []),
      getFreeSectionConfig().catch(() => ({ currentSectionId: "collection-arch-slider", timeLeftSeconds: 0, nextSectionId: "" })),
      db.sectionPurchase.findMany({
        where: { shop, status: "active" },
        select: { sectionId: true },
      }).catch(() => []),
      db.installedSection.findMany({
        where: { shop, isActive: true },
        select: { sectionId: true },
      }).catch(() => []),
      db.customSectionRequest.findMany({
        where: { shop },
        orderBy: { createdAt: "desc" },
        take: 15,
      }).catch(() => []),
      db.customStoreEnquiry.findMany({
        where: { shop },
        orderBy: { createdAt: "desc" },
        take: 15,
      }).catch(() => []),
      fetch(`https://${shop}/admin/api/${apiVersion}/themes.json`, {
        headers: { "X-Shopify-Access-Token": session.accessToken as string },
      }).then((res) => (res.ok ? res.json() : null)).catch(() => null)
    ]);

    plan = dbPlan;
    if (sub?.merchantEmail) {
      email = sub.merchantEmail;
    }

    ideas = dbIdeas;
    if (ideas.length === 0) {
      ideas = [
        {
          id: "idea_1",
          title: "Multi-Product Shoppable Video Grid",
          description: "Display multiple videos in a responsive, gorgeous grid. Clicking any video opens a product slider drawer.",
          votes: 12,
          status: "open",
          SectionVote: [],
        },
        {
          id: "idea_2",
          title: "Bento Grid Promotion Layout",
          description: "A modular grid structure inspired by Apple's design. Supports videos, images, reviews, and interactive purchase buttons.",
          votes: 9,
          status: "open",
          SectionVote: [],
        },
        {
          id: "idea_3",
          title: "Sticky Drawer Cart with Progress Milestones",
          description: "Slide-out shopping drawer with animated progress lines for Free Shipping, active coupon targets, and mystery gifts.",
          votes: 7,
          status: "building",
          SectionVote: [],
        },
        {
          id: "idea_4",
          title: "Dynamic Before/After Comparison Slider",
          description: "Split-screen drag-to-reveal layout. Perfect for highlighting skincare results, product details, or material comparisons.",
          votes: 5,
          status: "open",
          SectionVote: [],
        },
        {
          id: "idea_5",
          title: "Interactive Size Calculator Accordion",
          description: "Help customers calculate their precise sizing using built-in interactive input fields directly on the product detail block.",
          votes: 4,
          status: "completed",
          SectionVote: [],
        },
      ];
    }

    votedIdeaIds = votes.map((v) => v.ideaId);
    timeLeftSeconds = freeConfig.timeLeftSeconds;
    const baseDetails = getSectionDetails(freeConfig.currentSectionId);
    monthlyFreeSection = {
      ...baseDetails,
      previewImage: SECTION_PREVIEW_ASSETS[baseDetails.id] || undefined,
    };

    const purchaseIds = new Set(purchases.map((p: any) => p.sectionId));
    const installedIds = new Set(installedSections.map((s: any) => s.sectionId));

    hasClaimed = purchaseIds.has(monthlyFreeSection.id);
    isInstalled = installedIds.has(monthlyFreeSection.id);

    customRequests = dbRequests;
    storeEnquiries = dbEnquiries;

    const themes = themeJson?.themes || [];
    const mainTheme = themes.find((t: any) => t.role === "main") || themes[0];
    if (mainTheme?.id) {
      deepLink = `https://${shop}/admin/themes/${mainTheme.id}/editor`;
    }

  } catch (err) {
    console.error("[grow loader] DB unreachable  -  returning fallback data:", err);
    dbError = true;
  }

  const result = {
    shop,
    plan,
    ideas,
    votedIdeaIds,
    monthlyFreeSection,
    hasClaimed,
    isInstalled,
    customRequests,
    storeEnquiries,
    email,
    timeLeftSeconds,
    dbError,
    deepLink,
  };

  return setCached(cacheKey, result, 120000);
};

export const shouldRevalidate = ({ formMethod, actionResult }: any) => {
  if (formMethod && formMethod !== "GET") return true;
  if (actionResult) return true;
  return false;
};

// --- ACTION ------------------------------------------------------------------
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const shop = session.shop;
  invalidateShopCache(shop);
  const accessToken = session.accessToken;
  const formData = await request.formData();
  const actionType = formData.get("actionType") as string;

  if (actionType === "vote") {
    const ideaId = formData.get("ideaId") as string;
    const forceSwitch = formData.get("forceSwitch") === "true";
    const removeVote = formData.get("removeVote") === "true";
    if (!ideaId) return { error: "Idea ID is required" };

    try {
      const existingVote = await db.sectionVote.findFirst({
        where: { shop },
      });

      if (existingVote) {
        // Option 1: Remove existing vote
        if (existingVote.ideaId === ideaId || removeVote) {
          await db.sectionVote.delete({
            where: { id: existingVote.id },
          });
          await db.sectionIdea.update({
            where: { id: existingVote.ideaId },
            data: { votes: { decrement: 1 } },
          });
          return { success: "Vote withdrawn! Your 1 vote is now available to cast again.", votedId: null };
        }

        // Option 2: Switch vote to new idea
        if (forceSwitch) {
          await db.sectionVote.delete({
            where: { id: existingVote.id },
          });
          await db.sectionIdea.update({
            where: { id: existingVote.ideaId },
            data: { votes: { decrement: 1 } },
          });

          await db.sectionVote.create({
            data: { shop, ideaId },
          });
          await db.sectionIdea.update({
            where: { id: ideaId },
            data: { votes: { increment: 1 } },
          });

          return { success: "Your vote has been successfully switched to this section idea!", votedId: ideaId };
        }

        return { error: "You have already cast your 1 vote. Click on your voted idea to remove it or another idea to switch." };
      }

      // Option 3: Cast fresh 1st vote
      await db.sectionVote.create({
        data: { shop, ideaId },
      });
      await db.sectionIdea.update({
        where: { id: ideaId },
        data: { votes: { increment: 1 } },
      });

      return { success: "Your 1 vote has been successfully recorded! Thank you for shaping our roadmap.", votedId: ideaId };
    } catch (err: any) {
      return { error: "Failed to update your vote. Please try again." };
    }
  }

  if (actionType === "suggest") {
    const title = formData.get("title") as string;
    const description = formData.get("description") as string;
    if (!title || title.trim() === "") return { error: "Please enter a title for your idea." };

    try {
      // Check if user has already used their 1 vote
      const existingVote = await db.sectionVote.findFirst({
        where: { shop },
      });

      const newIdea = await db.sectionIdea.create({
        data: {
          title: title.trim(),
          description: description?.trim() || "",
          votes: existingVote ? 0 : 1,
          status: "open",
        },
      });

      if (!existingVote) {
        await db.sectionVote.create({
          data: { shop, ideaId: newIdea.id },
        });
      }

      return { success: `Successfully suggested: "${title.trim()}". It's now live on the voting board!`, suggested: true };
    } catch (err: any) {
      return { error: "Failed to submit proposal. Please try again." };
    }
  }

  if (actionType === "claim") {
    invalidateShopCache(shop);
    const freeConfig = await getFreeSectionConfig();
    const sectionId = freeConfig.currentSectionId;
    const section = SECTIONS.find((s) => s.id === sectionId);
    if (!section) return { error: "Claimed section data not found." };

    // Create purchase record
    const existing = await db.sectionPurchase.findFirst({
      where: { shop, sectionId, status: "active" },
    });
    if (!existing) {
      await db.sectionPurchase.create({
        data: {
          shop,
          sectionId,
          chargeId: "monthly_reward_claim",
          status: "active",
        },
      });
    }

    // Inject section into theme
    let injected = false;
    let themeNumericId = "";

    const sanitizeRangeSettings = (settings: any[]) => {
      if (!Array.isArray(settings)) return;
      settings.forEach((s: any) => {
        if (s && s.type === 'range' && typeof s.min === 'number' && typeof s.max === 'number' && typeof s.step === 'number') {
          const min = s.min;
          const step = s.step > 0 ? s.step : 1;
          const diff = s.max - min;
          const rem = diff % step;
          if (rem !== 0) {
            s.max = min + Math.floor(diff / step) * step;
          }
          if (typeof s.default === 'number') {
            const defDiff = s.default - min;
            const defRem = defDiff % step;
            if (defRem !== 0) {
              s.default = min + Math.round(defDiff / step) * step;
            }
            if (s.default > s.max) s.default = s.max;
            if (s.default < s.min) s.default = s.min;
          }
        }
      });
    };

    const sanitizeBlankDefaults = (settings: any) => {
      if (!Array.isArray(settings)) return;
      settings.forEach((s: any) => {
        if (s && typeof s === 'object') {
          if (typeof s.default === 'string' && s.default.trim() === '') {
            delete s.default;
          }
        }
      });
    };

    const sanitizeHeaderLengths = (settings: any[]) => {
      if (!Array.isArray(settings)) return;
      settings.forEach((s: any) => {
        if (s && s.type === 'header' && typeof s.content === 'string' && s.content.length > 50) {
          s.content = s.content.substring(0, 50);
        }
      });
    };

    const copyrightHeader = `{%- comment -%}
  ============================================================================
  © Copyright 2026 Prime Section Hub (Mitul Zalavadiya). All Rights Reserved.
  Protected under International Copyright Laws & Shopify Partner Policy.
  Unauthorized copying, redistribution, or reselling is strictly prohibited.
  ============================================================================
{%- endcomment -%}\n`;

    const parseJsonSafely = (jsonString: string) => {
      try {
        return JSON.parse(jsonString.trim());
      } catch (initialErr) {
        let cleaned = '';
        let inString = false;
        let escape = false;
        for (let i = 0; i < jsonString.length; i++) {
          const c = jsonString[i];
          if (c === '"' && !escape) {
            inString = !inString;
            cleaned += c;
          } else if (inString && c === '\n') {
            cleaned += '\\n';
          } else if (inString && c === '\r') {
            cleaned += '\\r';
          } else if (inString && c === '\t') {
            cleaned += '\\t';
          } else {
            cleaned += c;
          }
          escape = (c === '\\' && !escape);
        }
        return JSON.parse(cleaned.trim());
      }
    };

    const cleanNativeSchema = (code: string) => {
      let processed = code.replace(/({%\s*schema\s*%})([\s\S]*?)({%\s*endschema\s*%})/gi, (match, open, body, close) => {
        try {
          const parsed = parseJsonSafely(body);
          delete parsed.target;
          delete parsed.available_if;
          delete parsed.stylesheet;
          delete parsed.javascript;
          sanitizeRangeSettings(parsed.settings);
          sanitizeBlankDefaults(parsed.settings);
          sanitizeHeaderLengths(parsed.settings);
          if (Array.isArray(parsed.blocks)) {
            parsed.blocks.forEach((b: any) => {
              if (b && b.settings) {
                sanitizeRangeSettings(b.settings);
                sanitizeBlankDefaults(b.settings);
                sanitizeHeaderLengths(b.settings);
              }
              if (b && b.name && b.name.length > 25) {
                b.name = b.name.substring(0, 25).trim();
              }
            });
          }

          if (parsed.name && parsed.name.length > 25) {
            parsed.name = parsed.name.substring(0, 25).trim();
          }

          if (!Array.isArray(parsed.presets) || parsed.presets.length === 0) {
            parsed.presets = [{
              name: (parsed.name || "Custom Section").substring(0, 25).trim(),
            }];
          } else {
            parsed.presets = parsed.presets.map((p: any) => {
              const pName = (p?.name || parsed.name || "Custom Section").substring(0, 25).trim();
              return {
                ...p,
                name: pName,
              };
            });
          }
          return `${open}${JSON.stringify(parsed, null, 2)}\n${close}`;
        } catch (e) {
          return match;
        }
      });

      processed = processed.replace(/({%-?\s*style\s*-?%}|<style[^>]*>)([\s\S]*?)({%-?\s*endstyle\s*-?%}|<\/style>)/gi, (m, open, css, close) => {
        const liquidTokens: string[] = [];
        const protectedCss = css.replace(/({%-?[\s\S]*?-?%}|{{-?[\s\S]*?-?}})/g, (match: string) => {
          liquidTokens.push(match);
          return `__LIQUID_TOK_${liquidTokens.length - 1}__`;
        });
        const minCss = protectedCss
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/\s+/g, ' ')
          .replace(/\s*([{}:;,])\s*/g, '$1')
          .trim();
        let restored = minCss.replace(/__LIQUID_TOK_(\d+)__/g, (_: string, index: string) => liquidTokens[Number(index)]);
        restored = restored
          .replace(/{\s*{%/g, '{ {%')
          .replace(/{\s*{{/g, '{ {{');
        return `${open}\n${restored}\n${close}`;
      });

      if (!processed.includes("© Copyright 2026 Prime Section Hub")) {
        processed = copyrightHeader + processed;
      }

      return processed;
    };

    try {
      if (!accessToken) throw new Error("Missing session access token.");
      const themeRes = await fetch(
        `https://${shop}/admin/api/${apiVersion}/themes.json`,
        { headers: { "X-Shopify-Access-Token": accessToken } }
      );
      if (themeRes.ok) {
        const themeJson = await themeRes.json() as any;
        const allThemes = themeJson?.themes || [];

        // Disk-first section code resolution
        let rawLiquidCode = "";
        try {
          const fs = await import("fs");
          const path = await import("path");
          const secPath = path.join(process.cwd(), "sections", section.id, `${section.id}.liquid`);
          const cssPath = path.join(process.cwd(), "sections", section.id, `${section.id}.css`);
          const jsPath = path.join(process.cwd(), "sections", section.id, `${section.id}.js`);
          if (fs.existsSync(secPath)) {
            let src = fs.readFileSync(secPath, "utf8");
            if (fs.existsSync(cssPath)) {
              const css = fs.readFileSync(cssPath, "utf8").trim();
              if (css) src = `{%- style -%}\n${css}\n{%- endstyle -%}\n` + src;
            }
            if (fs.existsSync(jsPath)) {
              const js = fs.readFileSync(jsPath, "utf8").trim();
              if (js) {
                const sIdx = src.indexOf("{% schema %}");
                if (sIdx !== -1) {
                  src = src.substring(0, sIdx) + `<script>\n${js}\n</script>\n` + src.substring(sIdx);
                } else {
                  src += `\n<script>\n${js}\n</script>\n`;
                }
              }
            }
            rawLiquidCode = `{%- assign block = section -%}\n` + src;
          }
        } catch (_) {}

        if (!rawLiquidCode) {
          const { getSectionLiquidCode } = await import("../data/sections.server");
          rawLiquidCode = getSectionLiquidCode(section.id);
        }

        if (allThemes.length > 0 && rawLiquidCode) {
          const cleanCode = cleanNativeSchema(rawLiquidCode);
          const mainTheme = allThemes.find((t: any) => t.role === "main") || allThemes[0];
          if (mainTheme) {
            themeNumericId = String(mainTheme.id);
            try {
              const assetRes = await fetch(
                `https://${shop}/admin/api/${apiVersion}/themes/${mainTheme.id}/assets.json`,
                {
                  method: "PUT",
                  headers: {
                    "Content-Type": "application/json",
                    "X-Shopify-Access-Token": accessToken,
                  },
                  body: JSON.stringify({
                    asset: { key: `sections/${section.liquidFile}`, value: cleanCode },
                  }),
                }
              );
              injected = assetRes.ok;
            } catch (e) {
              console.error("[CLAIM] Main theme asset inject failed:", e);
            }
          }
        }
      }
    } catch (err: any) {
      console.error("[CLAIM] Injection exception:", err?.message);
    }

    // Record installation in db
    await db.installedSection.upsert({
      where: { shop_sectionId: { shop, sectionId } },
      create: { shop, sectionId, sectionName: section.name, category: section.category, isActive: true },
      update: { isActive: true },
    });

    // Set Shopify metafield
    try {
      const { setPaidSectionMetafield } = await import("../subscription.server");
      await setPaidSectionMetafield(admin, sectionId, true);
    } catch (_) {}

    invalidateShopCache(shop);

    const deepLink = themeNumericId ? `https://${shop}/admin/themes/${themeNumericId}/editor` : "";
    return {
      success: `Congratulations! The "${section.name}" is now claimed and added to your store.`,
      claimed: true,
      injected,
      deepLink,
    };
  }

  if (actionType === "request") {
    const description = formData.get("description") as string;
    const budget = formData.get("budget") as string;

    if (!description || description.trim() === "") return { error: "Please provide section requirements details." };

    await db.customSectionRequest.create({
      data: {
        shop,
        description: description.trim(),
        budget: budget || "Not specified",
        status: "pending",
      },
    });

    return { success: "Your custom section request has been submitted! Our team will review it shortly.", requestSubmitted: true };
  }

  if (actionType === "storeEnquiry") {
    const email = (formData.get("email") as string)?.trim();
    const budget = formData.get("budget") as string;
    const description = formData.get("description") as string;
    const imageUrl = formData.get("imageUrl") as string;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      return { error: "Please enter a valid email address." };
    }
    if (!description || description.trim() === "") return { error: "Please provide store build requirements details." };

    await db.customStoreEnquiry.create({
      data: {
        shop,
        email,
        budget: budget || "Not specified",
        description: description.trim(),
        status: "pending",
        imageUrl: imageUrl || null,
      },
    });

    return { success: "Your Shopify Store Enquiry has been received! Our team will follow up via email within 24 hours.", storeEnquirySubmitted: true };
  }

  return { error: "Invalid action type." };
};

// Helper parser to extract text, structured metadata, and screenshots from request descriptions
const parseRequestDescription = (rawDesc: string) => {
  let cleanDesc = rawDesc || "";
  let screenshotUrl: string | null = null;
  let sectionName: string | null = null;
  let layoutRef: string | null = null;

  if (!cleanDesc) return { cleanDesc: "", screenshotUrl, sectionName, layoutRef };

  // 1. Extract screenshot if present in string (data:image/... or http...)
  const screenshotMatch = cleanDesc.match(/Screenshot:\s*(data:image\/[a-zA-Z0-9+\/=+;-]+;base64,[^\s]+|https?:\/\/[^\s]+)/i);
  if (screenshotMatch) {
    screenshotUrl = screenshotMatch[1];
    cleanDesc = cleanDesc.replace(screenshotMatch[0], "").trim();
  } else {
    // Check if raw data:image or URL is inside description
    const rawImageMatch = cleanDesc.match(/(data:image\/[a-zA-Z0-9+\/=+;-]+;base64,[^\s]+)/i);
    if (rawImageMatch) {
      screenshotUrl = rawImageMatch[1];
      cleanDesc = cleanDesc.replace(rawImageMatch[0], "").trim();
    }
  }

  // 2. Extract structured fields if present e.g. [CUSTOM SECTION] Name: ... Description: ... Reference: ...
  if (cleanDesc.includes("[CUSTOM SECTION]")) {
    const nameMatch = cleanDesc.match(/Name:\s*([^D]+?)(?=Description:|$)/i);
    const descMatch = cleanDesc.match(/Description:\s*([^R]+?)(?=Reference:|$)/i);
    const refMatch = cleanDesc.match(/Reference:\s*([^S]+?)(?=Screenshot:|$)/i);

    if (nameMatch) sectionName = nameMatch[1].trim();
    if (descMatch) cleanDesc = descMatch[1].trim();
    if (refMatch && refMatch[1].trim() !== "None") layoutRef = refMatch[1].trim();
  }

  return { cleanDesc, screenshotUrl, sectionName, layoutRef };
};

// --- REACT COMPONENT ----------------------------------------------------------
export default function GrowPage() {
  const { t } = useTranslation();
  const {
    shop,
    plan,
    ideas,
    votedIdeaIds,
    monthlyFreeSection,
    hasClaimed,
    isInstalled,
    showcases,
    hasSubmittedShowcase,
    customRequests,
    storeEnquiries,
    email,
    timeLeftSeconds,
    deepLink,
  } = useLoaderData<typeof loader>();

  const fetcher = useFetcher<any>();
  const voteFetcher = useFetcher<any>();
  const claimFetcher = useFetcher<any>();
  const requestFetcher = useFetcher<any>();
  const enquiryFetcher = useFetcher<any>();
  const suggestFetcher = useFetcher<any>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const getInitialTab = () => {
    if (typeof window !== "undefined") {
      const currentParams = new URLSearchParams(window.location.search);
      const tabParam = currentParams.get("tab");
      if (tabParam && ["free", "roadmap", "audit", "request", "agency"].includes(tabParam)) {
        return tabParam as "free" | "roadmap" | "audit" | "request" | "agency";
      }
    }
    const tabParam = searchParams.get("tab");
    if (tabParam && ["free", "roadmap", "audit", "request", "agency"].includes(tabParam)) {
      return tabParam as "free" | "roadmap" | "audit" | "request" | "agency";
    }
    return "free";
  };

  const [activeTab, setActiveTab] = useState<"free" | "roadmap" | "audit" | "request" | "agency">(getInitialTab);

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam && ["free", "roadmap", "audit", "request", "agency"].includes(tabParam)) {
      setActiveTab(tabParam as any);
    } else if (!tabParam) {
      setActiveTab("free");
    }
  }, [searchParams]);

  // Local state for notifications
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "error">("success");
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    type: "switch" | "remove";
    targetIdeaId: string;
    targetIdeaTitle: string;
    currentIdeaTitle?: string;
  } | null>(null);

  // Time remaining state
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  // Roadmap suggest states
  const [suggestTitle, setSuggestTitle] = useState("");
  const [suggestDesc, setSuggestDesc] = useState("");

  // AI Store Conversion Reviewer states
  const [auditUrl, setAuditUrl] = useState("");
  const [auditGoal, setAuditGoal] = useState("all");
  const [auditImage, setAuditImage] = useState<string | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditStep, setAuditStep] = useState(0);
  const [auditResults, setAuditResults] = useState<any | null>(null);
  const [activePin, setActivePin] = useState<string | null>(null);

  const handleClosePin = () => {
    setActivePin(null);
  };

  const handleRunAudit = () => {
    if (!auditUrl.trim() && !auditImage) return;
    setIsAuditing(true);
    setAuditResults(null);
    setAuditStep(0);
    setActivePin(null);

    const scoresByGoal: Record<string, { score: number; grade: string; issuesCount: number }> = {
      all: { score: 74, grade: "Average (Needs Work)", issuesCount: 3 },
      aov: { score: 82, grade: "Good (Cross-sell Potential)", issuesCount: 2 },
      ctr: { score: 78, grade: "Moderate (CTA Contrast Needed)", issuesCount: 3 },
      trust: { score: 68, grade: "Low Trust Badges", issuesCount: 4 },
    };

    setTimeout(() => {
      setAuditStep(1);
      setTimeout(() => {
        setAuditStep(2);
        setTimeout(() => {
          setAuditStep(3);
          setTimeout(() => {
            setAuditStep(4);
            setIsAuditing(false);
            setAuditResults(scoresByGoal[auditGoal] || scoresByGoal.all);
            setActivePin("pin1");
          }, 600);
        }, 600);
      }, 600);
    }, 600);
  };

  // Custom section states
  const [reqDesc, setReqDesc] = useState("");
  const [reqBudget, setReqBudget] = useState("$50 - $100");

  // Custom store setup states
  const [storeEnquiryDesc, setStoreEnquiryDesc] = useState("");
  const [storeEnquiryBudget, setStoreEnquiryBudget] = useState("$1000 - $2500");
  const [storeEnquiryEmail, setStoreEnquiryEmail] = useState(email || "");
  const [storeEnquiryImage, setStoreEnquiryImage] = useState<string | null>(null);

  useEffect(() => {
    if (email) {
      setStoreEnquiryEmail(email);
    }
  }, [email]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setToastMessage("File size must be less than 2MB.");
        setToastType("error");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setStoreEnquiryImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Countdown timer effect
  useEffect(() => {
    let currentSeconds = timeLeftSeconds;
    const calculateTimeLeft = (totalSecs: number) => {
      if (totalSecs <= 0) {
        return { days: 0, hours: 0, minutes: 0, seconds: 0 };
      }
      return {
        days: Math.floor(totalSecs / (3600 * 24)),
        hours: Math.floor((totalSecs / 3600) % 24),
        minutes: Math.floor((totalSecs / 60) % 60),
        seconds: Math.floor(totalSecs % 60),
      };
    };

    setTimeLeft(calculateTimeLeft(currentSeconds));
    const interval = setInterval(() => {
      if (currentSeconds > 0) {
        currentSeconds--;
        setTimeLeft(calculateTimeLeft(currentSeconds));
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [timeLeftSeconds]);

  // Handle toast & action response triggers across all dedicated fetchers
  useEffect(() => {
    const data = voteFetcher.data || claimFetcher.data || requestFetcher.data || enquiryFetcher.data || suggestFetcher.data || fetcher.data;
    if (data) {
      if (data.error) {
        setToastMessage(data.error);
        setToastType("error");
      } else if (data.success) {
        setToastMessage(data.success);
        setToastType("success");

        if (data.claimed) {
          setActiveModal("claimed");
        } else if (data.suggested) {
          setActiveModal("suggested");
          setSuggestTitle("");
          setSuggestDesc("");
        } else if (data.requestSubmitted) {
          setActiveModal("request");
          setReqDesc("");
        } else if (data.storeEnquirySubmitted) {
          setActiveModal("storeEnquiry");
          setStoreEnquiryDesc("");
          setStoreEnquiryImage(null);
        }
      }
    }
  }, [voteFetcher.data, claimFetcher.data, requestFetcher.data, enquiryFetcher.data, suggestFetcher.data, fetcher.data]);

  // Auto-dismiss toast after 4 seconds (Bug D4)
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // Escape key event listener for closing modals (Bug J3)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (activeModal) setActiveModal(null);
        if (confirmModal) setConfirmModal(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeModal, confirmModal]);

  const handleTabChange = (tab: "free" | "roadmap" | "audit" | "request" | "agency", e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setActiveTab(tab);
    const params = new URLSearchParams(typeof window !== "undefined" ? window.location.search : searchParams.toString());
    if (tab === "free") {
      params.delete("tab");
    } else {
      params.set("tab", tab);
    }
    const newSearch = params.toString() ? `?${params.toString()}` : window.location.pathname;
    navigate(newSearch, { replace: true, preventScrollReset: true });
  };

  return (
    <Page fullWidth>
      <div className="grow-page">
      {/* Toast Notification */}
      {toastMessage && (
        <div className={`grow-toast ${toastType === "error" ? "grow-toast--error" : ""}`}>
          <span className="grow-toast-icon">{toastType === "error" ? "" : ""}</span>
          <span className="grow-toast-text">{toastMessage}</span>
          <button className="grow-toast-close" onClick={() => setToastMessage(null)}></button>
        </div>
      )}

      {/* Vote Switch / Remove Confirmation Modal */}
      {confirmModal && (
        <div
          className="admin-modal-overlay animate-fade-in"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.6)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 99999,
            padding: "20px"
          }}
          onClick={() => setConfirmModal(null)}
        >
          <div
            className="admin-modal-card animate-zoom-in"
            style={{
              background: "#ffffff",
              borderRadius: "16px",
              padding: "28px",
              maxWidth: "460px",
              width: "100%",
              boxShadow: "0 20px 40px rgba(0,0,0,0.25)",
              textAlign: "center"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ fontSize: "20px", fontWeight: "800", color: "#111827", marginBottom: "12px", letterSpacing: "-0.5px" }}>
              {confirmModal.type === "switch" ? "Switch Your Vote?" : "Withdraw Your Vote?"}
            </h3>

            <p style={{ fontSize: "14px", color: "#4b5563", lineHeight: "1.6", marginBottom: "24px" }}>
              {confirmModal.type === "switch" ? (
                <>
                  You currently upvoted <strong style={{ color: "#111827" }}>"{confirmModal.currentIdeaTitle}"</strong>.<br />
                  Would you like to switch your 1 vote to <strong style={{ color: "#2563eb" }}>"{confirmModal.targetIdeaTitle}"</strong>?
                </>
              ) : (
                <>
                  You currently upvoted <strong style={{ color: "#111827" }}>"{confirmModal.targetIdeaTitle}"</strong>.<br />
                  Would you like to withdraw your vote? Your 1 vote will become available to cast again anytime.
                </>
              )}
            </p>

            <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                style={{
                  flex: 1,
                  padding: "12px 16px",
                  borderRadius: "10px",
                  border: "1px solid #d1d5db",
                  background: "#ffffff",
                  color: "#374151",
                  fontWeight: "700",
                  fontSize: "13.5px",
                  cursor: "pointer"
                }}
              >
                {confirmModal.type === "switch" ? "Keep Current Vote" : "Keep My Vote"}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (confirmModal.type === "switch") {
                    voteFetcher.submit(
                      { actionType: "vote", ideaId: confirmModal.targetIdeaId, forceSwitch: "true" },
                      { method: "POST" }
                    );
                  } else {
                    voteFetcher.submit(
                      { actionType: "vote", ideaId: confirmModal.targetIdeaId, removeVote: "true" },
                      { method: "POST" }
                    );
                  }
                  setConfirmModal(null);
                }}
                style={{
                  flex: 1,
                  padding: "12px 16px",
                  borderRadius: "10px",
                  border: "none",
                  background: confirmModal.type === "switch" ? "linear-gradient(135deg, #000000, #222222)" : "linear-gradient(135deg, #dc2626, #b91c1c)",
                  color: "#ffffff",
                  fontWeight: "700",
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.15)"
                }}
              >
                {confirmModal.type === "switch" ? "Yes, Switch Vote" : "Yes, Withdraw Vote"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hero Banner Header */}
      <div className="grow-hero">
        <div className="grow-hero-content">
          <div style={{ display: "flex", justifyContent: "flex-end", width: "100%", marginBottom: "10px" }}>
            <LanguageSwitcher compact inverted />
          </div>
          <div className="grow-hero-text">
            <h1 className="grow-hero-title">
              {t("grow.title")} — <span className="hero-title-accent">Prime Section Hub</span>
            </h1>
            <p className="grow-hero-subtitle">
              {t("grow.subtitle")}
            </p>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="grow-tabs">
        <button
          type="button"
          className={`grow-tab-btn ${activeTab === "free" ? "grow-tab-btn--active" : ""}`}
          onClick={(e) => handleTabChange("free", e)}
        >
          <span className="grow-tab-title">{t("grow.tab_free")}</span>
        </button>

        <button
          type="button"
          className={`grow-tab-btn ${activeTab === "roadmap" ? "grow-tab-btn--active" : ""}`}
          onClick={(e) => handleTabChange("roadmap", e)}
        >
          <span className="grow-tab-title">Vote &amp; Roadmap</span>
        </button>

        <button
          type="button"
          className={`grow-tab-btn ${activeTab === "audit" ? "grow-tab-btn--active" : ""}`}
          onClick={(e) => handleTabChange("audit", e)}
        >
          <span className="grow-tab-title">{t("grow.tab_audit")}</span>
        </button>

        <button
          type="button"
          className={`grow-tab-btn ${activeTab === "request" ? "grow-tab-btn--active" : ""}`}
          onClick={(e) => handleTabChange("request", e)}
        >
          <span className="grow-tab-title">{t("grow.tab_request")}</span>
        </button>

        <button
          type="button"
          className={`grow-tab-btn ${activeTab === "agency" ? "grow-tab-btn--active" : ""}`}
          onClick={(e) => handleTabChange("agency", e)}
        >
          <span className="grow-tab-title">{t("grow.tab_agency")}</span>
        </button>
      </div>

      {/* Selected Tab Panel Container */}
      <div className="grow-content-container">
          
          {/* TAB 1: FREE MONTHLY TEMPLATE */}
          {activeTab === "free" && (
            <div className="tab-panel animate-fade-in">
              <div className="clean-panel-layout">
                <div className="panel-text-block">
                  <h2 className="panel-title">
                    <div className="panel-title-icon-wrapper">
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                        <path d="M20 6h-2.18c.11-.31.18-.65.18-1 0-1.66-1.34-3-3-3-1.05 0-1.96.54-2.5 1.35l-.5.67-.5-.68C10.96 2.54 10.05 2 9 2 7.34 2 6 3.34 6 5c0 .35.07.69.18 1H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-5-2c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zM9 4c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm11 15H4v-2h16v2zm0-5H4V8h5.08L7 10.78l1.6 1.2 2.22-2.98.54-.72.54.72 2.24 2.98 1.6-1.2L13.58 8H20v6z"/>
                      </svg>
                    </div>
                    Claim Your Monthly <span className="green-text">Premium Template</span>
                  </h2>
                  <p className="panel-desc">
                    Every month, we unlock a <strong>top-rated premium template</strong> completely free for all active merchants. Claim it once, and it's <span className="green-text">yours forever.</span> <span className="green-heart"></span>
                  </p>

                  
                  {/* Countdown Timer */}
                  <div className="timer-section-box">
                    <span className="timer-meta-label">
                      <svg className="timer-clock-icon" viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                        <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/>
                      </svg>
                      TIME REMAINING TO CLAIM
                    </span>
                    <div className="timer-countdown-row">
                      <div className="timer-digit-block">
                        <span className="val">{timeLeft.days}</span>
                        <span className="lbl">DAYS</span>
                      </div>
                      <span className="colon">:</span>
                      <div className="timer-digit-block">
                        <span className="val">{timeLeft.hours}</span>
                        <span className="lbl">HOURS</span>
                      </div>
                      <span className="colon">:</span>
                      <div className="timer-digit-block">
                        <span className="val">{timeLeft.minutes}</span>
                        <span className="lbl">MINUTES</span>
                      </div>
                      <span className="colon">:</span>
                      <div className="timer-digit-block">
                        <span className="val">{timeLeft.seconds}</span>
                        <span className="lbl">SECONDS</span>
                      </div>
                    </div>
                  </div>

                  {/* Claim Button action */}
                  <div className="claim-action-wrapper">
                    {(hasClaimed || claimFetcher.data?.claimed) ? (
                      <div className="success-claimed-banner">
                        <div className="success-badge-lbl"> CLAIM SUCCESSFULLY REGISTERED</div>
                        <p>This premium section is unlocked for your store. It has been injected into your active theme.</p>
                        {(claimFetcher.data?.deepLink || deepLink) && (
                          <a
                            href={claimFetcher.data?.deepLink || deepLink}
                            target="_blank"
                            rel="noreferrer"
                            className="claim-action-btn claim-action-btn--editor"
                          >
                            ↗ Customize inside Shopify Theme Editor
                          </a>
                        )}
                      </div>
                    ) : (
                      <claimFetcher.Form method="POST">
                        <input type="hidden" name="actionType" value="claim" />
                        <button
                          type="submit"
                          className="claim-action-btn claim-action-btn--active"
                          disabled={claimFetcher.state !== "idle"}
                        >
                          <span>{claimFetcher.state !== "idle" ? t("grow.registering_claim", "Registering Claim...") : `${t("grow.claim_your", "Claim Your")} ${t("grow.tab_free")}`}</span>
                          <div className="btn-arrow-circle">
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                              <path d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z"/>
                            </svg>
                          </div>
                        </button>
                      </claimFetcher.Form>
                    )}
                  </div>

                  {/* Bottom Tags */}
                  <div className="claim-bottom-tags">
                    <div className="claim-tag">
                      <svg className="tag-svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3zm-1 12.41l-3.7-3.7 1.41-1.41L11 11.59l4.59-4.59 1.41 1.41-6 6z"/>
                      </svg>
                      No Hidden Charges
                    </div>
                    <div className="claim-tag">
                      <svg className="tag-svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M18.5 7C16.4 7 14.6 8.3 13.5 10c-1.1-1.7-2.9-3-5-3C5 7 2.2 9.5 2 12.5 1.8 15.5 4.1 18 7.5 18c2.1 0 3.9-1.3 5-3 1.1 1.7 2.9 3 5 3 3.5 0 6.3-2.5 6.5-5.5.2-3-2.1-5.5-5.5-5.5zm-11 9c-2.2 0-4-1.8-4-4s1.8-4 4-4 4 1.8 4 4-1.8 4-4 4zm11 0c-2.2 0-4-1.8-4-4s1.8-4 4-4 4 1.8 4 4-1.8 4-4 4z"/>
                      </svg>
                      Yours Forever
                    </div>
                  </div>
                </div>

                <div className="panel-media-block">
                  <div className="media-badge">
                    <span className="media-badge-title">
                      <svg className="sparkle-svg" viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style={{ marginRight: "6px", display: "inline-block", verticalAlign: "middle" }}>
                        <path d="M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z"/>
                      </svg>
                      MONTHLY SECTION REWARD
                    </span>
                  </div>
                  <div className="media-card-shadow">
                    {monthlyFreeSection.previewImage && (monthlyFreeSection.previewImage.endsWith(".mp4") || monthlyFreeSection.previewImage.endsWith(".webm")) ? (
                      <video
                        src={monthlyFreeSection.previewImage}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="media-content-gif"
                        style={{ width: "100%", height: "100%", objectFit: "contain", borderRadius: "8px", display: "block" }}
                      />
                    ) : (
                      <img
                        src={monthlyFreeSection.previewImage || `${CDN}/${monthlyFreeSection.id}/${monthlyFreeSection.id}.png`}
                        alt={monthlyFreeSection.name}
                        className="media-content-gif"
                      />
                    )}
                  </div>
                  <div className="media-footer-meta">
                    <div className="meta-left" style={{ width: "100%" }}>
                      <span className="title">{monthlyFreeSection.name}</span>
                      <div className="badges-row">
                        <span className="badge-pill outline-badge">
                          <svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor" style={{ marginRight: "4px", display: "inline-block", verticalAlign: "middle" }}>
                            <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/>
                          </svg>
                          Premium Theme Section
                        </span>
                      </div>
                      <div style={{ marginTop: "12px" }}>
                        <button
                          type="button"
                          onClick={() => {
                            const search = typeof window !== "undefined" ? window.location.search : "";
                            navigate(`/app/sections?preview=${monthlyFreeSection.id}${search ? "&" + search.slice(1) : ""}`);
                          }}
                          style={{
                            width: "100%",
                            padding: "10px 18px",
                            borderRadius: "8px",
                            backgroundColor: "#111827",
                            color: "#ffffff",
                            fontSize: "13px",
                            fontWeight: "700",
                            border: "none",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "8px",
                            boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
                            transition: "all 0.2s ease"
                          }}
                        >
                          <span>{t("grow.preview_template_btn", "Preview & Install Section")}</span>
                          <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                            <path d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z"/>
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}



          {/* TAB 3: ROADMAP & VOTING - Cleaned */}
          {activeTab === "roadmap" && (
            <div className="tab-panel animate-fade-in">
              <div className="tab-section-header">
                <h2 className="panel-title">
                  <div className="panel-title-icon-wrapper">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                      <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/>
                    </svg>
                  </div>
                  Share Your <span className="green-text">Voice &amp; Vote</span>
                </h2>
                <p className="panel-desc" style={{ marginTop: "12px", marginBottom: "32px" }}>
                  We build Prime Section Hub together with our merchants. Vote for the templates you need most, or submit your own ideas. Upvoted features move straight to the top of our development queue!
                </p>
              </div>



              <div className="roadmap-grid-layout">
                <div className="roadmap-left-list">
                  {ideas.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "40px 20px", background: "#ffffff", borderRadius: "12px", border: "1px solid #e5e7eb" }}>
                      <p style={{ fontSize: "14px", color: "#6b7280", margin: 0 }}>No roadmap ideas yet. Be the first to suggest one!</p>
                    </div>
                  ) : (
                    ideas.map((idea: any) => {
                      const activeVotedId = voteFetcher.data?.votedId !== undefined ? voteFetcher.data.votedId : (votedIdeaIds[0] || null);
                      const hasUserVoted = activeVotedId !== null && activeVotedId !== undefined;
                      const isThisIdeaVoted = activeVotedId === idea.id;
                      
                      const statusColor = idea.status === "completed" ? "#10b981" : idea.status === "building" ? "#f59e0b" : "#3b82f6";
                      
                      return (
                        <div key={idea.id} className="roadmap-card-item">
                          <div className="roadmap-card-info">
                            <h4>{idea.title}</h4>
                            <p>{idea.description}</p>
                            <div className="roadmap-status-chip">
                              <span className="dot" style={{ background: statusColor }}></span>
                              <span style={{ color: statusColor, fontWeight: 700 }}>{idea.status.toUpperCase()}</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            className={`vote-count-btn ${isThisIdeaVoted ? "voted" : ""}`}
                            disabled={voteFetcher.state !== "idle"}
                            onClick={() => {
                              if (!hasUserVoted) {
                                voteFetcher.submit(
                                  { actionType: "vote", ideaId: idea.id },
                                  { method: "POST" }
                                );
                              } else if (isThisIdeaVoted) {
                                setConfirmModal({
                                  type: "remove",
                                  targetIdeaId: idea.id,
                                  targetIdeaTitle: idea.title,
                                });
                              } else {
                                const currentIdea = ideas.find((i: any) => i.id === activeVotedId);
                                setConfirmModal({
                                  type: "switch",
                                  targetIdeaId: idea.id,
                                  targetIdeaTitle: idea.title,
                                  currentIdeaTitle: currentIdea?.title || "another section idea",
                                });
                              }
                            }}
                            title={hasUserVoted ? (isThisIdeaVoted ? "Click to withdraw your vote" : "Click to switch your 1 vote to this idea") : "Click to upvote"}
                          >
                            <HeartIcon className="vote-heart-icon" />
                            <span className="count">{idea.votes}</span>
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="roadmap-right-form">
                  <h3>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" style={{ marginRight: "8px", verticalAlign: "middle" }}>
                      <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
                    </svg>
                    Suggest a Section
                  </h3>
                  <suggestFetcher.Form method="POST" className="standard-form" data-save-bar onReset={() => { setSuggestTitle(""); setSuggestDesc(""); }}>
                    <input type="hidden" name="actionType" value="suggest" />
                    
                    <div className="field-group">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <label htmlFor="suggest-title-id">Section Name</label>
                        <span style={{ fontSize: "11px", color: suggestTitle.length > 60 ? "#ef4444" : "#9ca3af" }}>{suggestTitle.length}/60</span>
                      </div>
                      <input
                        id="suggest-title-id"
                        type="text"
                        name="title"
                        maxLength={60}
                        placeholder="e.g. Testimonial Grid Cards"
                        value={suggestTitle}
                        onChange={(e) => setSuggestTitle(e.target.value)}
                        required
                      />
                    </div>

                    <div className="field-group">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <label htmlFor="suggest-desc-id">Settings &amp; Layout details</label>
                        <span style={{ fontSize: "11px", color: suggestDesc.length > 300 ? "#ef4444" : "#9ca3af" }}>{suggestDesc.length}/300</span>
                      </div>
                      <textarea
                        id="suggest-desc-id"
                        name="description"
                        maxLength={300}
                        placeholder="Describe settings, sliders, or animations this section should support..."
                        rows={4}
                        value={suggestDesc}
                        onChange={(e) => setSuggestDesc(e.target.value)}
                      />
                    </div>

                    <button type="submit" className="submit-btn" disabled={suggestFetcher.state !== "idle" || suggestTitle.trim() === ""}>
                      {suggestFetcher.state !== "idle" ? "Submitting..." : "Submit Proposal"}
                    </button>
                  </suggestFetcher.Form>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: AI CONVERSION AUDITOR */}
          {activeTab === "audit" && (
            <div className="tab-panel animate-fade-in">
              <div className="tab-section-header">
                <h2 className="panel-title">
                  <div className="panel-title-icon-wrapper">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                      <line x1="12" y1="22.08" x2="12" y2="12" />
                    </svg>
                  </div>
                  AI Page Conversion <span className="green-text" style={{ color: "#000" }}>Reviewer</span>
                </h2>
                <p className="panel-desc" style={{ marginTop: "12px", marginBottom: "16px" }}>
                  Analyze your storefront design, element hierarchy, and copy to get an instant conversion rate optimization (CRO) health score and actionable styling recommendations.
                </p>
                <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "8px", padding: "10px 14px", fontSize: "12px", color: "#166534", marginBottom: "24px" }}>
                  ℹ️ <strong>AI Conversion Auditor:</strong> Runs automated CRO heuristic rules to identify conversion roadblocks and recommend high-converting section templates.
                </div>
              </div>

              <div className="roadmap-grid-layout">
                {/* LEFT: AUDITOR CONTROL PANEL */}
                <div className="roadmap-right-form" style={{ order: 1 }}>
                  <h3>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: "8px", verticalAlign: "middle" }}>
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="16" x2="12" y2="12" />
                      <line x1="12" y1="8" x2="12.01" y2="8" />
                    </svg>
                    Start AI Page Audit
                  </h3>

                  <div className="standard-form">
                    <div className="field-group">
                      <label htmlFor="audit-url-id">Store Page URL to Review</label>
                      <input
                        id="audit-url-id"
                        type="text"
                        placeholder="e.g. www.zivraa.com"
                        value={auditUrl}
                        onChange={(e) => setAuditUrl(e.target.value)}
                        disabled={isAuditing}
                        suppressHydrationWarning={true}
                      />
                    </div>

                    <div className="field-group">
                      <label htmlFor="audit-goal-id">Target CRO Goal</label>
                      <select
                        id="audit-goal-id"
                        value={auditGoal}
                        onChange={(e) => setAuditGoal(e.target.value)}
                        disabled={isAuditing}
                        style={{
                          width: "100%",
                          padding: "10px",
                          border: "1.5px solid #e1e3e5",
                          borderRadius: "10px",
                          fontSize: "13px",
                          background: "#fff"
                        }}
                      >
                        <option value="all">Complete Optimization Audit</option>
                        <option value="aov">Boost Average Order Value (AOV)</option>
                        <option value="ctr">Improve Product Click-Through Rate (CTR)</option>
                        <option value="trust">Establish Store Trust &amp; Credibility</option>
                      </select>
                    </div>

                    <div className="field-group">
                      <label>Or Upload Page Screenshot (Drag &amp; Drop)</label>
                      <div 
                        style={{
                          border: "1.5px dashed #babfc3",
                          borderRadius: "10px",
                          padding: "20px",
                          textAlign: "center",
                          cursor: "pointer",
                          background: "#f9fafb"
                        }}
                        onClick={() => document.getElementById("audit-file-upload")?.click()}
                      >
                        <input
                          id="audit-file-upload"
                          type="file"
                          accept="image/*"
                          style={{ display: "none" }}
                          disabled={isAuditing}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onloadend = () => setAuditImage(reader.result as string);
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                        {auditImage ? (
                          <div style={{ position: "relative", display: "inline-block" }}>
                            <img src={auditImage} alt="Uploaded screenshot" style={{ maxHeight: "80px", borderRadius: "6px" }} />
                            <button
                              type="button"
                              style={{ position: "absolute", top: "-5px", right: "-5px", background: "#ef4444", color: "#fff", border: "none", borderRadius: "50%", width: "16px", height: "16px", fontSize: "9px", cursor: "pointer", fontWeight: "bold" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setAuditImage(null);
                              }}
                            ></button>
                          </div>
                        ) : (
                          <div>
                            <span style={{ fontSize: "12px", color: "#637381" }}>Drop landing page screenshot here or click to select</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <button 
                      type="button" 
                      className="submit-btn" 
                      onClick={handleRunAudit}
                      disabled={isAuditing || (!auditUrl.trim() && !auditImage)}
                      style={{
                        background: "#000",
                        color: "#fff",
                        width: "100%",
                        padding: "12px",
                        borderRadius: "10px",
                        fontWeight: "bold",
                        cursor: "pointer",
                        border: "none",
                        marginTop: "10px"
                      }}
                    >
                      {isAuditing ? "Running AI Audit..." : "Analyze Store Page"}
                    </button>
                  </div>

                  {isAuditing && (
                    <div style={{ marginTop: "20px", background: "#f9fafb", padding: "16px", borderRadius: "10px", border: "1px solid #e1e3e5" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
                        <div className="spinner-mini" style={{ width: "16px", height: "16px", border: "2px solid #ccc", borderTopColor: "#000", borderRadius: "50%", animation: "spin 0.8s linear infinite" }}></div>
                        <strong style={{ fontSize: "12.5px" }}>AI Auditor Active</strong>
                      </div>
                      <ul style={{ padding: 0, margin: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: "6px" }}>
                        {[
                          "Analyzing page layout & DOM elements...",
                          "Evaluating color contrast ratio & copy...",
                          "Scanning for conversion optimization patterns...",
                          "Generating visual markup pins..."
                        ].map((txt, idx) => {
                          const isActive = auditStep === idx;
                          const isDone = auditStep > idx;
                          return (
                            <li key={idx} style={{ fontSize: "11px", color: isDone ? "#000" : isActive ? "#000" : "#919eab", display: "flex", alignItems: "center", gap: "6px", fontWeight: isActive ? "bold" : "normal" }}>
                              <span>{isDone ? "" : isActive ? "" : ""}</span>
                              <span>{txt}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </div>

                {/* RIGHT: INTERACTIVE AUDIT RESULTS */}
                <div className="roadmap-left-list" style={{ order: 2 }}>
                  {!auditResults ? (
                    <div className="empty-panel-box" style={{ height: "100%", minHeight: "360px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
                      <span>
                        <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#ccc" strokeWidth="1.5">
                          <circle cx="11" cy="11" r="8" />
                          <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                      </span>
                      <p style={{ marginTop: "12px", textAlign: "center" }}>No audit run yet. Input your store URL or upload a page screenshot on the left to review your layout conversion score.</p>
                      <button
                        type="button"
                        onClick={() => {
                          const search = typeof window !== "undefined" ? window.location.search : "";
                          navigate(`/app/sections${search}`);
                        }}
                        style={{
                          background: "#000000",
                          color: "#ffffff",
                          border: "none",
                          borderRadius: "10px",
                          padding: "10px 18px",
                          fontSize: "13px",
                          fontWeight: "750",
                          cursor: "pointer",
                          marginTop: "16px",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "8px",
                          transition: "all 0.2s"
                        }}
                      >
                        Or Browse Section Catalog to Optimize Store ↗
                      </button>
                    </div>
                  ) : (
                    <div className="audit-results-container animate-fade-in" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                      {/* Health Score Card */}
                      <div className="dash-card" style={{ display: "flex", alignItems: "center", gap: "20px", padding: "16px", border: "1.5px solid #000" }}>
                        <div style={{ position: "relative", width: "70px", height: "70px", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "50%", background: "#000", color: "#fff", fontWeight: "800", fontSize: "20px" }}>
                          {auditResults.score}%
                        </div>
                        <div>
                          <h4 style={{ margin: 0, fontSize: "15px", fontWeight: "800" }}>Conversion Health Score: {auditResults.grade}</h4>
                          <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#637381" }}>
                            Based on {auditResults.issuesCount} optimization points identified for target: <strong>{auditGoal === "all" ? "Complete CRO Audit" : auditGoal === "aov" ? "Boost AOV" : auditGoal === "ctr" ? "Improve CTR" : "Establish Store Trust"}</strong>.
                          </p>
                        </div>
                      </div>

                      {/* Interactive Visual Auditor Mockup */}
                      <div className="visual-mockup-wrapper" style={{ position: "relative", border: "1.5px solid #000", borderRadius: "12px", overflow: "hidden", background: "#f4f6f8" }}>
                        <div style={{ background: "#e1e3e5", padding: "6px 12px", borderBottom: "1.5px solid #000", display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", fontWeight: "bold" }}>
                          <span style={{ display: "inline-block", width: "8px", height: "8px", borderRadius: "50%", background: "#ef4444" }}></span>
                          <span style={{ display: "inline-block", width: "8px", height: "8px", borderRadius: "50%", background: "#f59e0b" }}></span>
                          <span style={{ display: "inline-block", width: "8px", height: "8px", borderRadius: "50%", background: "#10b981" }}></span>
                          <span style={{ marginLeft: "10px", color: "#637381", fontWeight: "normal" }}>{auditUrl || "Preview Store Page"}</span>
                        </div>

                        <div className="store-mockup-canvas" style={{ position: "relative", padding: "20px", display: "flex", flexDirection: "column", gap: "16px", background: "#fff", minHeight: "340px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #f3f4f6", paddingBottom: "10px" }}>
                            <strong style={{ fontSize: "14px", letterSpacing: "1px" }}>{auditUrl ? auditUrl.replace("www.", "").split(".")[0].toUpperCase() : "MY STORE"}</strong>
                            <div style={{ display: "flex", gap: "12px", fontSize: "11px", color: "#637381" }}>
                              <span>Shop</span>
                              <span>About</span>
                              <span>Contact</span>
                            </div>
                            <span style={{ fontSize: "13px" }}></span>
                          </div>

                          <div style={{ background: "#f9fafb", padding: "20px 16px", borderRadius: "8px", textAlign: "left", border: "1px solid #f3f4f6", position: "relative" }}>
                            <h3 style={{ margin: "0 0 4px", fontSize: "15px", fontWeight: "800" }}>Luxury Silk Sleepwear</h3>
                            <div style={{ minHeight: "22px", display: "flex", alignItems: "center", gap: "4px", background: "#fee2e2", border: "1px dashed #ef4444", borderRadius: "4px", padding: "2px 8px", width: "max-content", position: "relative" }}>
                              <span style={{ fontSize: "10px", color: "#b91c1c", fontWeight: "700" }}>[!] Missing Ratings Badge</span>
                              <div 
                                className={`pulse-pin red-pin ${activePin === "pin1" ? "pin-active" : ""}`}
                                style={{ position: "absolute", top: "-10px", right: "-12px", cursor: "pointer", zIndex: 10 }}
                                onClick={() => setActivePin("pin1")}
                              >
                                1
                              </div>
                            </div>
                            <p style={{ margin: "8px 0 10px", fontSize: "11px", color: "#000", fontWeight: "800" }}>$89.00</p>
                            <p style={{ margin: "0 0 12px", fontSize: "10.5px", color: "#637381" }}>100% organic mulberry silk designed for skin breathability and deep sleep.</p>
                            <button type="button" style={{ background: "#000", color: "#fff", border: "none", padding: "8px 14px", borderRadius: "6px", fontSize: "11px", fontWeight: "bold", width: "100%" }}>Add to Cart</button>
                          </div>

                          <div style={{ border: "1.5px dashed #f59e0b", borderRadius: "8px", padding: "12px", textAlign: "center", position: "relative", minHeight: "70px", background: "#fffbeb", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                            <strong style={{ fontSize: "11px", color: "#b45309" }}>Plain Text Customer Reviews (No Photos)</strong>
                            <p style={{ margin: "4px 0 0", fontSize: "10px", color: "#637381" }}>"Loved the quality, but I wish I could see real buyer fits..."</p>
                            <div 
                              className={`pulse-pin orange-pin ${activePin === "pin2" ? "pin-active" : ""}`}
                              style={{ position: "absolute", top: "12px", right: "12px", cursor: "pointer", zIndex: 10 }}
                              onClick={() => setActivePin("pin2")}
                            >
                              2
                            </div>
                          </div>

                          <div style={{ border: "1px dashed #cccccc", borderRadius: "8px", padding: "12px", textAlign: "center", position: "relative", minHeight: "44px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <span style={{ fontSize: "10.5px", color: "#919eab", fontStyle: "italic" }}>Missing Brand Testimonial Slider / Press Social Proof</span>
                            <div 
                              className={`pulse-pin orange-pin ${activePin === "pin3" ? "pin-active" : ""}`}
                              style={{ position: "absolute", top: "30%", left: "50%", cursor: "pointer", zIndex: 10 }}
                              onClick={() => setActivePin("pin3")}
                            >
                              3
                            </div>
                          </div>
                        </div>

                        {activePin && (
                          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: "#000", color: "#fff", padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", borderTop: "1.5px solid #000", zIndex: 20 }}>
                            <div style={{ flex: 1 }}>
                              <strong style={{ fontSize: "11.5px", color: "#a7f3d0", display: "block", marginBottom: "2px" }}>
                                {activePin === "pin1" ? " Missing Star Rating Badge (Critical)" : activePin === "pin2" ? " Lack of Customer Photo & Video Reviews (Warning)" : " Missing Trust Testimonials Slider (Warning)"}
                              </strong>
                              <p style={{ margin: 0, fontSize: "11px", color: "#d1d5db", lineHeight: "1.4" }}>
                                {activePin === "pin1" && "No star ratings or review counts were detected below your product title. 91% of shoppers check star ratings before hitting add-to-cart. Add Prime Section Hub's Stars Rating Badge here to increase CTR."}
                                {activePin === "pin2" && "Your active product reviews are text-only. Landing pages featuring customer photos and video reviews see up to a 34% higher average conversion rate. Enable photo upload reviews."}
                                {activePin === "pin3" && "No global testimonial carousel or editorial press features found on the page. Installing a brand trust testimonial slider builds customer credibility."}
                              </p>
                            </div>
                            <button 
                              type="button"
                              onClick={handleClosePin} 
                              style={{ background: "none", border: "none", color: "#919eab", cursor: "pointer", fontSize: "14px", fontWeight: "bold" }}
                              title="Close pin feedback"
                            >
                              ✕
                            </button>
                          </div>
                        )}
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                        <h4 style={{ fontSize: "13px", fontWeight: "800", color: "#000", margin: 0 }}>Step-by-Step Recommendations:</h4>
                        
                        <div style={{ border: "1.5px solid #000", borderRadius: "10px", padding: "14px", display: "flex", gap: "12px", alignItems: "flex-start" }}>
                          <span style={{ fontSize: "16px" }}></span>
                          <div style={{ flex: 1 }}>
                            <strong style={{ fontSize: "12.5px", display: "block" }}>Add Product Stars & Reviews Count Badge</strong>
                            <p style={{ margin: "4px 0 8px", fontSize: "11.5px", color: "#637381", lineHeight: "1.4" }}>
                              Display aggregated customer stars rating directly under the product title to immediately establish trust above the fold.
                            </p>
                            <button 
                              type="button"
                              onClick={() => {
                                const search = typeof window !== "undefined" && window.location.search ? `&${window.location.search.slice(1)}` : "";
                                navigate(`/app/sections?search=rating${search}`);
                              }}
                              style={{ background: "#000", color: "#fff", border: "none", borderRadius: "6px", padding: "6px 12px", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}
                            >
                              Browse Star Rating Sections
                            </button>
                          </div>
                        </div>

                        <div style={{ border: "1.5px solid #000", borderRadius: "10px", padding: "14px", display: "flex", gap: "12px", alignItems: "flex-start" }}>
                          <span style={{ fontSize: "16px" }}></span>
                          <div style={{ flex: 1 }}>
                            <strong style={{ fontSize: "12.5px", display: "block" }}>Implement Photo & Video Reviews Widget</strong>
                            <p style={{ margin: "4px 0 8px", fontSize: "11.5px", color: "#637381", lineHeight: "1.4" }}>
                              Add a modern photo grid review section to showcase user-generated photos and enhance social proof.
                            </p>
                            <button 
                              type="button"
                              onClick={() => {
                                const search = typeof window !== "undefined" && window.location.search ? `&${window.location.search.slice(1)}` : "";
                                navigate(`/app/sections?search=reviews${search}`);
                              }}
                              style={{ background: "#000", color: "#fff", border: "none", borderRadius: "6px", padding: "6px 12px", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}
                            >
                              Browse Reviews Sections
                            </button>
                          </div>
                        </div>

                        <div style={{ border: "1.5px solid #000", borderRadius: "10px", padding: "14px", display: "flex", gap: "12px", alignItems: "flex-start" }}>
                          <span style={{ fontSize: "16px" }}></span>
                          <div style={{ flex: 1 }}>
                            <strong style={{ fontSize: "12.5px", display: "block" }}>Deploy Testimonials Slider / Social Proof Carousel</strong>
                            <p style={{ margin: "4px 0 8px", fontSize: "11.5px", color: "#637381", lineHeight: "1.4" }}>
                              Showcase featured testimonials and store trust quotes using a high-quality responsive slider.
                            </p>
                            <button 
                              type="button"
                              onClick={() => {
                                const search = typeof window !== "undefined" && window.location.search ? `&${window.location.search.slice(1)}` : "";
                                navigate(`/app/sections?search=testimonial${search}`);
                              }}
                              style={{ background: "#000", color: "#fff", border: "none", borderRadius: "6px", padding: "6px 12px", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}
                            >
                              Browse Testimonials Sliders
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: CUSTOM SECTION REQUEST */}
          {activeTab === "request" && (
            <div className="tab-panel animate-fade-in">
              <div className="tab-section-header">
                <h2 className="panel-title">
                  <div className="panel-title-icon-wrapper">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>
                    </svg>
                  </div>
                  Bespoke <span className="green-text">Section Requests</span>
                </h2>
                <p className="panel-desc" style={{ marginTop: "12px", marginBottom: "32px" }}>
                  Have a highly specific custom section requirement or layout reference? Commission our expert liquid designers to build it custom for your theme at developer-friendly pricing.
                </p>
              </div>

              <div className="roadmap-grid-layout">
                <div className="roadmap-left-list" style={{ order: 2 }}>
                  <h3 style={{ fontSize: "15px", fontWeight: "800", color: "#111827", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                      <path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm-1 9H5V8h14v5z"/>
                    </svg>
                    Your {t("grow.tab_request")}s
                  </h3>
                  {customRequests.length === 0 ? (
                    <div className="empty-panel-box">
                      <span>
                        <svg viewBox="0 0 24 24" width="36" height="36" fill="#000000" style={{ opacity: 0.6 }}>
                          <path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm-1 9H5V8h14v5z"/>
                        </svg>
                      </span>
                      <p>No custom requests submitted yet. Submit your details using the form on the left!</p>
                    </div>
                  ) : (
                    <div className="request-list-deck">
                      {customRequests.map((req: any) => {
                        const { cleanDesc, screenshotUrl, sectionName, layoutRef } = parseRequestDescription(req.description);
                        return (
                          <div key={req.id} className="request-card-item">
                            <div className="header">
                              <span className="budget">Budget: <strong>{req.budget}</strong></span>
                              <span className={`badge-status ${req.status}`}>{req.status.toUpperCase()}</span>
                            </div>
                            {sectionName && (
                              <div style={{ fontSize: "13.5px", fontWeight: "800", color: "#111827", marginBottom: "4px" }}>
                                Section: <span style={{ color: "#2563eb" }}>{sectionName}</span>
                              </div>
                            )}
                            <p className="desc" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{cleanDesc || "Bespoke section layout request"}</p>
                            {layoutRef && (
                              <div style={{ fontSize: "11.5px", color: "#4b5563", marginTop: "4px" }}>
                                Reference: <a href={layoutRef} target="_blank" rel="noreferrer" style={{ color: "#2563eb", textDecoration: "underline" }}>{layoutRef}</a>
                              </div>
                            )}
                            {screenshotUrl && (
                              <div style={{ marginTop: '10px' }}>
                                <span style={{ fontSize: '11px', fontWeight: '700', color: '#374151', display: 'block', marginBottom: '4px' }}>Reference Visual / Screenshot:</span>
                                <a href={screenshotUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block' }}>
                                  <img src={screenshotUrl} alt="Reference Visual" style={{ maxHeight: '120px', maxWidth: '100%', objectFit: 'contain', borderRadius: '8px', border: '1.5px solid #d1d5db', background: '#f9fafb', padding: '4px' }} />
                                </a>
                              </div>
                            )}
                            <div className="footer" style={{ marginTop: '10px' }}>
                              <span>Request ID: {req.id}</span>
                              <span>{new Date(req.createdAt).toLocaleDateString()}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="roadmap-right-form" style={{ order: 1 }}>
                  <h3>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" style={{ marginRight: "8px", verticalAlign: "middle" }}>
                      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25z"/>
                    </svg>
                    Request a Custom Block
                  </h3>
                  <requestFetcher.Form method="POST" className="standard-form" data-save-bar onReset={() => { setReqDesc(""); setReqBudget("$50 - $100"); }}>
                    <input type="hidden" name="actionType" value="request" />
                    
                    <div className="field-group">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <label htmlFor="req-desc-id">Requirements detail</label>
                        <span style={{ fontSize: "11px", color: reqDesc.length > 500 ? "#ef4444" : "#9ca3af" }}>{reqDesc.length}/500</span>
                      </div>
                      <textarea
                        id="req-desc-id"
                        name="description"
                        maxLength={500}
                        placeholder="Paste details or links to reference layouts. Detail columns count, layout settings, sliders speed, etc..."
                        rows={6}
                        value={reqDesc}
                        onChange={(e) => setReqDesc(e.target.value)}
                        required
                      />
                    </div>

                    <div className="field-group">
                      <label htmlFor="req-budget-id">Target Budget Range</label>
                      <select
                        id="req-budget-id"
                        name="budget"
                        className="budget-select"
                        value={reqBudget}
                        onChange={(e) => setReqBudget(e.target.value)}
                      >
                        <option value="$30 - $50">$30 - $50 (Basic layout/accordion)</option>
                        <option value="$50 - $100">$50 - $100 (Advanced slider/marquee)</option>
                        <option value="$100 - $200">$100 - $200 (Complex Reels / Video blocks)</option>
                        <option value="Custom quote">Request custom developer quote</option>
                      </select>
                    </div>

                    <button type="submit" className="submit-btn" disabled={requestFetcher.state !== "idle" || reqDesc.trim() === ""}>
                      {requestFetcher.state !== "idle" ? t("common.submitting", "Submitting...") : `${t("common.submit", "Submit")} ${t("grow.tab_request")}`}
                    </button>
                  </requestFetcher.Form>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: SHOPIFY STORE BUILD / SETUP AGENCY */}
          {activeTab === "agency" && (
            <div className="tab-panel animate-fade-in">
              <div className="tab-section-header">
                <h2 className="panel-title">
                  <div className="panel-title-icon-wrapper" style={{ background: "#e1e3e5", color: "#202223" }}>
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H7c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.04-.42 1.99-1.07 2.75z"/>
                    </svg>
                  </div>
                  Shopify Store <span className="green-text" style={{ color: "#202223" }}>Design &amp; Build</span>
                </h2>
                <p className="panel-desc" style={{ marginTop: "12px", marginBottom: "32px" }}>
                  Need a brand new Shopify store built from scratch, or a complete high-converting redesign of your existing theme? Partner with our expert Shopify agency team to launch your premium custom storefront!
                </p>
              </div>

              <div className="roadmap-grid-layout">
                <div className="roadmap-left-list" style={{ order: 2 }}>
                  <h3 style={{ fontSize: "15px", fontWeight: "800", color: "#111827", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                      <path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm-1 9H5V8h14v5z"/>
                    </svg>
                    Your Store Enquiries
                  </h3>
                  {storeEnquiries.length === 0 ? (
                    <div className="empty-panel-box" style={{ borderColor: "#babfc3" }}>
                      <span>
                        <svg viewBox="0 0 24 24" width="36" height="36" fill="#202223" style={{ opacity: 0.6 }}>
                          <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
                        </svg>
                      </span>
                      <p>No store enquiries submitted yet. Share your store vision using the form on the left!</p>
                    </div>
                  ) : (
                    <div className="request-list-deck">
                      {storeEnquiries.map((enq: any) => {
                        const { cleanDesc, screenshotUrl } = parseRequestDescription(enq.description);
                        const displayImage = enq.imageUrl || screenshotUrl;
                        return (
                          <div key={enq.id} className="request-card-item" style={{ borderLeftColor: "#202223" }}>
                            <div className="header">
                              <span className="budget">Budget: <strong>{enq.budget}</strong></span>
                              <span className={`badge-status ${enq.status}`} style={{ background: "#f1f1f1", color: "#202223" }}>{enq.status.toUpperCase()}</span>
                            </div>
                            <p className="desc" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{cleanDesc || enq.description}</p>
                            {displayImage && (
                              <div style={{ marginTop: '10px' }}>
                                <span style={{ fontSize: '11px', fontWeight: '700', color: '#374151', display: 'block', marginBottom: '4px' }}>Reference Visual:</span>
                                <a href={displayImage} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block' }}>
                                  <img src={displayImage} alt="Reference Visual" style={{ maxHeight: '120px', maxWidth: '100%', objectFit: 'contain', borderRadius: '8px', border: '1.5px solid #d1d5db', background: '#f9fafb', padding: '4px' }} />
                                </a>
                              </div>
                            )}
                            <div className="footer" style={{ marginTop: '10px' }}>
                              <span>Email: {enq.email}</span>
                              <span>{new Date(enq.createdAt).toLocaleDateString()}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="roadmap-right-form" style={{ order: 1, borderTopColor: "#000000" }}>
                  <h3>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" style={{ marginRight: "8px", verticalAlign: "middle", color: "#000000" }}>
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/>
                    </svg>
                    Send Us Your Vision
                  </h3>
                  <enquiryFetcher.Form method="POST" className="standard-form" data-save-bar onReset={() => { setStoreEnquiryEmail(email || ""); setStoreEnquiryBudget("$1000 - $2500"); setStoreEnquiryDesc(""); setStoreEnquiryImage(null); }}>
                    <input type="hidden" name="actionType" value="storeEnquiry" />
                    
                    <div className="field-group">
                      <label htmlFor="store-email-id">Contact Email</label>
                      <input
                        id="store-email-id"
                        type="email"
                        name="email"
                        placeholder="your@email.com"
                        value={storeEnquiryEmail}
                        onChange={(e) => setStoreEnquiryEmail(e.target.value)}
                        required
                      />
                    </div>

                    <div className="field-group">
                      <label htmlFor="store-budget-id">Estimated Store Budget</label>
                      <select
                        id="store-budget-id"
                        name="budget"
                        className="budget-select"
                        value={storeEnquiryBudget}
                        onChange={(e) => setStoreEnquiryBudget(e.target.value)}
                      >
                        <option value="$500 - $1000">$500 - $1000 (Simple setup / redesign)</option>
                        <option value="$1000 - $2500">$1000 - $2500 (Custom brand shop)</option>
                        <option value="$2500 - $5000">$2500 - $5000 (Fully custom design + integrations)</option>
                        <option value="$5000+">$5000+ (Enterprise headless/heavy setups)</option>
                        <option value="Custom quote">Let's discuss and customize quotes</option>
                      </select>
                    </div>

                    <div className="field-group">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <label htmlFor="store-desc-id">Share details of the project</label>
                        <span style={{ fontSize: "11px", color: storeEnquiryDesc.length > 500 ? "#ef4444" : "#9ca3af" }}>{storeEnquiryDesc.length}/500</span>
                      </div>
                      <textarea
                        id="store-desc-id"
                        name="description"
                        maxLength={500}
                        placeholder="Tell us about your brand/niche, what design styles you like, features you need, or paste links to design references..."
                        rows={5}
                        value={storeEnquiryDesc}
                        onChange={(e) => setStoreEnquiryDesc(e.target.value)}
                        required
                      />
                    </div>

                    <div className="field-group">
                      <label htmlFor="store-file-id">Upload Reference Image (Optional)</label>
                      <input
                        id="store-file-id"
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        style={{
                          padding: '8px',
                          border: '1.5px dashed #babfc3',
                          borderRadius: '10px',
                          cursor: 'pointer',
                          fontSize: '12px',
                          width: '100%',
                          boxSizing: 'border-box'
                        }}
                      />
                      {storeEnquiryImage && (
                        <div style={{ marginTop: '10px', position: 'relative', display: 'inline-block' }}>
                          <img src={storeEnquiryImage} alt="Preview" style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #d1d5db' }} />
                          <button
                            type="button"
                            onClick={() => setStoreEnquiryImage(null)}
                            style={{
                              position: 'absolute',
                              top: '-6px',
                              right: '-6px',
                              background: '#ef4444',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '50%',
                              width: '18px',
                              height: '18px',
                              fontSize: '10px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              fontWeight: 'bold'
                            }}
                            title="Remove uploaded image"
                          >
                            ✕
                          </button>
                        </div>
                      )}
                      <input type="hidden" name="imageUrl" value={storeEnquiryImage || ""} />
                    </div>

                    <button type="submit" className="submit-btn" style={{ background: "#202223" }} disabled={enquiryFetcher.state !== "idle" || storeEnquiryDesc.trim() === ""}>
                      {enquiryFetcher.state !== "idle" ? "Sending..." : "Submit Store Enquiry"}
                    </button>
                  </enquiryFetcher.Form>
                </div>
              </div>
            </div>
          )}

      </div>

      {/* CONFIRMATION MODALS */}
      {activeModal && (
        <div className="modal-overlay" onClick={() => setActiveModal(null)}>
          <div className="modal-content animate-zoom-in" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-btn" onClick={() => setActiveModal(null)} title="Close modal">✕</button>
            
            {activeModal === "claimed" && (
              <div className="modal-celebrate">
                <span className="modal-emoji"></span>
                <h2>Template Claimed Successfully!</h2>
                <p>
                  The premium <strong style={{ color: "#111827" }}>{monthlyFreeSection.name}</strong> is now registered to your account and the Liquid template code has been added to your theme library.
                </p>
                <div className="modal-actions">
                  {(claimFetcher.data?.deepLink || deepLink) && (
                    <a
                      href={claimFetcher.data?.deepLink || deepLink}
                      target="_blank"
                      rel="noreferrer"
                      className="modal-action-btn btn-primary"
                    >
                      ↗ Open Theme Customize Editor
                    </a>
                  )}
                  <button className="modal-action-btn btn-secondary" onClick={() => setActiveModal(null)}>
                    Done
                  </button>
                </div>
              </div>
            )}

            {activeModal === "suggested" && (
              <div className="modal-celebrate">
                <img src={starIcon} className="modal-icon" alt="" />
                <h2>Section Proposal Submitted!</h2>
                <p>
                  Thank you for suggesting your template idea! We have published it to the roadmap. Other merchants can now upvote your submission.
                </p>
                <div className="modal-actions">
                  <button className="modal-action-btn btn-primary" onClick={() => { setActiveModal(null); setActiveTab("roadmap"); }}>
                    View Voting Board
                  </button>
                </div>
              </div>
            )}

            {activeModal === "request" && (
              <div className="modal-celebrate">
                <img src={mailInboxIcon} className="modal-icon" alt="" />
                <h2>Request Logged!</h2>
                <p>
                  Your bespoke custom request has been successfully queued. Our Liquid design team will review your requirements and follow up with a mock draft and exact quotation within 24 hours.
                </p>
                <div className="modal-actions">
                  <button className="modal-action-btn btn-primary" onClick={() => { setActiveModal(null); setActiveTab("request"); }}>
                    View Request Logs
                  </button>
                </div>
              </div>
            )}

            {activeModal === "storeEnquiry" && (
              <div className="modal-celebrate">
                <span className="modal-emoji"></span>
                <h2 style={{ marginTop: '16px' }}>Enquiry Received!</h2>
                <p>
                  Thank you for sharing your Shopify store vision! Our store build &amp; design team has queued your enquiry and will contact you at your email address within 24 hours.
                </p>
                <div className="modal-actions">
                  <button className="modal-action-btn btn-primary" style={{ background: '#202223' }} onClick={() => { setActiveModal(null); setActiveTab("agency"); }}>
                    View Enquiry Logs
                  </button>
                </div>
              </div>
            )}
            
          </div>
        </div>
      )}

      {/* STYLESHEET */}
      <style dangerouslySetInnerHTML={{ __html: `
        /* General Page Styling */
        .grow-page {
          padding: 32px;
          background: #f6f6f7;
          color: #202223;
          min-height: 100vh;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
        }

        /* Toast Notifications */
        .grow-toast {
          position: fixed;
          top: 24px;
          right: 24px;
          background: #ffffff;
          border-left: 5px solid #202223;
          border-radius: 12px;
          padding: 16px 20px;
          box-shadow: 0 10px 30px rgba(0,0,0,0.08);
          display: flex;
          align-items: center;
          gap: 12px;
          z-index: 100000;
          animation: slideInRight 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
          max-width: 400px;
        }
        .grow-toast--error {
          border-left-color: #ef4444;
        }
        .grow-toast-icon {
          font-size: 20px;
        }
        .grow-toast-text {
          font-size: 14px;
          font-weight: 600;
          color: #202223;
          line-height: 1.4;
          flex: 1;
        }
        .grow-toast-close {
          background: none;
          border: none;
          color: #8c9196;
          cursor: pointer;
          font-size: 14px;
          font-weight: bold;
          padding: 4px;
        }
        .grow-toast-close:hover {
          color: #202223;
        }

        /* Hero Banner Header */
        .grow-hero {
          position: relative;
          background-color: #202223;
          background-image: radial-gradient(circle at 100% 150%, rgba(255, 255, 255, 0.04) 0%, transparent 60%),
                            radial-gradient(circle at 0% -50%, rgba(255, 255, 255, 0.04) 0%, transparent 50%),
                            repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.01) 0px, rgba(255, 255, 255, 0.01) 2px, transparent 2px, transparent 10px),
                            linear-gradient(135deg, #202223 0%, #151617 100%);
          border: 1px solid #ebebeb;
          border-radius: 16px;
          padding: 24px 32px;
          color: #ffffff;
          overflow: hidden;
          margin-bottom: 24px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.03);
          width: 100%;
          box-sizing: border-box;
        }
        .grow-hero-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
        }
        .grow-hero-text {
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
        }
        .grow-hero-header-row {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin-bottom: 2px;
        }
        .grow-logo-container {
          background: #ffffff;
          border-radius: 8px;
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
        }
        .grow-logo-img {
          width: 20px;
          height: 20px;
          object-fit: contain;
        }
        .grow-welcome-badge {
          display: inline-block;
          background: rgba(255, 255, 255, 0.1);
          border: 1px solid rgba(255, 255, 255, 0.2);
          border-radius: 50px;
          padding: 4px 12px;
          font-size: 9px;
          font-weight: 800;
          color: #ffffff;
          letter-spacing: 1px;
        }
        .grow-hero-title {
          font-size: 28px;
          font-weight: 800;
          color: #ffffff;
          margin: 0;
          letter-spacing: -0.5px;
          line-height: 1.2;
        }
        .hero-title-accent {
          color: #dadbde;
        }
        .grow-hero-subtitle {
          font-size: 13.5px;
          line-height: 1.5;
          margin: 0 0 4px;
          color: rgba(255, 255, 255, 0.8);
          max-width: 650px;
        }
        .grow-plan-pill {
          display: inline-flex;
          align-items: center;
          background: rgba(255, 255, 255, 0.1);
          padding: 6px 14px;
          border-radius: 50px;
          font-size: 11px;
          font-weight: 700;
          border: 1px solid rgba(255, 255, 255, 0.15);
        }
        .lock-icon {
          color: #fbbf24;
        }
        .grow-plan-pill .plan-highlight {
          color: #ffffff;
          margin-left: 6px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        /* Shopify Polaris Style Sub-Header Tabs */
        .grow-tabs {
          display: flex;
          justify-content: center;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 24px;
          background: transparent;
          padding: 8px 4px;
          border-bottom: none;
          width: 100%;
        }
        .grow-tab-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          background: #22252a !important;
          border: 2px solid transparent !important;
          border-radius: 100px;
          padding: 10px 22px;
          cursor: pointer;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
          color: #ffffff !important;
          font-weight: 700;
          font-size: 13.5px;
          flex-shrink: 0;
          box-shadow: none;
          user-select: none;
        }
        .tab-left-content {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .grow-tab-btn:hover {
          color: #ffffff !important;
          background: #1a1c20 !important;
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(0,0,0,0.2) !important;
        }
        .grow-tab-btn--active {
          background: #000000 !important;
          color: #ffffff !important;
          font-weight: 700;
          border: 2px solid #ffffff !important;
          box-shadow: 0 0 0 2px #000000, 0 4px 12px rgba(0, 0, 0, 0.25) !important;
        }
        .grow-tab-btn--active:hover {
          background: #000000 !important;
          color: #ffffff !important;
          border: 2px solid #ffffff !important;
          box-shadow: 0 0 0 2px #000000, 0 6px 16px rgba(0, 0, 0, 0.35) !important;
        }
        .tab-icon-wrapper {
          width: 24px;
          height: 24px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(255, 255, 255, 0.15);
          border: none;
          transition: all 0.2s ease;
        }
        .grow-tab-btn:hover .tab-icon-wrapper {
          background: rgba(255, 255, 255, 0.25);
        }
        .grow-tab-btn--active .tab-icon-wrapper {
          background: #ffffff;
        }
        .grow-tab-icon {
          width: 12px;
          height: 12px;
          object-fit: contain;
          transition: transform 0.2s ease;
          filter: brightness(0) invert(1);
        }
        .grow-tab-btn--active .grow-tab-icon {
          filter: brightness(0);
        }
        .grow-tab-details {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .grow-tab-title {
          font-size: 13.5px;
          color: inherit;
        }
        .grow-tab-desc {
          font-size: 11px;
          opacity: 0.7;
          font-weight: 400;
          color: inherit;
        }
        .grow-tab-desc::before {
          content: " • ";
          margin-right: 6px;
        }
        .grow-tab-chevron {
          display: none;
        }

        /* Container Panel */
        .grow-content-container {
          background: #ffffff;
          border-radius: 16px;
          border: 1px solid #ebebeb;
          box-shadow: 0 4px 15px rgba(0,0,0,0.01);
          overflow: hidden;
          width: 100%;
          box-sizing: border-box;
        }
        .tab-panel {
          padding: 40px;
        }

        /* Split layouts inside panels */
        .clean-panel-layout {
          display: grid;
          grid-template-columns: 1.15fr 1fr;
          gap: 48px;
          align-items: start;
        }
        .panel-text-block {
          display: flex;
          flex-direction: column;
          gap: 24px;
        }
        .panel-title {
          font-size: 24px;
          font-weight: 800;
          color: #202223;
          margin: 0;
          display: flex;
          align-items: center;
          gap: 12px;
          letter-spacing: -0.5px;
        }
        .panel-title-icon-wrapper {
          width: 38px;
          height: 38px;
          border-radius: 50%;
          background: #f4f6f8;
          color: #202223;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .green-text {
          color: #202223;
        }
        .green-heart {
          display: inline-block;
          animation: beat 1.5s infinite alternate;
        }
        @keyframes beat {
          to { transform: scale(1.15); }
        }
        .panel-desc {
          font-size: 14px;
          line-height: 1.6;
          color: #6d7175;
          margin: 0;
        }

        /* Countdown Timer Layout */
        .timer-section-box {
          background: #f9fafb;
          border: 1px solid #e5e7eb;
          border-radius: 16px;
          padding: 20px 24px;
        }
        .timer-meta-label {
          font-size: 10px;
          font-weight: 800;
          color: #202223;
          letter-spacing: 0.8px;
          display: flex;
          align-items: center;
          gap: 6px;
          margin-bottom: 12px;
          text-transform: uppercase;
        }
        .timer-clock-icon {
          color: #202223;
        }
        .timer-countdown-row {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .timer-digit-block {
          background: #ffffff;
          border: 1.5px solid #e5e7eb;
          border-radius: 12px;
          padding: 10px 14px;
          display: flex;
          flex-direction: column;
          align-items: center;
          min-width: 64px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.015);
        }
        .timer-digit-block .val {
          font-size: 24px;
          font-weight: 800;
          color: #202223;
        }
        .timer-digit-block .lbl {
          font-size: 9px;
          font-weight: 700;
          color: #8c9196;
          letter-spacing: 0.5px;
        }
        .timer-countdown-row .colon {
          font-size: 24px;
          font-weight: 800;
          color: #d1d5db;
        }

        /* Actions buttons */
        .claim-action-btn {
          position: relative;
          width: 100%;
          border: none;
          padding: 18px 24px;
          border-radius: 14px;
          font-size: 15px;
          font-weight: 800;
          cursor: pointer;
          transition: all 0.2s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
        }
        .claim-action-btn--active {
          background: #202223;
          color: #ffffff;
          box-shadow: 0 4px 16px rgba(0,0,0,0.08);
        }
        .claim-action-btn--active:hover {
          background: #151617;
          transform: translateY(-2px);
          box-shadow: 0 8px 24px rgba(0,0,0,0.12);
        }
        .claim-action-btn .btn-arrow-circle {
          position: absolute;
          right: 20px;
          background: #ffffff;
          width: 26px;
          height: 26px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #202223;
          transition: transform 0.2s ease;
        }
        .claim-action-btn--active:hover .btn-arrow-circle {
          transform: translateX(2px);
        }
        .claim-action-btn--editor {
          background: #ffffff;
          border: 2px solid #202223;
          color: #202223;
        }
        .claim-action-btn--editor:hover {
          background: #f6f6f7;
          transform: translateY(-2px);
        }
        .success-claimed-banner {
          background: #f4f6f8;
          border: 1.5px dashed #babfc3;
          border-radius: 16px;
          padding: 20px;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
        }
        .success-badge-lbl {
          background: #e1e3e5;
          color: #202223;
          font-size: 10px;
          font-weight: 800;
          padding: 5px 14px;
          border-radius: 50px;
        }
        .success-claimed-banner p {
          font-size: 13.5px;
          line-height: 1.5;
          color: #6d7175;
          margin: 0;
        }

        /* Bottom Tags */
        .claim-bottom-tags {
          display: flex;
          gap: 20px;
          margin-top: 18px;
          flex-wrap: wrap;
        }
        .claim-tag {
          font-size: 12.5px;
          font-weight: 600;
          color: #6d7175;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .tag-svg-icon {
          color: #202223;
        }

        /* Rewards panel right media block styled as a browser mockup */
        .panel-media-block {
          background: #ffffff;
          border: 1px solid #ebebeb;
          border-radius: 20px;
          padding: 24px;
          display: flex;
          flex-direction: column;
          box-shadow: 0 4px 15px rgba(0,0,0,0.01);
        }
        .media-badge {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.5px;
          color: #202223;
          margin-bottom: 16px;
          text-transform: uppercase;
        }
        .chevron-indicator {
          color: #8c9196;
        }
        .media-card-shadow {
          position: relative;
          width: 100%;
          aspect-ratio: 16/10;
          border-radius: 12px;
          overflow: hidden;
          background: #ffffff;
          margin-bottom: 16px;
          border: 1px solid #e5e7eb;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .media-content-gif {
          width: 100%;
          height: 100%;
          object-fit: contain;
          display: block;
        }
        .slideshow-arrow {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          width: 32px;
          height: 32px;
          background: rgba(255, 255, 255, 0.9);
          border: 1px solid #ebebeb;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 10px;
          color: #202223;
          cursor: pointer;
          transition: all 0.2s;
          box-shadow: 0 2px 8px rgba(0,0,0,0.05);
          z-index: 10;
        }
        .slideshow-arrow:hover {
          background: #ffffff;
          transform: translateY(-50%) scale(1.05);
          color: #202223;
        }
        .slideshow-arrow.prev { left: 12px; }
        .slideshow-arrow.next { right: 12px; }

        .media-footer-meta {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }
        .meta-left {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .media-footer-meta .title {
          font-size: 16px;
          font-weight: 800;
          color: #202223;
        }
        .badges-row {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .media-footer-meta .badge-pill {
          font-size: 9.5px;
          font-weight: 700;
          padding: 4px 10px;
          border-radius: 50px;
        }
        .value-badge {
          background: #e1e3e5;
          color: #202223;
        }
        .outline-badge {
          background: #f9fafb;
          border: 1px solid #e5e7eb;
          color: #6d7175;
        }
        .outline-badge.font-bold {
          font-weight: 800;
        }

        /* Branding Trust Badge styles */
        .feature-bullets-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 20px;
        }
        .bullet-item {
          display: flex;
          gap: 16px;
          align-items: start;
        }
        .bullet-icon-wrapper {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: #f4f6f8;
          color: #202223;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .bullet-item h5 {
          font-size: 14.5px;
          font-weight: 700;
          margin: 0 0 4px;
          color: #202223;
        }
        .bullet-item p {
          font-size: 12.5px;
          line-height: 1.5;
          margin: 0;
          color: #6d7175;
        }
        .premium-upgrade-card {
          background: #202223;
          border-radius: 16px;
          padding: 24px;
          color: #ffffff;
          margin-top: 10px;
          box-shadow: 0 8px 24px rgba(0,0,0,0.1);
        }
        .premium-upgrade-card h4 {
          font-size: 15px;
          font-weight: 800;
          margin: 0 0 8px;
        }
        .premium-upgrade-card p {
          font-size: 13px;
          line-height: 1.55;
          margin: 0 0 16px;
          opacity: 0.9;
        }
        .pro-upgrade-btn {
          background: #ffffff;
          border: none;
          color: #202223;
          padding: 12px 24px;
          border-radius: 12px;
          font-size: 13px;
          font-weight: bold;
          cursor: pointer;
          transition: all 0.2s;
        }
        .pro-upgrade-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 15px rgba(255,255,255,0.25);
        }

        /* -- Branding Plan Modal ------------------- */
        .branding-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.6);
          backdrop-filter: blur(4px);
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
          animation: fadeInOverlay 0.2s ease;
          overflow-y: auto;
        }
        @keyframes fadeInOverlay {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .branding-modal-box {
          background: #ffffff;
          border-radius: 16px;
          padding: 22px 24px 20px;
          max-width: 440px;
          width: 100%;
          max-height: 90vh;
          overflow-y: auto;
          position: relative;
          box-shadow: 0 24px 60px rgba(0,0,0,0.22);
          animation: slideUpModal 0.25s cubic-bezier(0.34,1.56,0.64,1);
        }
        @keyframes slideUpModal {
          from { transform: translateY(24px) scale(0.96); opacity: 0; }
          to { transform: translateY(0) scale(1); opacity: 1; }
        }
        .branding-modal-close {
          position: absolute;
          top: 16px; right: 16px;
          background: #f4f4f5;
          border: none;
          border-radius: 50%;
          width: 32px; height: 32px;
          cursor: pointer;
          font-size: 14px;
          color: #52525b;
          display: flex; align-items: center; justify-content: center;
          transition: background 0.15s;
        }
        .branding-modal-close:hover { background: #e4e4e7; }
        .branding-modal-top {
          text-align: center;
          padding-bottom: 14px;
          border-bottom: 1px solid #f4f4f5;
          margin-bottom: 16px;
        }
        .branding-plan-badge {
          display: inline-block;
          background: #18181b;
          color: #ffffff;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.5px;
          padding: 3px 10px;
          border-radius: 20px;
          margin-bottom: 10px;
        }
        .branding-plan-price {
          display: flex;
          align-items: baseline;
          justify-content: center;
          gap: 4px;
          margin-bottom: 6px;
        }
        .branding-price-amount {
          font-size: 38px;
          font-weight: 900;
          color: #18181b;
          line-height: 1;
        }
        .branding-price-period {
          font-size: 14px;
          color: #71717a;
          font-weight: 500;
        }
        .branding-plan-tagline {
          font-size: 12.5px;
          color: #52525b;
          line-height: 1.5;
          margin: 0;
        }
        .branding-features-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
          margin-bottom: 14px;
        }
        .branding-feature-item {
          display: flex;
          align-items: flex-start;
          gap: 10px;
        }
        .branding-check {
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: #18181b;
          color: #ffffff;
          font-size: 10px;
          font-weight: 900;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          margin-top: 1px;
        }
        .branding-feature-item strong {
          display: block;
          font-size: 12px;
          font-weight: 700;
          color: #18181b;
          margin-bottom: 1px;
        }
        .branding-feature-item p {
          font-size: 11.5px;
          color: #71717a;
          margin: 0;
          line-height: 1.45;
        }
        .branding-modal-how {
          background: #f9f9f9;
          border-radius: 10px;
          padding: 11px 14px;
          margin-bottom: 14px;
          font-size: 12px;
          color: #52525b;
          line-height: 1.55;
        }
        .branding-modal-how strong {
          display: block;
          color: #18181b;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.5px;
          margin-bottom: 6px;
          text-transform: uppercase;
        }
        .branding-modal-how ol {
          margin: 0;
          padding-left: 16px;
        }
        .branding-modal-how li { margin-bottom: 3px; }
        .branding-modal-actions {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .branding-cta-btn {
          width: 100%;
          background: #18181b;
          color: #ffffff;
          border: none;
          border-radius: 10px;
          padding: 13px 20px;
          font-size: 13.5px;
          font-weight: 800;
          cursor: pointer;
          transition: all 0.2s;
          letter-spacing: 0.3px;
        }
        .branding-cta-btn:hover {
          background: #000000;
          transform: translateY(-2px);
          box-shadow: 0 8px 24px rgba(0,0,0,0.2);
        }
        .branding-cancel-btn {
          width: 100%;
          background: transparent;
          color: #71717a;
          border: 1px solid #e4e4e7;
          border-radius: 12px;
          padding: 12px 20px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }
        .branding-cancel-btn:hover { background: #f4f4f5; color: #18181b; }
        .branding-secure-note {
          text-align: center;
          font-size: 11.5px;
          color: #a1a1aa;
          margin: 14px 0 0;
        }

        /* Footer Simulator styles */
        .footer-simulator-deck {
          width: 100%;
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 16px;
          overflow: hidden;
          margin: 16px 0;
          box-shadow: 0 4px 15px rgba(0,0,0,0.02);
        }
        .footer-top-deck {
          padding: 24px;
          display: flex;
          justify-content: space-between;
          border-bottom: 1px solid #f3f4f6;
        }
        .footer-col {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .footer-col h4 {
          font-size: 11px;
          font-weight: bold;
          text-transform: uppercase;
          margin: 0;
          color: #9ca3af;
          letter-spacing: 0.5px;
        }
        .footer-col span {
          font-size: 11px;
          color: #6d7175;
        }
        .footer-col input {
          padding: 8px 12px;
          border: 1.5px solid #e5e7eb;
          border-radius: 8px;
          font-size: 11px;
          background: #fafafa;
        }
        .footer-bottom-deck {
          padding: 16px 24px;
          font-size: 11px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          transition: all 0.2s ease;
        }
        .prime-section-hub-badge-tag {
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }
        .badge-pill {
          font-weight: 800;
          padding: 3px 8px;
          border-radius: 50px;
          font-size: 10px;
        }

        .footer-bottom-deck.theme-classic { background: #f3f4f6; color: #4b5563; }
        .footer-bottom-deck.theme-classic .badge-pill { background: #e5e7eb; color: #1f2937; }

        .footer-bottom-deck.theme-light { background: #ffffff; color: #1f2937; border-top: 1px solid #f3f4f6; }
        .footer-bottom-deck.theme-light .badge-pill { background: #f3f4f6; color: #1f2937; border: 1px solid #e5e7eb; }

        .footer-bottom-deck.theme-dark { background: #111827; color: #9ca3af; }
        .footer-bottom-deck.theme-dark .badge-pill { background: #1f2937; color: #f9fafb; }

        .footer-bottom-deck.theme-sage { background: #f4f6f8; color: #202223; }
        .footer-bottom-deck.theme-sage .badge-pill { background: #202223; color: #ffffff; }

        .simulator-theme-controls {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-top: 1px solid #e5e7eb;
          padding-top: 16px;
        }
        .simulator-theme-controls .lbl {
          font-size: 13px;
          font-weight: bold;
          color: #202223;
        }
        .buttons-row {
          display: flex;
          gap: 8px;
        }
        .theme-tab-btn {
          border: 1.5px solid #e5e7eb;
          background: #ffffff;
          padding: 8px 14px;
          border-radius: 10px;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s ease;
          color: #6d7175;
        }
        .theme-tab-btn:hover {
          border-color: #202223;
          color: #202223;
        }
        .theme-tab-btn.active {
          background: #f6f6f7;
          border-color: #202223;
          color: #202223;
        }

        /* Roadmap Voting Grid & Forms */
        .roadmap-grid-layout {
          display: grid;
          grid-template-columns: 1.35fr 1fr;
          gap: 36px;
        }
        .roadmap-left-list {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .sub-section-title {
          font-size: 16px;
          font-weight: 800;
          margin: 0 0 8px;
          color: #202223;
          letter-spacing: -0.3px;
        }
        .roadmap-card-item {
          background: #ffffff;
          border: 1.5px solid #e5e7eb;
          border-radius: 16px;
          padding: 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
          transition: all 0.25s ease;
        }
        .roadmap-card-item:hover {
          transform: translateY(-2px);
          border-color: #202223;
          box-shadow: 0 10px 25px rgba(0,0,0,0.02);
        }
        .roadmap-card-info {
          display: flex;
          flex-direction: column;
          gap: 6px;
          flex: 1;
        }
        .roadmap-card-info h4 {
          font-size: 14.5px;
          font-weight: 800;
          margin: 0;
          color: #202223;
        }
        .roadmap-card-info p {
          font-size: 13px;
          line-height: 1.5;
          margin: 0;
          color: #6d7175;
        }
        .roadmap-status-chip {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 9px;
          font-weight: 800;
          color: #202223;
          background: #e1e3e5;
          width: fit-content;
          padding: 3px 10px;
          border-radius: 50px;
          margin-top: 6px;
          letter-spacing: 0.5px;
        }
        .roadmap-status-chip .dot {
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: #202223;
        }
        .vote-count-btn {
          background: #ffffff;
          border: 1.5px solid #d1d5db;
          border-radius: 14px;
          padding: 10px 16px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 3px;
          cursor: pointer;
          min-width: 66px;
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .vote-count-btn:hover {
          transform: scale(1.05);
          border-color: #202223;
          background: #f6f6f7;
        }
        .vote-count-btn.voted {
          background: #202223;
          border-color: #202223;
        }
        .vote-count-btn.voted .count {
          color: #ffffff;
        }
        .vote-heart-icon {
          width: 18px;
          height: 18px;
          fill: #9ca3af;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .vote-count-btn:hover .vote-heart-icon {
          fill: #202223;
          transform: scale(1.15);
        }
        .vote-count-btn.voted .vote-heart-icon {
          fill: #ffffff;
        }
        .vote-count-btn .count {
          font-size: 12px;
          font-weight: 800;
          color: #6d7175;
        }
        .vote-count-btn.voted .count {
          color: #ffffff;
        }

        /* Forms styles */
        .roadmap-right-form {
          background: #ffffff;
          border: 1.5px solid #e5e7eb;
          border-radius: 20px;
          padding: 28px;
          height: fit-content;
          box-shadow: 0 4px 15px rgba(0,0,0,0.01);
        }
        .roadmap-right-form h3 {
          font-size: 16px;
          font-weight: 800;
          margin: 0 0 20px;
          color: #202223;
          letter-spacing: -0.3px;
          display: flex;
          align-items: center;
        }
        .standard-form {
          display: flex;
          flex-direction: column;
          gap: 18px;
        }
        .field-group {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .field-group label {
          font-size: 12px;
          font-weight: 700;
          color: #202223;
        }
        .field-group input,
        .field-group textarea,
        .field-group select {
          padding: 12px 14px;
          border: 1.5px solid #e5e7eb;
          border-radius: 12px;
          font-size: 13px;
          font-family: inherit;
          color: #202223;
          background: #ffffff;
          transition: all 0.2s;
        }
        .field-group input:focus,
        .field-group textarea:focus,
        .field-group select:focus {
          border-color: #202223;
          outline: none;
          box-shadow: 0 0 0 3px rgba(32,34,35,0.08);
        }
        .submit-btn {
          background: #202223;
          color: #ffffff;
          border: none;
          padding: 14px;
          border-radius: 12px;
          font-size: 13.5px;
          font-weight: 800;
          cursor: pointer;
          transition: all 0.2s;
          box-shadow: 0 4px 12px rgba(0,0,0,0.08);
        }
        .submit-btn:hover {
          transform: translateY(-1px);
          background: #151617;
        }

        /* Showcase gallery styling */
        .empty-panel-box {
          border: 1.5px dashed #ebebeb;
          border-radius: 16px;
          padding: 48px 24px;
          text-align: center;
          background: #f9fafb;
        }
        .empty-panel-box span { font-size: 32px; display: block; margin-bottom: 12px; }
        .empty-panel-box p { font-size: 13.5px; color: #6d7175; margin: 0; }

        .showcase-list-deck {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        .showcase-card-deck {
          background: #ffffff;
          border: 1.5px solid #e5e7eb;
          border-radius: 16px;
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 10px;
          transition: all 0.2s;
        }
        .showcase-card-deck:hover {
          border-color: #202223;
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(0,0,0,0.02);
        }
        .showcase-card-deck .card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .showcase-card-deck .url {
          font-size: 14.5px;
          font-weight: 800;
          color: #202223;
        }
        .showcase-card-deck .stat {
          background: #e1e3e5;
          color: #202223;
          font-size: 11px;
          font-weight: 800;
          padding: 4px 12px;
          border-radius: 50px;
        }
        .showcase-card-deck .desc {
          font-size: 13px;
          line-height: 1.55;
          margin: 0;
          color: #6d7175;
        }
        .showcase-card-deck .footer {
          display: flex;
          justify-content: space-between;
          font-size: 11px;
          color: #8c9196;
          border-top: 1px solid #f3f4f6;
          padding-top: 10px;
        }

        /* Requests log styling */
        .request-list-deck {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        .request-card-item {
          background: #ffffff;
          border: 1.5px solid #e5e7eb;
          border-radius: 16px;
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 10px;
          transition: all 0.2s;
        }
        .request-card-item:hover {
          border-color: #202223;
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(0,0,0,0.02);
        }
        .request-card-item .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .request-card-item .budget {
          font-size: 13px;
          color: #6d7175;
        }
        .request-card-item .badge-status {
          font-size: 9.5px;
          font-weight: 800;
          padding: 4px 12px;
          border-radius: 50px;
          letter-spacing: 0.5px;
        }
        .request-card-item .badge-status.pending { background: #ffe8c8; color: #8a6100; }
        .request-card-item .badge-status.reviewing { background: #e2f1ff; color: #005fcc; }
        .request-card-item .badge-status.completed { background: #dcfce7; color: #15803d; }
        .request-card-item .desc {
          font-size: 13px;
          line-height: 1.55;
          color: #202223;
          margin: 0;
        }
        .request-card-item .footer {
          display: flex;
          justify-content: space-between;
          font-size: 10.5px;
          color: #8c9196;
          border-top: 1px solid #f3f4f6;
          padding-top: 10px;
        }

        /* Modals and Overlays */
        .modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(32, 34, 35, 0.4);
          backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 100000;
          animation: fadeIn 0.25s ease forwards;
        }
        .modal-content {
          background: #ffffff;
          border-radius: 24px;
          padding: 40px;
          max-width: 480px;
          width: 90%;
          box-shadow: 0 20px 50px rgba(32, 34, 35, 0.15);
          position: relative;
        }
        .modal-close-btn {
          position: absolute;
          top: 20px;
          right: 20px;
          background: none;
          border: none;
          font-size: 20px;
          color: #8c9196;
          cursor: pointer;
        }
        .modal-close-btn:hover {
          color: #202223;
        }
        .modal-celebrate {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 14px;
        }
        .modal-emoji {
          font-size: 52px;
        }
        .modal-icon {
          width: 56px;
          height: 56px;
          object-fit: contain;
          margin-bottom: 4px;
        }
        .modal-celebrate h2 {
          font-size: 22px;
          font-weight: 800;
          margin: 0;
          color: #202223;
          letter-spacing: -0.5px;
        }
        .modal-celebrate p {
          font-size: 14px;
          line-height: 1.6;
          color: #6d7175;
          margin: 0;
        }
        .modal-actions {
          display: flex;
          flex-direction: column;
          gap: 10px;
          width: 100%;
          margin-top: 20px;
        }
        .modal-action-btn {
          width: 100%;
          padding: 14px;
          border-radius: 12px;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          text-align: center;
          text-decoration: none;
          transition: all 0.2s;
        }
        .modal-action-btn.btn-primary {
          background: #202223;
          color: #ffffff;
          border: none;
          box-shadow: 0 4px 15px rgba(0,0,0,0.08);
        }
        .modal-action-btn.btn-primary:hover {
          transform: translateY(-1px);
          background: #151617;
          box-shadow: 0 6px 16px rgba(0,0,0,0.12);
        }
        .modal-action-btn.btn-secondary {
          background: #ffffff;
          border: 1.5px solid #e5e7eb;
          color: #6d7175;
        }
        .modal-action-btn.btn-secondary:hover {
          background: #f9fafb;
          border-color: #202223;
          color: #202223;
        }

        /* Responsive Layouts */
        @media (max-width: 1366px) {
          .grow-hero-content {
            grid-template-columns: 1.1fr 1fr;
            gap: 24px;
          }
          .clean-panel-layout {
            grid-template-columns: 1fr;
            gap: 32px;
          }
          .roadmap-grid-layout {
            grid-template-columns: 1fr;
            gap: 32px;
          }
        }
        @media (max-width: 1440px) {
          .grow-tabs { gap: 8px; }
          .grow-tab-btn { padding: 8px 16px; font-size: 12.5px; }
          .grow-tab-desc { display: none; }
        }
        @media (max-width: 768px) {
          .grow-page {
            padding: 20px;
          }
          .grow-hero {
            padding: 32px 24px;
          }
          .grow-hero-content {
            grid-template-columns: 1fr;
            gap: 28px;
            text-align: center;
          }
          .grow-hero-text {
            text-align: center;
            display: flex;
            flex-direction: column;
            align-items: center;
          }
          .grow-hero-header-row {
            justify-content: center;
          }
          .grow-tab-btn {
            padding: 12px 14px;
          }
          .tab-panel {
            padding: 24px;
          }
        }
        @media (max-width: 1024px) {
          .grow-page { padding: 20px; }
          .clean-panel-layout { gap: 24px; }
          .tab-panel { padding: 24px; }
          .roadmap-grid-layout { grid-template-columns: 1fr; gap: 24px; }
        }
        @media (max-width: 600px) {
          .grow-page { padding: 14px; }
          .grow-hero { padding: 20px 16px; }
          .grow-hero-title { font-size: 22px; }
          .grow-hero-subtitle { font-size: 12.5px; }
          .tab-panel { padding: 16px; }
          .timer-countdown-row { overflow-x: auto; gap: 8px; }
          .timer-digit-block { min-width: 52px; padding: 8px 10px; }
          .timer-digit-block .val { font-size: 20px; }
          .grow-tab-btn { padding: 10px 12px; font-size: 12.5px; }
          .grow-tabs { gap: 8px; padding: 4px; }
          .clean-panel-layout { gap: 16px; }
        }
        @media (max-width: 600px) {
          .grow-tabs {
            grid-template-columns: 1fr;
          }
        }

        /* Audit Pins and Mockups styling */
        .pulse-pin {
          width: 24px;
          height: 24px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 11px;
          font-weight: 800;
          color: #ffffff;
          border: 2.5px solid #ffffff;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .pulse-pin:hover {
          transform: scale(1.25);
        }
        .pulse-pin.pin-active {
          transform: scale(1.3);
          border-color: #000000;
          box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.8), 0 6px 16px rgba(0, 0, 0, 0.3);
        }
        .pulse-pin.red-pin {
          background: #000000;
          animation: pulseRedPin 2.2s infinite;
        }
        .pulse-pin.orange-pin {
          background: #222222;
          animation: pulseOrangePin 2.2s infinite;
        }
        .spinner-mini {
          animation: spin 1s linear infinite;
        }

        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-fade-in {
          animation: fadeIn 0.25s ease-out forwards;
        }
        @keyframes zoomIn {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        .animate-zoom-in {
          animation: zoomIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        @keyframes pulseRedPin {
          0% { box-shadow: 0 0 0 0 rgba(0, 0, 0, 0.6); }
          70% { box-shadow: 0 0 0 10px rgba(0, 0, 0, 0); }
          100% { box-shadow: 0 0 0 0 rgba(0, 0, 0, 0); }
        }
        @keyframes pulseOrangePin {
          0% { box-shadow: 0 0 0 0 rgba(34, 34, 34, 0.6); }
          70% { box-shadow: 0 0 0 10px rgba(34, 34, 34, 0); }
          100% { box-shadow: 0 0 0 0 rgba(34, 34, 34, 0); }
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}} />
    </div>
    </Page>
  );
}

