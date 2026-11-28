import { CDN_BASE_URL } from "../constants/cdn";

// All preview assets served from local public/section-previews (via CDN_BASE_URL)
const P = CDN_BASE_URL;

// Template preview images
const templateThreePreviewImg = `${P}/templates/template-3.png`;
const maisonTemplatePreviewImg = `${P}/templates/template-1-image.jpg`;
const templateTwoPreviewImg = `${P}/templates/template-2-image.png`;
const templateFourPreviewImg = `${P}/templates/template-4.png`;
const templateFivePreviewImg = `${P}/templates/template-5-image.png`;

// Section preview images — served from local section-previews subfolders
const dynamicHeroSliderImg = `${P}/dynamic-hero-slider/dynamic-hero-slider.png`;
const exploreIconsProductGridImg = `${P}/explore-icons-product-grid/explore-icons-product-grid.png`;
const luxuryEditorialSpotlightImg = `${P}/luxury-editorial-product-spotlight/luxury-editorial-spotlight.png`;
const editorialCategoryHoverShowcaseImg = `${P}/editorial-category-hover-showcase/editorial-category-hover-showcase.png`;
const editorialCraftSpotlightImg = `${P}/editorial-craft-spotlight/editorial-craft-spotlight.png`;
const editorialReviewCardShowcaseImg = `${P}/editorial-review-card-showcase/editorial-review-card-showcase.png`;
const editorialEnduringValueGridImg = `${P}/editorial-enduring-value-grid/editorial-enduring-value-grid.png`;
const editorialLatestStoriesGridImg = `${P}/editorial-latest-stories-grid/editorial-latest-stories-grid.png`;
const feelingsEditorialFooterImg = `${P}/luxury-feelings-editorial-footer/feelings-editorial-footer.png`;

const luxuryAnnouncementBarImg = `${P}/luxury-animated-announcement-bar/luxury-announcement-bar.png`;
const luxuryDynamicHeaderImg = `${P}/luxury-dynamic-header/luxury-dynamic-header.png`;
const luxuryCountdownHeroImg = `${P}/luxury-countdown-hero/luxury-countdown-hero.png`;
const luxuryTrustFeaturesBarImg = `${P}/luxury-trust-features-bar/luxury-trust-features-bar.png`;
const shopTheLookHotspotsImg = `${P}/interactive-lookbook-hotspots/shop-the-look-hotspots.png`;
const artisanCraftStoryBannerImg = `${P}/artisan-craft-story-banner/artisan-craft-story-banner.png`;
const editorialMagazineGridImg = `${P}/editorial-magazine-grid/editorial-magazine-grid.png`;
const luxuryAvatarQuoteSliderImg = `${P}/luxury-avatar-quote-slider/luxury-avatar-quote-slider.png`;
const luxuryInstagramGalleryImg = `${P}/luxury-instagram-gallery/luxury-instagram-gallery.png`;
const prestigeLuxuryFooterImg = `${P}/prestige-luxury-footer/prestige-luxury-footer.png`;

const quietCraftSplitImg = `${P}/quiet-craft-editorial-split/quiet-craft-split.png`;
const timelessCollectionsGridImg = `${P}/timeless-collections-grid/timeless-collections-grid.png`;
const editorialLookbookSliderImg = `${P}/editorial-lookbook-slider/editorial-lookbook-slider.png`;
const editorialPressQuotesImg = `${P}/editorial-press-quotes/editorial-press-quotes.png`;
const interactiveStoryTabsImg = `${P}/interactive-story-tabs/interactive-story-tabs.png`;
const brandStoryGridImg = `${P}/brand-story-grid/brand-story-grid.png`;
const editorialNewsletterImg = `${P}/editorial-newsletter/editorial-newsletter.png`;

