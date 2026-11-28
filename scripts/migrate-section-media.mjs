/**
 * migrate-section-media.mjs
 * Creates sections/<id>/preview/ folders and public/section-previews/<id>/ subfolders,
 * then copies all section preview media files into their correct locations.
 * SAFE: originals in public/section-previews/ root are NOT deleted.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const SECTIONS_DIR = path.join(ROOT, 'sections');
const PUBLIC_PREVIEWS_DIR = path.join(ROOT, 'public', 'section-previews');

const SECTION_MEDIA_MAP = {
  "helix-showcase-carousel": ["helix-showcase-carousel-main-video.mp4"],
  "helix-stacking-cards": ["helix-stacking-cards-main-video.mp4"],
  "egoiste-3d-lookbook": ["egoiste-3d-lookbook-main-video.mp4"],
  "egoiste-duo-floating-spotlight": ["egoiste-duo-floating-main-video.mp4"],
  "whatsapp-chat-button": ["whatsapp-chat-button.png"],
  "product-trust-payment-badges": ["product-trust-payment-badges-updated.png"],
  "floating-sticky-animated-header": ["floating-sticky-animated-header.mp4"],
  "luxury-numbered-faq-accordion": ["luxury-numbered-faq-accordion.mp4"],
  "luxury-bento-hotspot-lookbook": ["luxury-bento-hotspot-lookbook.png"],
  "luxury-split-countdown-banner": ["luxury-split-countdown-banner.png"],
  "shop-by-concern-tabs": ["shop-by-concern-tabs.mp4"],
  "instagram-connect-mosaic": ["instagram-mosaic-grid.png"],
  "stacked-deck-testimonial-slider": ["stacked-card-testimonials.mp4"],
  "luxury-expandable-activity-grid": ["expandable-activity-grid.mp4"],
  "expandable-marquee-hero-banner": ["expandable-marquee-hero.mp4"],
  "luxury-curved-arc-scroll-carousel": ["curved-arc-scroll-carousel.mp4"],
  "shoppable-lookbook-hotspots": ["shoppable-lookbook-hotspot.png"],
  "beauty-essentials-accordion": ["beauty-essentials-according.mp4"],
  "botanical-routine-showcase": ["botanical-routine-showcase.mp4"],
  "luxury-vertical-title-category-grid": ["luxury-category-grid.png"],
  "spa-beauty-service-showcase": ["spa-beauty-service-showcase.png"],
  "luxury-expandable-banner-grid": ["luxury-expandable-banner-grid.mp4"],
  "arch-category-hover-showcase": ["arch-category-hover-showcase.mp4"],
  "luxury-deals-countdown": ["luxury-deals-countdown.png"],
  "editorial-beauty-trio": ["editorial-beauty-trio.png"],
  "nature-care-about-us": ["nature-care-about-us.png"],
  "interactive-scratch-modal-popup": [
    "scratch-card-modal-popup-1.png",
    "scratch-card-modal-popup-2.png",
    "scratch-card-modal-popup-3.png",
    "scratch-card-modal-popup-4.png",
    "scratch-card-modal-popup-5.png",
  ],
  "product-video-showcase": ["video-1.mp4"],
  "luxury-editorial-product-spotlight": ["luxury-editorial-spotlight.png"],
  "editorial-category-hover-showcase": ["editorial-category-hover-video.mp4"],
  "explore-icons-product-grid": ["explore-icons-product-grid.png"],
  "luxury-editorial-blog-slider": ["editorial-blog-slider.png"],
  "luxury-split-testimonial-cards": ["split-testimonial-cards.png"],
  "luxury-omniva-mega-header": ["luxury-omniva-mega-header.gif"],
  "luxury-prestige-announcement-bar": ["prestige-announcement-bar.png"],
  "luxury-omniva-footer": ["omniva-luxury-footer.png"],
  "luxury-trust-features-bar": ["trust-features-bar.png"],
  "luxury-mix-match-bundle": ["mix-&-match-lookbook-updated.png"],
  "luxury-tabbed-product-showcase": ["top-selling-showcase-updated.png"],
  "luxury-stroke-marquee": ["luxury-stroke-marquee.png"],
  "luxury-mosaic-categories": ["luxury-mosaic-categories.png"],
  "curated-category-mosaic": ["curated-category-mosaic.png"],
  "luxury-nouk-header": ["luxury-mega-menu-header.png"],
  "luxury-editorial-footer": ["luxury-editorial-footer.png"],
  "minimal-trust-features": ["minimal-trust-features.png"],
  "editorial-news-grid": ["editorial-news-grid.png"],
  "trending-jewellery-hero": ["trending-jewellery-hero.png"],
  "editorial-split-banner": ["editorial-split-banner.png"],
  "tiered-gift-promo-banner": ["gift-promo-banner.png"],
  "shop-stud-showcase": ["shop-stud-showcase.png"],
  "scrolling-text-marquee": ["scrolling-text-marquee.png"],
  "editorial-minimal-hero": ["editorial-minimal-hero.png"],
  "interactive-lookbook-hotspots": ["shop-the-look-hotspots.png"],
  "luxury-dynamic-header": ["luxury-dynamic-header.png"],
  "luxury-animated-announcement-bar": ["luxury-announcement-bar.png"],
  "prestige-luxury-footer": ["prestige-luxury-footer.png"],
  "luxury-instagram-gallery": ["luxury-instagram-gallery.png"],
  "luxury-avatar-quote-slider": ["luxury-avatar-quote-slider.png"],
  "artisan-craft-story-banner": ["artisan-craft-story-banner.png"],
  "editorial-magazine-grid": ["editorial-magazine-grid.png"],
  "luxury-countdown-hero": ["luxury-countdown-hero.png"],
  "sticky-story-showcase": ["sticky-story-showcase-video.mp4"],
  "fj-trending-spotlight": ["curated-trending-duo.png"],
  "minimal-product-grid": ["minimal-product-grid.png"],
  "brand-mission-statement": ["brand-goal-statement.png"],
  "shoppable-video-reels-feed": ["shoppable-video-reels-feed.mp4"],
  "sticky-duo-hero-product-grid": ["sticky-duo-hero-product-grid.mp4"],
  "celebshine-about-iconic": [
    "celebshine-about-iconic-story-desktop.png",
    "celebshine-about-iconic-mobile.png",
  ],
  "debeers-collections-grid": ["debeers-jewellery-grid.png"],
  "buccellati-category-carousel": ["buccellati-categories.gif"],
  "fj-split-duo-banner": ["fernando-jorge-split.png"],
  "diff-shape-bubbles-slider": ["diff-shape-bubbles-slider.gif"],
  "scroll-before-after-transform": ["scroll-driven-beforeafter-transform.gif"],
  "release-tabbed-collection-slider": ["release-tabbed-collection-slider.png"],
  "maison-editorial-mosaic": ["maison-editorial-mosaic.png"],
  "animated-countdown-timer": ["countdown-alt.png"],
  "hover-image-showcase": ["hover-image-showcase-preview.mp4"],
  "staggered-reviews": ["staggered-reviews-preview.png"],
  "luxury-story-parallax": ["luxury-story-parallax-preview.png"],
  "shop-by-category": ["shop-by-category-preview.png"],
  "editorial-craft-spotlight": ["editorial-craft-spotlight.png"],
  "editorial-review-card-showcase": ["editorial-review-card-showcase.png"],
  "editorial-enduring-value-grid": ["editorial-enduring-value-grid.png"],
  "editorial-latest-stories-grid": ["editorial-latest-stories-grid.png"],
  "luxury-feelings-editorial-footer": ["feelings-editorial-footer.png"],
  "promo-split-banner": ["promo-split-banner.png"],
  "dynamic-hero-slider": ["dynamic-hero-slider.png"],
  "fully-customizable-reels-section": ["fully-customizable-reels-section.mp4"],
  "floating-mini-reel": ["small-reel.gif"],
  "shoppable-reels": ["shoppable-reels-preview.png"],
  "stretch-event-countdown": ["stretch-event-countdown.png"],
  "loved-by-customers": ["loved-by-customers.png"],
  "premium-split-testimonials": ["split-testimonials-alt.png"],
  "collection-arch-slider": ["arch-slider-collection.gif"],
  "shop-by-shape": ["shop-by-shape.gif"],
  "jewelry-reveal-text": ["text-animation.gif"],
  "custom-about-excellence": ["about-excellence.png"],
  "custom-features-bar": ["custom-trust-features.png"],
  "custom-elephant-newsletter": ["elephant-newsletter.png"],
  "theory-hero-banner": ["theory-hero-banner.png"],
  "alo-split-promo": ["alo-hero-section.png"],
  "purevea-glass-split": ["purevea-glass-split.png"],
  "stiletto-dynamic-hero": ["stiletto-dynamic-hero-ezgif.com-video-to-gif-converter.gif"],
  "stiletto-chic-hero": ["stiletto-chic-hero.png"],
  "trust-badges-bar": ["trust-badges-bar-preview.png"],
  "faq-accordion": ["faq-accordion-preview.png"],
  "hero-split": ["hero-split-preview.png"],
  "newsletter-signup": ["newsletter-signup-preview.png"],
  "collections-showcase": ["collections-showcase-preview.png"],
  "trend-report-slider": ["trend-report-slider-preview.png"],
  "sticky-collection-slider": ["sticky-collection-slider-preview.png"],
  "logo-marquee-ticker": ["logo-marquee-ticker-preview.png"],
  "editorial-image-ticker": ["logo-marquee-ticker-preview.png"],
  "before-after-slider": ["before-after-slider-preview.png"],
  "photo-review-carousel": ["photo-review-carousel-preview.png"],
  "discover-shapes-slider": ["discover-shapes-slider.gif"],
  "bulletproof-footer": ["footer-image.png"],
  "grown-brilliance-footer": ["gb-footer.png"],
  "build-your-ring-banner": ["build-you-ring.gif"],
  "botanical-brand-showcase": [
    "botanical-brand-showcase-1-desktop.png",
    "botanical-brand-showcase-2-desktop.png",
  ],
  "inline-image-text": ["inline-image-text.png"],
  "quiet-craft-editorial-split": ["quiet-craft-split.png"],
  "timeless-collections-grid": ["timeless-collections-grid.png"],
  "editorial-lookbook-slider": ["editorial-lookbook-slider.png"],
  "editorial-newsletter": ["editorial-newsletter.png"],
  "brand-story-grid": ["brand-story-grid.png"],
  "interactive-story-tabs": ["interactive-story-tabs.png"],
  "editorial-press-quotes": ["editorial-press-quotes.png"],
  "sticky-scroll-images": [
    "sticky-scroll-images.mp4",
    "sticky-scroll-images-desktop-preview-2.mp4",
    "sticky-scroll-images-desktop-preview-3.mp4",
    "sticky-scroll-images-mobile.webm",
  ],
};

let copied = 0;
let skipped = 0;
const errors = [];
const warnings = [];

console.log('='.repeat(60));
console.log('  SECTION MEDIA MIGRATION SCRIPT');
console.log('='.repeat(60) + '\n');

for (const [sectionId, files] of Object.entries(SECTION_MEDIA_MAP)) {
  const sectionFolderPath = path.join(SECTIONS_DIR, sectionId);
  const publicSubfolder = path.join(PUBLIC_PREVIEWS_DIR, sectionId);

  // Always create public/section-previews/<id>/
  if (!fs.existsSync(publicSubfolder)) {
    fs.mkdirSync(publicSubfolder, { recursive: true });
  }

  // Create sections/<id>/preview/ only if sections/<id>/ exists
  let sectionsPreviewDir = null;
  if (fs.existsSync(sectionFolderPath)) {
    sectionsPreviewDir = path.join(sectionFolderPath, 'preview');
    if (!fs.existsSync(sectionsPreviewDir)) {
      fs.mkdirSync(sectionsPreviewDir, { recursive: true });
    }
  } else {
    warnings.push(`sections/ folder not found for: ${sectionId}`);
  }

  for (const filename of files) {
    // Candidate filenames to look for in public/section-previews/ root
    const candidates = [
      filename,
      filename.replace("floating-sticky-animated-header.mp4", "Floating Sticky Header.mp4"),
      filename.replace("helix-showcase-carousel-main-video.mp4", "Helix Showcase Carousel-main-video.mp4"),
      filename.replace("helix-stacking-cards-main-video.mp4", "Helix Stacking Cards-main-video.mp4"),
      filename.replace("egoiste-3d-lookbook-main-video.mp4", "Egoiste 3D Lookbook-main-video.mp4"),
      filename.replace("egoiste-duo-floating-main-video.mp4", "Égoïste Duo Floating-main-video.mp4"),
      filename.replace("luxury-bento-hotspot-lookbook.png", "Bento Hotspot Lookbook.png"),
      filename.replace("luxury-split-countdown-banner.png", "Luxury Split Countdown.png"),
      filename.replace("stacked-card-testimonials.mp4", "Stacked Card Testimonials.mp4"),
      filename.replace("sticky-story-showcase-video.mp4", "Sticky Story Showcase-video.mp4"),
      filename.replace("mix-&-match-lookbook-updated.png", "Mix & Match Lookbook-updated.png"),
      filename.replace("top-selling-showcase-updated.png", "Top Selling Showcase-updated.png"),
      filename.replace("editorial-category-hover-video.mp4", "Editorial Category Hover-video.mp4"),
      filename.replace("curated-category-mosaic-updated.png", "curated-category-mosaic.png"),
    ];

    let foundSrc = null;
    for (const cand of candidates) {
      const p = path.join(PUBLIC_PREVIEWS_DIR, cand);
      if (fs.existsSync(p)) {
        foundSrc = p;
        break;
      }
    }

    if (!foundSrc) {
      errors.push(`SOURCE NOT FOUND: ${filename}  (section: ${sectionId})`);
      continue;
    }

    // Ensure target filename exists in public/section-previews root as well
    const rootTarget = path.join(PUBLIC_PREVIEWS_DIR, filename);
    if (!fs.existsSync(rootTarget)) {
      fs.copyFileSync(foundSrc, rootTarget);
    }

    // Copy to public/section-previews/<id>/
    const publicDest = path.join(publicSubfolder, filename);
    if (!fs.existsSync(publicDest)) {
      fs.copyFileSync(foundSrc, publicDest);
      copied++;
      console.log(`  ✅  public/section-previews/${sectionId}/${filename}`);
    } else {
      skipped++;
    }

    // Copy to sections/<id>/preview/
    if (sectionsPreviewDir) {
      const sectionsDest = path.join(sectionsPreviewDir, filename);
      if (!fs.existsSync(sectionsDest)) {
        fs.copyFileSync(foundSrc, sectionsDest);
        console.log(`  ✅  sections/${sectionId}/preview/${filename}`);
      }
    }
  }
}

console.log('\n' + '='.repeat(60));
console.log(`  Copied  : ${copied} files`);
console.log(`  Skipped : ${skipped} files (already existed)`);

if (warnings.length > 0) {
  console.log('\n  Warnings (non-critical — legacy sections without sections/ folder):');
  warnings.forEach(w => console.log(`  ⚠️  ${w}`));
}

if (errors.length > 0) {
  console.log('\n  ERRORS:');
  errors.forEach(e => console.log(`  ❌ ${e}`));
  process.exit(1);
} else {
  console.log('\n  🎉 FILESYSTEM MIGRATION COMPLETE!');
  console.log('  Next: Update paths in app.sections.tsx and sections.ts');
  console.log('='.repeat(60));
}
