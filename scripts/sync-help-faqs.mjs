/**
 * Syncs Help page FAQ content into all locale JSON files.
 * Run: node scripts/sync-help-faqs.mjs --translate
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCALES_DIR = path.join(__dirname, "../app/locales");
const LANGS = ["en", "de", "fr", "es", "it", "pt", "nl"];
const TRANSLATE = process.argv.includes("--translate");
const DELAY_MS = 400;

const FAQ_ITEMS = [
  { cat: "getting-started", q: "What is Prime Section Hub?", a: "Prime Section Hub is a complete Shopify app that gives your store access to 80+ high-converting, premium Liquid theme sections, pre-built homepage templates, an AI Studio content generator, and Instagram Reels feeds — all customizable directly in your Shopify Theme Editor without writing code." },
  { cat: "getting-started", q: "How do I install a section on my active Shopify theme?", a: "Navigate to 'Explore Sections' in the app sidebar, browse or search for a section you like, and click 'Add to Theme'. The section Liquid file will automatically be injected into your active published theme. Click 'Open Theme Customizer' to place it on any page." },
  { cat: "getting-started", q: "Which Shopify themes are supported?", a: "Prime Section Hub supports 100% of Shopify Online Store 2.0 themes including Dawn, Sense, Craft, Refresh, Horizon, Spotlight, Impulse, Prestige, Focal, Motion, and all custom themes with app block support." },
  { cat: "getting-started", q: "Do I need any coding knowledge or developer help?", a: "Not at all! Every section is fully configurable via Shopify's native drag-and-drop Theme Editor. You can customize colors, typography, images, text, layout spacing, and buttons with live visual preview." },
  { cat: "getting-started", q: "Where do I find installed sections in the Shopify Theme Editor?", a: "In the Theme Editor left sidebar, click 'Add section' on any page, then look under the 'Apps' or main sections list for the installed section name (e.g. 'Luxury Editorial Hero', 'Shoppable Instagram Reels')." },
  { cat: "sections", q: "How many theme sections are available in the catalog?", a: "We offer over 80+ curated, high-converting Liquid sections spanning 15+ categories including Hero Banners, Product Showcases, Trust Badges, Testimonial Sliders, Countdown Timers, Marquee Tickers, Lookbooks, Footers, and Announcement Bars." },
  { cat: "sections", q: "Can I customize section colors and fonts to match my store brand?", a: "Yes! Every single section includes native Shopify editor controls for background colors, text colors, button styles, padding, font sizes, image aspect ratios, and mobile responsiveness." },
  { cat: "sections", q: "Can I use the same section multiple times on different pages?", a: "Absolutely. Once a section is added to your theme, you can insert it into product pages, collection pages, landing pages, or blog posts with different content and settings for each instance." },
  { cat: "sections", q: "What happens if I switch my store's active theme?", a: "If you publish a new Shopify theme, simply return to Prime Section Hub -> Installed Sections or Explore Sections, and click 'Add to Theme' again to inject your saved and installed sections into your new theme for free." },
  { cat: "templates", q: "What are Homepage Templates?", a: "Homepage Templates are full, professionally designed store homepage layouts created for specific industries (Jewellery, Fashion, Beauty, Tech, Luxury, Artisanal). They combine multiple complementary sections to create a complete conversion-ready homepage design." },
  { cat: "templates", q: "How do I import a complete Homepage Template?", a: "Navigate to 'Homepage Templates' in the sidebar, select your preferred layout, click 'Import Template', and choose which sections you want to publish directly to your active theme." },
  { cat: "ai-studio", q: "How does AI Studio work?", a: "AI Studio uses built-in AI models to generate high-converting promotional headlines, section body copy, product benefit bullets, call-to-action buttons, and marketing announcements tailored specifically to your product niche and target audience." },
  { cat: "ai-studio", q: "Can I generate content for specific sections directly?", a: "Yes. In AI Studio, type your product name, target vibe, and desired section type (e.g. 'Hero Banner headline for organic skincare'), and AI Studio will instantly output ready-to-copy text formatted for your sections." },
  { cat: "instagram", q: "How does the Instagram Reels Feed feature work?", a: "The Instagram Reels Feed feature lets you display engaging vertical video reels, floating mini reel widgets, and shoppable video carousels directly on your store pages, boosting buyer engagement and time-on-site." },
  { cat: "instagram", q: "Are Instagram Reels mobile-optimized?", a: "Yes! All video feeds and reel widgets feature touch-friendly swipe gestures, mute/unmute toggles, full-screen expansion, and product tag overlays designed specifically for mobile shoppers." },
  { cat: "performance", q: "Will installed sections slow down my store load time?", a: "No. All sections are written in pure, ultra-clean native Liquid, HTML, and vanilla CSS with zero heavy third-party JavaScript frameworks or external tracking script bloat, preserving your 90+ Shopify Lighthouse speed score." },
  { cat: "performance", q: "Does Prime Section Hub leave leftover code if I uninstall a section?", a: "No. You can remove any section anytime from 'Installed Sections' or your Shopify Theme Editor, which cleanly removes the section file from your theme without leaving orphaned code." },
  { cat: "saved", q: "How do I bookmark a section to install later?", a: "On any section card in Explore Sections or Help & Saved Sections, click the heart icon (♥) to bookmark it. Your bookmarked sections will instantly appear in your 'Saved Sections' tab for quick access anytime." },
  { cat: "billing", q: "Is there a free plan available?", a: "Yes! Prime Section Hub includes a generous selection of 100% Free sections that you can install and use on your active theme forever without entering credit card details." },
  { cat: "billing", q: "How does Pro subscription and one-time unlock billing work?", a: "All billing is handled safely and transparently through Shopify's official Billing API. One-time section unlocks or monthly Pro subscriptions are automatically charged to your Shopify invoice." },
];

const HELP_UI = {
  "help.tab_saved": "Saved Sections ({{count}})",
  "help.tab_faq": "Help & FAQs",
  "help.tab_privacy": "Privacy Policy",
  "help.tab_terms": "Terms of Service",
  "help.explore_catalog_btn": "Explore Catalog",
  "help.bookmarked": "Bookmarked ({{count}})",
  "help.all_available": "All Available ({{count}})",
  "help.empty_saved_action": "Explore Section Catalog",
  "help.empty_saved_desc": "Bookmark any section from the Explore Sections catalog to easily access and install it later.",
};

function setNested(obj, keyPath, value) {
  const parts = keyPath.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== "object") cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}

function getNested(obj, keyPath) {
  return keyPath.split(".").reduce((o, k) => o?.[k], obj);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function translateText(text, targetLang) {
  if (targetLang === "en") return text;
  const tl = targetLang === "pt" ? "pt" : targetLang;
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${tl}&dt=t&q=${encodeURIComponent(text.slice(0, 4500))}`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    const data = await res.json();
    const translated = Array.isArray(data?.[0]) ? data[0].map((p) => p[0]).join("") : null;
    if (translated && !translated.includes("MYMEMORY")) return translated;
  } catch {}
  return text;
}

async function main() {
  for (const lang of LANGS) {
    const filePath = path.join(LOCALES_DIR, `${lang}.json`);
    const locale = JSON.parse(fs.readFileSync(filePath, "utf8"));

    if (lang === "en") {
      locale.help.faq_items = FAQ_ITEMS;
    } else if (TRANSLATE) {
      console.log(`Translating FAQs to ${lang}...`);
      locale.help.faq_items = [];
      for (const item of FAQ_ITEMS) {
        const q = await translateText(item.q, lang);
        await sleep(DELAY_MS);
        const a = await translateText(item.a, lang);
        await sleep(DELAY_MS);
        locale.help.faq_items.push({ cat: item.cat, q, a }); // cat stays English id for filtering
        process.stdout.write(".");
      }
      console.log();
    } else if (!locale.help.faq_items) {
      locale.help.faq_items = FAQ_ITEMS;
    }

    for (const [key, value] of Object.entries(HELP_UI)) {
      if (lang === "en" || TRANSLATE) {
        const translated = lang === "en" ? value : await translateText(value, lang);
        if (lang !== "en") await sleep(DELAY_MS);
        setNested(locale, key, translated);
      } else if (!getNested(locale, key)) {
        setNested(locale, key, value);
      }
    }

    fs.writeFileSync(filePath, JSON.stringify(locale, null, 2) + "\n", "utf8");
    console.log(`Updated ${lang}.json help FAQs`);
  }
}

main().catch(console.error);