const luxuryMegaMenuHeaderImg = `${P}/luxury-nouk-header/luxury-mega-menu-header.png`;
const editorialMinimalHeroImg = `${P}/editorial-minimal-hero/editorial-minimal-hero.png`;
const scrollingTextMarqueeImg = `${P}/scrolling-text-marquee/scrolling-text-marquee.png`;
const shopByShapeGif = `${P}/shop-by-shape/shop-by-shape.gif`;
const shopStudShowcaseImg = `${P}/shop-stud-showcase/shop-stud-showcase.png`;
const giftPromoBannerImg = `${P}/tiered-gift-promo-banner/gift-promo-banner.png`;
const debeersJewelleryGridImg = `${P}/debeers-collections-grid/debeers-jewellery-grid.png`;
const editorialSplitBannerImg = `${P}/editorial-split-banner/editorial-split-banner.png`;
const trendingJewelleryHeroImg = `${P}/trending-jewellery-hero/trending-jewellery-hero.png`;
const editorialNewsGridImg = `${P}/editorial-news-grid/editorial-news-grid.png`;
const minimalTrustFeaturesImg = `${P}/minimal-trust-features/minimal-trust-features.png`;
const luxuryEditorialFooterImg = `${P}/luxury-editorial-footer/luxury-editorial-footer.png`;

const prestigeAnnouncementBarImg = `${P}/luxury-prestige-announcement-bar/prestige-announcement-bar.png`;
const luxuryOmnivaMegaHeaderImg = `${P}/luxury-omniva-mega-header/luxury-omniva-mega-header.gif`;
const promoSplitBannerImg = `${P}/promo-split-banner/promo-split-banner.png`;
const luxuryMosaicCategoriesImg = `${P}/luxury-mosaic-categories/luxury-mosaic-categories.png`;
const luxuryStrokeMarqueeImg = `${P}/luxury-stroke-marquee/luxury-stroke-marquee.png`;
const luxuryTabbedProductShowcaseImg = `${P}/luxury-tabbed-product-showcase/top-selling-showcase-updated.png`;
const aloSplitPromoImg = `${P}/alo-split-promo/alo-hero-section.png`;
const logoMarqueeTickerImg = `${P}/logo-marquee-ticker/logo-marquee-ticker-preview.png`;
const luxuryMixMatchBundleImg = `${P}/luxury-mix-match-bundle/mix-&-match-lookbook-updated.png`;
const splitTestimonialCardsImg = `${P}/luxury-split-testimonial-cards/split-testimonial-cards.png`;
const editorialBlogSliderImg = `${P}/luxury-editorial-blog-slider/editorial-blog-slider.png`;
const trustFeaturesBarImg = `${P}/luxury-trust-features-bar/trust-features-bar.png`;
const omnivaLuxuryFooterImg = `${P}/luxury-omniva-footer/omniva-luxury-footer.png`;

export interface TemplateSectionItem {
  id: string;
  name: string;
  category: string;
  preview: string;
}

export interface TemplateVariant {
  id: string;
  name: string;
  badge: "Free" | "$12" | "Paid" | "Growth";
  ribbonBadge?: "NEW" | "HOT";
  headerFooterNotice?: string;
  requiredPlan?: "free" | "growth" | "all_access";
  price?: number;
  description: string;
  previewImage: string;
  sections: TemplateSectionItem[];
}

export interface NicheCategory {
  id: string;
  name: string;
  description: string;
  status: "active" | "coming_soon";
  variants?: TemplateVariant[];
}

