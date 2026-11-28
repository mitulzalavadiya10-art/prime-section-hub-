# 💰 Section Pricing Master Architecture & Developer Guide — Prime Section Hub

> **IMPORTANT FOR DEVELOPERS & FUTURE AI AGENTS**:  
> Read this complete document before making any changes to section pricing, billing, or section installation logic. This document explains the exact pricing architecture, the grandfathering rule for existing merchants, admin bypass rules, and the step-by-step procedure to price sections.

---

## 📑 Table of Contents
1. [Overview & Business Model](#1-overview--business-model)
2. [State Before Changes (Free Era)](#2-state-before-changes-free-era)
3. [Core Business & Architecture Decisions](#3-core-business--architecture-decisions)
4. [The Grandfathering Protection Rule (Existing 35+ Stores)](#4-the-grandfathering-protection-rule-existing-35-stores)
5. [Admin & Developer Store Unlimited Free Pass](#5-admin--developer-store-unlimited-free-pass)
6. [Shopify Official Billing Integration](#6-shopify-official-billing-integration)
7. [Liquid Theme Gating (available_if Metafields)](#7-liquid-theme-gating-available_if-metafields)
8. [Exact Code Changes & Modified Files](#8-exact-code-changes--modified-files)
9. [Step-by-Step Merchant Experience Workflows](#9-step-by-step-merchant-experience-workflows)
10. [How to Add Pricing to More Sections (Developer Checklist)](#10-how-to-add-pricing-to-more-sections-developer-checklist)
11. [Current Section Pricing Registry](#11-current-section-pricing-registry)

---

## 1. Overview & Business Model

**Prime Section Hub** operates on a **Pay-Per-Section (One-Time Purchase)** model, modeled after top Shopify section apps like *Section Store*.

### Key Characteristics:
- **No Recurring Subscription Required**: Merchants pay a one-time fee per paid section (e.g. $9, $15, $19).
- **Lifetime Ownership**: Once a merchant purchases a section, it belongs to their store permanently.
- **Mix of Free and Paid Sections**: Essential sections remain free ($0), while high-converting, complex, or interactive sections have individual one-time prices.
- **Shopify Native Billing**: All payments use Shopify's official Billing API (`appPurchaseOneTimeCreate`), appearing on the merchant's standard Shopify invoice.

---

## 2. State Before Changes (Free Era)

Before this implementation:
- All 136 sections in `app/data/sections.ts` had:
  ```ts
  price: 0,
  tier: "free"
  ```
- Section cards on the Explore page (`app/routes/app.sections.tsx`) had a hardcoded footer:
  ```tsx
  <div className="sc-footer-price">Free</div>
  ```
- Any merchant could install any section for free with 1-click.
- The app had ~35+ active merchant stores that installed sections during this free period.

---

## 3. Core Business & Architecture Decisions

1. **Individual 1-by-1 Pricing**: Every section has its own `price: number` in `app/data/sections.ts`. We do NOT force a blanket price or forced plan upgrade on merchants.
2. **Clean Card UI**: Outside on the catalog grid, the card footer displays **ONLY the price**:
   - `Free` (Green text) if `price === 0`
   - `$15` (Clean dark text) if `price > 0`
   - *Status indicators like "Installed" or "Open in Theme Editor" are strictly kept inside the modal to keep the catalog clean and scannable.*
3. **Official Shopify Checkout**: When a merchant buys a section, they are redirected to Shopify's default approval screen:
   `https://admin.shopify.com/store/{shop}/charges/confirm_one_time?id=...`
   Zero third-party payment gateways; 100% Built for Shopify compliant.

---

## 4. The Grandfathering Protection Rule (Existing 35+ Stores)

### The Challenge:
If we suddenly add prices to sections that existing active merchants already installed when everything was free, those merchants must **NOT** be asked for payment, and their live stores and Theme Customizers must **NOT** break.

### The Solution:
We implemented **Active Installation Grandfathering**:
```ts
// Check access in subscription.server.ts & app.sections.tsx:
const hasAccess = isFree || isInstalled || isPurchased || plan === "all_access";
const isLocked = !hasAccess;
```

### How Grandfathering Works in Practice:
1. **While Section is Installed**:
   - `isInstalled === true` (verified from Prisma `InstalledSection` table).
   - `hasAccess` is `true`.
   - The AppInstallation metafield `purchases.<section_key>` stays `true`.
   - The merchant's live store and Theme Customizer work without any disruption.
   - When the merchant opens the section modal in our app, they see **"✓ Installed"** and **"↗ Open in Theme Editor"**. They are never prompted to pay.
2. **If the Merchant Uninstalls the Section**:
   - The section is deleted from their theme and from `db.installedSection`.
   - `isInstalled` becomes `false`.
   - Because they never paid money for it, `isPurchased` is `false`.
   - If they try to install it again in the future, it is now **LOCKED**.
   - They must now pay the section's price via Shopify Billing to re-install it.
3. **New Merchants**:
   - `isInstalled` is `false`, so they must pay the one-time price upfront.

---

## 5. Admin & Developer Store Unlimited Free Pass

The app owner/developer needs to build, test, and preview all sections without paying for charges.

### Configuration (`app/subscription.server.ts`):
```ts
export const DEVELOPER_SHOPS = [
  "section-app-store-dgwfwebw.myshopify.com", // Primary Developer Store
  // Add additional developer/partner shop domains here
];
```

### How Admin Bypass Operates:
1. If `DEVELOPER_SHOPS.includes(shop)` or `ADMIN_SHOPS` env matches:
   - `getShopPlan(shop)` automatically returns `"all_access"`.
2. In `app/routes/app.sections.tsx` loader:
   ```ts
   purchasedIds: [
     ...(plan === "all_access" ? SECTIONS.filter((s) => s.price > 0).map((s) => s.id) : []),
     ...purchased.map((p) => p.sectionId)
   ]
   ```
   All paid sections are treated as owned for Admin.
3. In `PreviewModal`:
   - `isPurchased` is `true`, so `isLocked` is `false`.
   - Admin always sees **"Add Section to Theme"** (Free instant install).
   - Zero checkout redirects; admin installs directly.
4. In backend action `add`:
   ```ts
   if (plan !== "all_access" && !hasActivePurchase && !isAlreadyInstalled) {
     return { error: "This section requires a one-time purchase." };
   }
   ```
   Admin has `plan === "all_access"`, so the backend never blocks admin installs.
5. On the Card Grid Footer:
   - Admin still sees `$15` or `Free` on the cards so admin can see exactly what regular merchants see.

---

## 6. Shopify Official Billing Integration

### Backend Mutation (`app/routes/app.billing.tsx`):
When `actionType === "purchase_section"` is submitted:
```ts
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
    returnUrl: `${appUrl}/app/billing?one_time=1&section_id=${sectionId}`,
    test: process.env.NODE_ENV !== "production",
  },
});
```

### Return Callback Handler (`app/routes/app.billing.tsx` loader):
When Shopify redirects back with `?one_time=1&section_id=...&charge_id=...`:
1. Queries Shopify GraphQL `node(id: $id)` to verify `status === "ACTIVE"`.
2. Upserts `SectionPurchase` record in database:
   ```ts
   await db.sectionPurchase.upsert({
     where: { shop_sectionId: { shop, sectionId } },
     create: { shop, sectionId, chargeId, status: "active" },
     update: { chargeId, status: "active" },
   });
   ```
3. Sets AppInstallation metafield `purchases.<section_id>` to `true`.
4. Redirects to `/app/sections?purchased=1&purchased_id=${sectionId}`.
5. `app.sections.tsx` automatically calls `submit(sectionId, "add")` to inject the code into the merchant's theme and shows a celebratory success toast!

---

## 7. Liquid Theme Gating (`available_if` Metafields)

In each Liquid theme section schema:
```json
{% schema %}
{
  "name": "Telescope Brand Zoom",
  "available_if": "{{ app.metafields.purchases.telescope_brand_zoom }}",
  "settings": [...]
}
{% endschema %}
```
- If the merchant has access (`hasAccess === true`), the metafield value is `"true"`, and the section appears in the Shopify Theme Editor.
- If the merchant does not own the section, the metafield is `"false"`, and Shopify automatically hides the section block from the theme customizer.

---

## 8. Exact Code Changes & Modified Files

### 1. `app/data/sections.ts`
- Added individual prices:
  - `telescope-brand-zoom`: `price: 15, tier: "growth"`
  - `editorial-story-stepper`: `price: 15, tier: "growth"`
  - All other sections: `price: 0, tier: "free"`

### 2. `app/subscription.server.ts`
- Updated `syncSectionMetafieldsForPlan` to include `isInstalled` in `hasAccess`:
  ```ts
  const hasAccess = isFree || isInstalled || activePlan === "all_access" || purchaseIds.has(s.id);
  ```

### 3. `app/routes/app.sections.tsx`
- **Card Footer (`.sc-footer-price`)**: Shows strictly `Free` (green) or `$X` (dark).
- **Grandfathering check in `add` action**:
  ```ts
  const isAlreadyInstalled = await db.installedSection.findFirst({
    where: { shop, sectionId, isActive: true }
  });
  if (plan !== "all_access" && !hasActivePurchase && !isAlreadyInstalled) {
    return { error: `This section requires a one-time purchase.` };
  }
  ```
- **PreviewModal & SectionCard lock condition**:
  ```ts
  const isFree = section.price === 0;
  const isLocked = !isFree && !isPurchased && !isInstalled;
  ```
- **Button in PreviewModal**:
  - If locked: `<button>Purchase now & Add ($15 One-time)</button>`
  - If grandfathered/owned: `<button>Add Section to Theme</button>`
  - If installed: `<button>↗ Open in Theme Editor</button>` and `<button>Remove from theme</button>`
- **Return URL parameter**: Supports `purchased_id` from billing redirect.

---

## 9. Step-by-Step Merchant Experience Workflows

```mermaid
sequenceDiagram
    autonumber
    actor Merchant
    participant App as Prime Section Hub
    participant Shopify as Shopify Billing API
    participant DB as PostgreSQL (Prisma)
    participant Theme as Shopify Theme Assets

    Note over Merchant,Theme: Case A: Normal Merchant buying a $15 Section
    Merchant->>App: Opens section modal ($15 section)
    App-->>Merchant: Displays "Purchase now & Add ($15 One-time)"
    Merchant->>App: Clicks "Purchase now & Add"
    App->>Shopify: appPurchaseOneTimeCreate ($15.00)
    Shopify-->>App: returns confirmationUrl
    App-->>Merchant: Redirects to Shopify Billing approval page
    Merchant->>Shopify: Approves $15 charge
    Shopify->>App: Redirects to /app/billing?one_time=1&section_id=...
    App->>DB: Upserts SectionPurchase (status: "active")
    App->>Shopify: Sets AppInstallation metafield purchases.<id> = true
    App->>Theme: Injects section Liquid into active theme
    App-->>Merchant: Success celebration toast + Section installed!

    Note over Merchant,Theme: Case B: Existing Grandfathered Merchant
    Merchant->>App: Opens modal for section installed during Free era
    App->>DB: Checks InstalledSection -> found! (isInstalled = true)
    App-->>Merchant: Displays "✓ Installed" & "↗ Open in Theme Editor" (NO payment prompt)

    Note over Merchant,Theme: Case C: Admin Store
    Merchant->>App: Opens any paid section modal
    App->>App: Recognizes shop in DEVELOPER_SHOPS (all_access)
    App-->>Merchant: Displays "Add Section to Theme" ($0 Free 1-click install)
```

---

## 10. How to Add Pricing to More Sections (Developer Checklist)

Whenever the merchant or team asks to set prices on more sections:

1. **Open `app/data/sections.ts`**:
   - Locate the section by `id`.
   - Update `price: <amount>` (e.g. `price: 9` or `price: 15`).
   - If paid, update `tier: "growth"` and replace `"free"` in `tags` with `"premium"`.
2. **Compile Sections**:
   ```bash
   npm run compile-sections
   ```
3. **Verify TypeScript Compilation**:
   ```bash
   npx tsc --noEmit
   ```
   *(Must exit with code 0).*
4. **Git Rules**:
   - Never run `git commit` or `git push` without asking the user for explicit permission first!

---

## 11. Current Section Pricing Registry

| # | Section ID | Section Name | Category | Current Price | Status |
|:---:|:---|:---|:---:|:---:|:---:|
| **1** | `telescope-brand-zoom` | **Telescope Brand Zoom** | `hero` | **$12.00** | Paid (1-time) |
| **2** | `editorial-story-stepper` | **Editorial Story Stepper** | `hero` | **$15.00** | Paid (1-time) |
| **3** | `sticky-collection-reveal` | **Sticky Collection Reveal** | `gallery` | **$0.00** | Free |
| **4** | `modern-brand-footer` | **Modern Brand Footer** | `newsletter` | **$9.00** | Paid (1-time) |
| **5** | `sticky-review-grid` | **Sticky Review Grid** | `testimonials` | **$5.00** | Paid (1-time) |
| **6** | `stacked-card-deck` | **Stacked Card Deck** | `slider` | **$5.00** | Paid (1-time) |
| **7** | `product-comparison-table` | **Product Comparison Table** | `comparison` | **$0.00** | Free |
| **8** | `duo-media-product-spotlight` | **Duo Media Spotlight** | `features` | **$2.00** | Paid (1-time) |
| **9** | `helix-showcase-carousel` | **Helix Showcase Carousel** | `slider` | **$2.00** | Paid (1-time) |
| **10** | `helix-stacking-cards` | **Helix Stacking Cards** | `features` | **$9.00** | Paid (1-time) |
| **11** | `egoiste-3d-lookbook` | **Egoiste 3D Lookbook** | `hero` | **$5.00** | Paid (1-time) |
| **12** | `egoiste-duo-floating-spotlight` | **Égoïste Duo Floating** | `hero` | **$0.00** | Free |
| **13** | `whatsapp-chat-button` | **WhatsApp Chat** | `trust` | **$9.00** | Paid (1-time) |
| **14** | `floating-sticky-animated-header` | **Floating Sticky Animated Header** | `hero` | **$9.00** | Paid (1-time) |
| **15** | `expandable-marquee-hero-banner` | **Expandable Marquee Hero** | `reels` | **$12.00** | Paid (1-time) |
| **16** | `sticky-duo-hero-product-grid` | **Sticky Layered Hero & Product Grid** | `features` | **$5.00** | Paid (1-time) |
| **17** | `luxury-curved-arc-scroll-carousel` | **Curved Scroll Carousel** | `gallery` | **$5.00** | Paid (1-time) |
| **18** | `product-trust-payment-badges` | **Product Trust Badges** | `trust` | **$2.00** | Paid (1-time) |
| **19** | `stretch-event-countdown` | **Stretch Event Countdown** | `countdown` | **$5.00** | Paid (1-time) |
| **20** | `sticky-scroll-images` | **Sticky Scroll Images** | `hero` | **$5.00** | Paid (1-time) |
| **21** | `sticky-collection-slider` | **Sticky Collection Slider** | `slider` | **$0.00** | Free |
| **22** | `minimal-product-grid` | **Minimal Product Grid** | `gallery` | **$5.00** | Paid (1-time) |
| **23** | `luxury-expandable-banner-grid` | **Luxury Expandable Banner Grid** | `hero` | **$0.00** | Free |
| **24** | `instagram-connect-mosaic` | **Instagram Mosaic Grid** | `gallery` | **$0.00** | Free |
| **25** | `stacked-deck-testimonial-slider` | **Stacked Card Testimonials** | `testimonials` | **$0.00** | Free |
| **26** | `luxury-expandable-activity-grid` | **Expandable Activity Grid** | `hero` | **$2.00** | Paid (1-time) |
| **27** | `luxury-numbered-faq-accordion` | **Numbered FAQ Accordion** | `hero` | **$0.00** | Free |
| **28** | `luxury-bento-hotspot-lookbook` | **Bento Hotspot Lookbook** | `gallery` | **$0.00** | Free |
| **29** | `luxury-split-countdown-banner` | **Luxury Split Countdown** | `hero` | **$0.00** | Free |
| **30** | `shop-by-concern-tabs` | **Shop By Concern Tabs** | `hero` | **$2.00** | Paid (1-time) |
| **31** | `shoppable-video-reels-feed` | **Shoppable Video Reels Feed** | `reels` | **$5.00** | Paid (1-time) |
| **32** | `shoppable-lookbook-hotspots` | **Shoppable Lookbook Hotspots** | `features` | **$0.00** | Free |
| **33** | `beauty-essentials-accordion` | **Beauty Essentials Accordion** | `features` | **$5.00** | Paid (1-time) |
| **34** | `botanical-routine-showcase` | **Botanical Routine Showcase** | `features` | **$2.00** | Paid (1-time) |
| **35** | `luxury-vertical-title-category-grid` | **Luxury Category Grid** | `features` | **$0.00** | Free |
| **36** | `spa-beauty-service-showcase` | **Spa Beauty Service** | `features` | **$0.00** | Free |
| **37** | `arch-category-hover-showcase` | **Arch Category Showcase** | `features` | **$0.00** | Free |
| **38** | `luxury-deals-countdown` | **Luxury Deals Countdown** | `countdown` | **$0.00** | Free |
| **39** | `editorial-beauty-trio` | **Editorial Beauty Trio** | `hero` | **$0.00** | Free |
| **40** | `nature-care-about-us` | **Nature Care About Us** | `features` | **$0.00** | Free |
| **41** | `interactive-scratch-modal-popup` | **Scratch Card Modal Popup** | `hero` | **$5.00** | Paid (1-time) |
| **42** | `editorial-craft-spotlight` | **Editorial Craft Spotlight** | `hero` | **$0.00** | Free |
| **43** | `timeless-collections-grid` | **Timeless Collections Grid** | `features` | **$0.00** | Free |
| **44** | `theory-hero-banner` | **Theory Hero Banner** | `hero` | **$0.00** | Free |
| **45** | `brand-story-grid` | **Brand Story Grid** | `features` | **$2.00** | Paid (1-time) |
| **46** | `curated-category-mosaic` | **Curated Category Mosaic** | `gallery` | **$0.00** | Free |
| **47** | `editorial-review-card-showcase` | **Editorial Review Cards** | `testimonials` | **$2.00** | Paid (1-time) |
| **48** | `sticky-story-showcase` | **Sticky Story Showcase** | `hero` | **$0.00** | Free |
| **49** | `editorial-latest-stories-grid` | **Editorial Latest Stories** | `features` | **$2.00** | Paid (1-time) |
| **50** | `shop-by-category` | **Shop By Category** | `gallery` | **$0.00** | Free |
| **51** | `diff-shape-bubbles-slider` | **DIFF Shape Bubbles Slider** | `slider` | **$0.00** | Free |
| **52** | `stiletto-dynamic-hero` | **Stiletto Dynamic Hero** | `hero` | **$5.00** | Paid (1-time) |
| **53** | `editorial-category-hover-showcase` | **Category Hover Showcase** | `features` | **$5.00** | Paid (1-time) |
| **54** | `product-video-showcase` | **Product Video Showcase** | `reels` | **$2.00** | Paid (1-time) |
| **55** | `editorial-enduring-value-grid` | **Editorial Value Grid** | `features` | **$0.00** | Free |
| **56** | `fj-split-duo-banner` | **Fernando Jorge Split** | `hero` | **$9.00** | Paid (1-time) |
| **57** | `luxury-story-parallax` | **Luxury Story Parallax** | `gallery` | **$5.00** | Paid (1-time) |
| **58** | `luxury-dynamic-header` | **Luxury Dynamic Header** | `hero` | **$2.00** | Paid (1-time) |
| **59** | `discover-shapes-slider` | **Discover Shapes Slider** | `slider` | **$0.00** | Free |
| **60** | `luxury-instagram-gallery` | **Instagram Gallery** | `gallery` | **$0.00** | Free |
| **61** | `luxury-mosaic-categories` | **Glow & Care Mosaic** | `gallery` | **$5.00** | Paid (1-time) |
| **62** | `luxury-tabbed-product-showcase` | **Top Selling Showcase** | `features` | **$0.00** | Free |
| **63** | `celebshine-about-iconic` | **Celebshine Iconic Story** | `hero` | **$0.00** | Free |
| **64** | `fj-trending-spotlight` | **Curated Trending Duo** | `gallery` | **$0.00** | Free |
| **65** | `inline-image-text` | **Inline Image Text** | `hero` | **$2.00** | Paid (1-time) |
| **66** | `purevea-glass-split` | **Purevea Glass Split** | `hero` | **$0.00** | Free |
| **67** | `maison-editorial-mosaic` | **Maison Editorial Mosaic** | `gallery` | **$2.00** | Paid (1-time) |
| **68** | `trend-report-slider` | **Trend Report Slider** | `slider` | **$0.00** | Free |
| **69** | `buccellati-category-carousel` | **Buccellati Categories** | `slider` | **$5.00** | Paid (1-time) |
| **70** | `shop-by-shape` | **Shimmer Edge Slider** | `slider` | **$2.00** | Paid (1-time) |
| **71** | `debeers-collections-grid` | **DeBeers Jewellery Grid** | `gallery` | **$5.00** | Paid (1-time) |
| **72** | `luxury-feelings-editorial-footer` | **Feelings Editorial Footer** | `features` | **$2.00** | Paid (1-time) |
| **73** | `luxury-omniva-mega-header` | **Omniva Mega Header** | `hero` | **$0.00** | Free |
| **74** | `luxury-prestige-announcement-bar` | **Prestige Announcement Bar** | `hero` | **$0.00** | Free |
| **75** | `luxury-omniva-footer` | **Omniva Luxury Footer** | `newsletter` | **$0.00** | Free |
| **76** | `luxury-trust-features-bar` | **Trust Features Bar** | `trust` | **$0.00** | Free |
| **77** | `luxury-editorial-blog-slider` | **Editorial Blog Slider** | `newsletter` | **$0.00** | Free |
| **78** | `luxury-split-testimonial-cards` | **Split Testimonial Cards** | `testimonials` | **$0.00** | Free |
| **79** | `luxury-nouk-header` | **Luxury Mega Menu Header** | `features` | **$0.00** | Free |
| **80** | `luxury-editorial-footer` | **Luxury Editorial Footer** | `features` | **$0.00** | Free |
| **81** | `minimal-trust-features` | **Minimal Trust Features** | `trust` | **$0.00** | Free |
| **82** | `editorial-news-grid` | **Editorial News Grid** | `newsletter` | **$0.00** | Free |
| **83** | `trending-jewellery-hero` | **Trending Jewellery Hero** | `hero` | **$0.00** | Free |
| **84** | `editorial-split-banner` | **Editorial Split Banner** | `hero` | **$0.00** | Free |
| **85** | `tiered-gift-promo-banner` | **Gift Promo Banner** | `features` | **$0.00** | Free |
| **86** | `shop-stud-showcase` | **Shop Stud Showcase** | `gallery` | **$0.00** | Free |
| **87** | `scrolling-text-marquee` | **Scrolling Text Marquee** | `features` | **$0.00** | Free |
| **88** | `editorial-minimal-hero` | **Editorial Minimal Hero** | `hero` | **$0.00** | Free |
| **89** | `editorial-newsletter` | **Editorial Newsletter** | `newsletter` | **$0.00** | Free |
| **90** | `interactive-story-tabs` | **Interactive Story Tabs** | `features` | **$0.00** | Free |
| **91** | `editorial-press-quotes` | **Editorial Press Quotes** | `testimonials` | **$0.00** | Free |
| **92** | `quiet-craft-editorial-split` | **Quiet Craft Split** | `features` | **$0.00** | Free |
| **93** | `editorial-lookbook-slider` | **Editorial Lookbook Slider** | `slider` | **$0.00** | Free |
| **94** | `stiletto-chic-hero` | **Stiletto Chic Hero** | `hero` | **$2.00** | Paid (1-time) |
| **95** | `photo-review-carousel` | **Photo Review Carousel** | `testimonials` | **$0.00** | Free |
| **96** | `animated-countdown-timer` | **Animated Countdown Timer** | `countdown` | **$2.00** | Paid (1-time) |
| **97** | `premium-split-testimonials` | **Split Testimonials** | `testimonials` | **$0.00** | Free |
| **98** | `hover-image-showcase` | **Hover Image Showcase** | `gallery` | **$5.00** | Paid (1-time) |
| **99** | `staggered-reviews` | **Staggered Reviews Slider** | `testimonials` | **$2.00** | Paid (1-time) |
| **100** | `promo-split-banner` | **Promo Split Banner** | `slider` | **$0.00** | Free |
| **101** | `dynamic-hero-slider` | **Dynamic Hero Slider** | `hero` | **$9.00** | Paid (1-time) |
| **102** | `collections-showcase` | **Collections Showcase** | `slider` | **$5.00** | Paid (1-time) |
| **103** | `collection-arch-slider` | **Collection Arch Slider** | `gallery` | **$0.00** | Free |
| **104** | `fully-customizable-reels-section` | **Custom Reels & Stories** | `reels` | **$2.00** | Paid (1-time) |
| **105** | `shoppable-reels` | **Shoppable Reels** | `reels` | **$2.00** | Paid (1-time) |
| **106** | `floating-mini-reel` | **Floating Mini Reel** | `reels` | **$2.00** | Paid (1-time) |
| **107** | `loved-by-customers` | **Loved By Customers** | `testimonials` | **$1.00** | Paid (1-time) |
| **108** | `before-after-slider` | **Before & After Slider** | `slider` | **$2.00** | Paid (1-time) |
| **109** | `logo-marquee-ticker` | **Logo Marquee Ticker** | `trust` | **$2.00** | Paid (1-time) |
| **110** | `jewelry-reveal-text` | **Premium Text Reveal** | `features` | **$2.00** | Paid (1-time) |
| **111** | `custom-about-excellence` | **About Excellence** | `features` | **$0.00** | Free |
| **112** | `custom-elephant-newsletter` | **Elephant Newsletter** | `newsletter` | **$0.00** | Free |
| **113** | `custom-features-bar` | **Custom Trust Features** | `trust` | **$0.00** | Free |
| **114** | `bulletproof-footer` | **Bulletproof Footer** | `newsletter` | **$2.00** | Paid (1-time) |
| **115** | `grown-brilliance-footer` | **Grown Brilliance Footer** | `newsletter` | **$2.00** | Paid (1-time) |
| **116** | `build-your-ring-banner` | **Build Your Ring** | `hero` | **$0.00** | Free |
| **117** | `alo-split-promo` | **Alo Split Promo** | `hero` | **$2.00** | Paid (1-time) |
| **118** | `editorial-image-ticker` | **Editorial Image Ticker** | `hero` | **$0.00** | Free |
| **119** | `release-tabbed-collection-slider` | **Tabbed Collection Slider** | `slider` | **$2.00** | Paid (1-time) |
| **120** | `scroll-before-after-transform` | **Before/After Transform** | `features` | **$0.00** | Free |
| **121** | `botanical-brand-showcase` | **Botanical Brand Showcase** | `trust` | **$0.00** | Free |
| **122** | `brand-mission-statement` | **Brand Goal Statement** | `features` | **$0.00** | Free |
| **123** | `interactive-lookbook-hotspots` | **Shop The Look Hotspots** | `gallery` | **$0.00** | Free |
| **124** | `luxury-countdown-hero` | **Luxury Countdown Hero** | `countdown` | **$0.00** | Free |
| **125** | `artisan-craft-story-banner` | **Artisan Story Banner** | `hero` | **$0.00** | Free |
| **126** | `editorial-magazine-grid` | **Editorial Magazine Grid** | `hero` | **$0.00** | Free |
| **127** | `luxury-animated-announcement-bar` | **Luxury Announcement Bar** | `hero` | **$0.00** | Free |
| **128** | `luxury-avatar-quote-slider` | **Avatar Quote Slider** | `testimonials` | **$0.00** | Free |
| **129** | `prestige-luxury-footer` | **Prestige Dark Footer** | `newsletter` | **$0.00** | Free |
| **130** | `scrolling-announcement-bar` | **Scrolling Announcement** | `hero` | **$0.00** | Free |
| **131** | `luxury-stroke-marquee` | **Editorial Stroke Marquee** | `features` | **$0.00** | Free |
| **132** | `luxury-mix-match-bundle` | **Mix & Match Lookbook** | `features` | **$0.00** | Free |
| **133** | `explore-icons-product-grid` | **Explore Icons Grid** | `hero` | **$0.00** | Free |
| **134** | `luxury-editorial-product-spotlight` | **Luxury Product Spotlight** | `hero` | **$0.00** | Free |


---
*Document Created: September 2026*  
*Maintained by: Prime Section Hub Engineering Team*