export const TEMPLATE_CATEGORIES: NicheCategory[] = [
  {
    id: "jewelry",
    name: "Jewelry & Accessories",
    description: "Luxury, serif-focused layouts designed for high-AOV jewelry, watches, and heirloom collections.",
    status: "active",
    variants: [
      {
        id: "jewelry-template-vogue",
        name: "Editorial Vogue Flagship Suite",
        badge: "$12",
        ribbonBadge: "NEW",
        headerFooterNotice: "Dynamic Hero + 7 Feature Sections + Feelings Footer Included",
        price: 12,
        description: "An ultra-luxurious 9-section editorial homepage suite featuring dynamic hero slider, product grid, editorial spotlight, category hover showcase, craft spotlight, review card showcase, enduring value grid, latest stories, and feelings editorial footer ready in 1-click.",
        previewImage: templateFivePreviewImg,
        sections: [
          {
            id: "dynamic-hero-slider",
            name: "Dynamic Hero Slider",
            category: "hero",
            preview: dynamicHeroSliderImg,
          },
          {
            id: "explore-icons-product-grid",
            name: "Explore Icons Grid",
            category: "products",
            preview: exploreIconsProductGridImg,
          },
          {
            id: "luxury-editorial-product-spotlight",
            name: "Luxury Product Spotlight",
            category: "products",
            preview: luxuryEditorialSpotlightImg,
          },
          {
            id: "editorial-category-hover-showcase",
            name: "Category Hover Showcase",
            category: "features",
            preview: editorialCategoryHoverShowcaseImg,
          },
          {
            id: "editorial-craft-spotlight",
            name: "Editorial Craft Spotlight",
            category: "hero",
            preview: editorialCraftSpotlightImg,
          },
          {
            id: "editorial-review-card-showcase",
            name: "Editorial Review Cards",
            category: "testimonials",
            preview: editorialReviewCardShowcaseImg,
          },
          {
            id: "editorial-enduring-value-grid",
            name: "Editorial Value Grid",
            category: "story",
            preview: editorialEnduringValueGridImg,
          },
          {
            id: "editorial-latest-stories-grid",
            name: "Editorial Latest Stories",
            category: "blog",
            preview: editorialLatestStoriesGridImg,
          },
          {
            id: "luxury-feelings-editorial-footer",
            name: "Feelings Editorial Footer",
            category: "footer",
            preview: feelingsEditorialFooterImg,
          },
        ],
      },
      {
        id: "jewelry-template-omniva",
        name: "Omniva Luxury Flagship Suite",
        badge: "Free",
        ribbonBadge: "NEW",
        headerFooterNotice: "Announcement Bar + Mega Header + Mega Menu + Footer Included",
        requiredPlan: "free",
        price: 0,
        description: "An elite 14-section luxury homepage suite featuring top Prestige announcement bar, Omniva Mega Header with full-width dropdowns, Promo Split Banner, Curated Category Mosaic, Top Selling Showcase, Mix & Match Lookbook, and Omniva Luxury Footer ready in 1-click.",
        previewImage: templateFourPreviewImg,
        sections: [
          {
            id: "luxury-prestige-announcement-bar",
            name: "Prestige Announcement Bar",
            category: "announcement",
            preview: prestigeAnnouncementBarImg,
          },
          {
            id: "luxury-omniva-mega-header",
            name: "Omniva Mega Header",
            category: "header",
            preview: luxuryOmnivaMegaHeaderImg,
          },
          {
            id: "promo-split-banner",
            name: "Promo Split Banner",
            category: "hero",
            preview: promoSplitBannerImg,
          },
          {
            id: "luxury-mosaic-categories",
            name: "Glow & Care Mosaic",
            category: "collections",
            preview: luxuryMosaicCategoriesImg,
          },
          {
            id: "luxury-stroke-marquee",
            name: "Editorial Stroke Marquee",
            category: "features",
            preview: luxuryStrokeMarqueeImg,
          },
          {
            id: "luxury-tabbed-product-showcase",
            name: "Top Selling Showcase",
            category: "products",
            preview: luxuryTabbedProductShowcaseImg,
          },
          {
            id: "alo-split-promo",
            name: "Alo Split Promo",
            category: "hero",
            preview: aloSplitPromoImg,
          },
          {
            id: "logo-marquee-ticker",
            name: "Logo Marquee Ticker",
            category: "features",
            preview: logoMarqueeTickerImg,
          },
          {
            id: "luxury-mix-match-bundle",
            name: "Mix & Match Lookbook",
            category: "bundle",
            preview: luxuryMixMatchBundleImg,
          },
          {
            id: "luxury-split-testimonial-cards",
            name: "Split Testimonial Cards",
            category: "testimonials",
            preview: splitTestimonialCardsImg,
          },
          {
            id: "luxury-editorial-blog-slider",
            name: "Editorial Blog Slider",
            category: "newsletter",
            preview: editorialBlogSliderImg,
          },
          {
            id: "luxury-trust-features-bar",
            name: "Trust Features Bar",
            category: "trust",
            preview: trustFeaturesBarImg,
          },
          {
            id: "luxury-instagram-gallery",
            name: "Instagram Gallery",
            category: "gallery",
            preview: luxuryInstagramGalleryImg,
          },
          {
            id: "luxury-omniva-footer",
            name: "Omniva Luxury Footer",
            category: "footer",
            preview: omnivaLuxuryFooterImg,
          },
        ],
      },
      {
        id: "jewelry-template-2",
        name: "Maison Classic Minimal",
        badge: "$12",
        ribbonBadge: "HOT",
        headerFooterNotice: "Announcement Bar + Header + Footer Included",
        price: 12,
        description: "A clean 10-section luxury jewelry & accessories lookbook stack with interactive countdown, hotspots, and customer review slider.",
        previewImage: maisonTemplatePreviewImg,
        sections: [
          {
            id: "luxury-animated-announcement-bar",
            name: "Luxury Announcement Bar",
            category: "announcement",
            preview: luxuryAnnouncementBarImg,
          },
          {
            id: "luxury-dynamic-header",
            name: "Luxury Dynamic Header",
            category: "header",
            preview: luxuryDynamicHeaderImg,
          },
          {
            id: "luxury-countdown-hero",
            name: "Luxury Countdown Hero",
            category: "hero",
            preview: luxuryCountdownHeroImg,
          },
          {
            id: "luxury-trust-features-bar",
            name: "Trust Features Bar",
            category: "trust",
            preview: luxuryTrustFeaturesBarImg,
          },
          {
            id: "interactive-lookbook-hotspots",
            name: "Shop The Look Hotspots",
            category: "lookbook",
            preview: shopTheLookHotspotsImg,
          },
          {
            id: "artisan-craft-story-banner",
            name: "Artisan Story Banner",
            category: "story",
            preview: artisanCraftStoryBannerImg,
          },
          {
            id: "editorial-magazine-grid",
            name: "Editorial Magazine Grid",
            category: "editorial",
            preview: editorialMagazineGridImg,
          },
          {
            id: "luxury-avatar-quote-slider",
            name: "Avatar Quote Slider",
            category: "testimonials",
            preview: luxuryAvatarQuoteSliderImg,
          },
          {
            id: "luxury-instagram-gallery",
            name: "Instagram Gallery",
            category: "gallery",
            preview: luxuryInstagramGalleryImg,
          },
          {
            id: "prestige-luxury-footer",
            name: "Prestige Dark Footer",
            category: "footer",
            preview: prestigeLuxuryFooterImg,
          },
        ],
      },
      {
        id: "jewelry-template-1",
        name: "NOUK Haute Joaillerie Suite",
        badge: "$12",
        ribbonBadge: "NEW",
        headerFooterNotice: "Announcement Bar + Header + Mega Menu + Footer Included",
        price: 12,
        description: "An ultra-luxury, 15-section high-converting jewelry & editorial homepage stack featuring dynamic mega menu, interactive shimmer edge slider, and studio product showcases ready in one click.",
        previewImage: templateThreePreviewImg,
        sections: [
          {
            id: "luxury-nouk-header",
            name: "Luxury Mega Menu Header",
            category: "header",
            preview: luxuryMegaMenuHeaderImg,
          },
          {
            id: "editorial-minimal-hero",
            name: "Editorial Minimal Hero",
            category: "hero",
            preview: editorialMinimalHeroImg,
          },
          {
            id: "scrolling-text-marquee",
            name: "Scrolling Text Marquee",
            category: "features",
            preview: scrollingTextMarqueeImg,
          },
          {
            id: "shop-by-shape",
            name: "Shimmer Edge Slider",
            category: "slider",
            preview: shopByShapeGif,
          },
          {
            id: "shop-stud-showcase",
            name: "Shop Stud Showcase",
            category: "gallery",
            preview: shopStudShowcaseImg,
          },
          {
            id: "tiered-gift-promo-banner",
            name: "Gift Promo Banner",
            category: "features",
            preview: giftPromoBannerImg,
          },
          {
            id: "debeers-collections-grid",
            name: "DeBeers Jewellery Grid",
            category: "collections",
            preview: debeersJewelleryGridImg,
          },
          {
            id: "shop-stud-showcase",
            name: "Shop Stud Showcase",
            category: "gallery",
            preview: shopStudShowcaseImg,
          },
          {
            id: "editorial-split-banner",
            name: "Editorial Split Banner",
            category: "hero",
            preview: editorialSplitBannerImg,
          },
          {
            id: "editorial-split-banner",
            name: "Editorial Split Banner",
            category: "hero",
            preview: editorialSplitBannerImg,
          },
          {
            id: "trending-jewellery-hero",
            name: "Trending Jewellery Hero",
            category: "hero",
            preview: trendingJewelleryHeroImg,
          },
          {
            id: "editorial-news-grid",
            name: "Editorial News Grid",
            category: "newsletter",
            preview: editorialNewsGridImg,
          },
          {
            id: "minimal-trust-features",
            name: "Minimal Trust Features",
            category: "trust",
            preview: minimalTrustFeaturesImg,
          },
          {
            id: "scrolling-text-marquee",
            name: "Scrolling Text Marquee",
            category: "features",
            preview: scrollingTextMarqueeImg,
          },
          {
            id: "luxury-editorial-footer",
            name: "Luxury Editorial Footer",
            category: "footer",
            preview: luxuryEditorialFooterImg,
          },
        ],
      },
    ],
  },
  {
    id: "clothing",
    name: "Clothing & Fashion",
    description: "High-conversion homepages tailored for apparel, leather goods, and fashion labels.",
    status: "active",
    variants: [
      {
        id: "clothing-template-1",
        name: "Atelier Quiet Craft",
        badge: "$12",
        ribbonBadge: "NEW",
        headerFooterNotice: "No Header & No Footer Included (Theme-Safe Stack)",
        price: 12,
        description: "An ultra-luxury, editorial clothing and leather craft homepage stack with 8 curated sections ready in one click.",
        previewImage: templateTwoPreviewImg,
        sections: [
          {
            id: "quiet-craft-editorial-split",
            name: "Quiet Craft Split",
            category: "hero",
            preview: quietCraftSplitImg,
          },
          {
            id: "timeless-collections-grid",
            name: "Timeless Collections Grid",
            category: "collections",
            preview: timelessCollectionsGridImg,
          },
          {
            id: "editorial-lookbook-slider",
            name: "Editorial Lookbook Slider",
            category: "slider",
            preview: editorialLookbookSliderImg,
          },
          {
            id: "editorial-press-quotes",
            name: "Editorial Press Quotes",
            category: "testimonials",
            preview: editorialPressQuotesImg,
          },
          {
            id: "interactive-story-tabs",
            name: "Interactive Story Tabs",
            category: "story",
            preview: interactiveStoryTabsImg,
          },
          {
            id: "timeless-collections-grid",
            name: "Timeless Collections Grid",
            category: "collections",
            preview: timelessCollectionsGridImg,
          },
          {
            id: "brand-story-grid",
            name: "Brand Story Grid",
            category: "story",
            preview: brandStoryGridImg,
          },
          {
            id: "editorial-newsletter",
            name: "Editorial Newsletter",
            category: "newsletter",
            preview: editorialNewsletterImg,
          },
        ],
      },
    ],
  },
  {
    id: "skincare",
    name: "Skincare & Beauty",
    description: "Clean, organic layouts highlighting product benefits, ingredients, and reviews.",
    status: "coming_soon",
  },
  {
    id: "home-decor",
    name: "Home & Lifestyle",
    description: "Warm, editorial lookbook layouts for furniture, lighting, and interior decor.",
    status: "coming_soon",
  },
  {
    id: "luxury",
    name: "Luxury & Editorial",
    description: "Ultra-minimalist, high-end editorial designs for boutique luxury brands.",
    status: "coming_soon",
  },
];
