import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCALES_DIR = path.join(__dirname, "../app/locales");
const LANGS = ["es", "de", "fr", "it", "pt", "nl"];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function translateBatch(texts, targetLang, retries = 3) {
  if (!texts || texts.length === 0) return [];
  const delimiter = " ||| ";
  const queryStr = texts.join(delimiter);

  if (encodeURIComponent(queryStr).length > 4000 && texts.length > 1) {
    const mid = Math.floor(texts.length / 2);
    const left = await translateBatch(texts.slice(0, mid), targetLang, retries);
    const right = await translateBatch(texts.slice(mid), targetLang, retries);
    return [...left, ...right];
  }

  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${targetLang}&dt=t&q=${encodeURIComponent(queryStr)}`;

  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!res.ok) {
        await sleep(300 * (i + 1));
        continue;
      }
      const raw = await res.text();
      if (raw.startsWith("<")) {
        await sleep(500 * (i + 1));
        continue;
      }
      const data = JSON.parse(raw);
      const fullText = Array.isArray(data?.[0]) ? data[0].map((p) => p[0]).join("") : null;
      if (fullText) {
        const parts = fullText.split(/\s*\|\|\|\s*/);
        if (parts.length === texts.length) {
          return parts;
        }
      }
    } catch {
      await sleep(300 * (i + 1));
    }
  }

  const result = [];
  for (const txt of texts) {
    result.push(await translateSingle(txt, targetLang));
    await sleep(50);
  }
  return result;
}

async function translateSingle(text, targetLang) {
  if (!text || typeof text !== "string" || !text.trim()) return text;
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${targetLang}&dt=t&q=${encodeURIComponent(text.trim())}`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (res.ok) {
      const data = await res.json();
      const tr = Array.isArray(data?.[0]) ? data[0].map((p) => p[0]).join("") : null;
      if (tr) return tr;
    }
  } catch {}
  return text;
}

// 1. Missing Section & Template Names
const GERMAN_SECTION_NAMES = {
  "egoiste-3d-lookbook": "Egoiste 3D-Lookbook",
  "editorial-beauty-trio": "Redaktionelles Schönheitstrio",
  "editorial-craft-spotlight": "Redaktionelles Handwerks-Spotlight",
  "luxury-omniva-mega-header": "Luxus-Omniva-Mega-Header",
  "shop-stud-showcase": "Shop-Stud-Vitrine",
  "editorial-minimal-hero": "Minimalistisches Redaktions-Hero",
  "quiet-craft-editorial-split": "Stilles Handwerk Redaktions-Split",
  "timeless-collections-grid": "Zeitloses Kollektionen-Raster",
  "alo-split-promo": "Alo Split-Werbung",
  "stiletto-dynamic-hero": "Stiletto Dynamischer Hero",
  "fj-split-duo-banner": "FJ Split-Duo-Banner",
  "sticky-story-showcase": "Sticky Story-Vitrine",
  "prestige-luxury-footer": "Prestige Luxus-Fußzeile",
  "luxury-stroke-marquee": "Luxus-Stroke-Laufschrift"
};

const GERMAN_TEMPLATE_NAMES = {
  "jewelry-template-2": "Maison Klassisch Minimal",
  "jewelry-template-1": "NOUK Haute Joaillerie Suite",
  "clothing-template-1": "Atelier Stilles Handwerk"
};

const PORTUGUESE_SECTION_NAMES = {
  "stiletto-chic-hero": "Hero Stiletto Elegante",
  "fj-split-duo-banner": "Banner Duo Divisória FJ"
};

const DUTCH_SECTION_NAMES = {
  "fj-split-duo-banner": "FJ Split-Duo-Banner"
};

// 2. Privacy Policy & Terms of Service JSON Blocks
const PRIVACY_SECTIONS = [
  {
    num: "1",
    title: "Information We Collect",
    content: [
      "Shopify Store Data: Your myshopify.com domain, shop name, owner email, and active theme details.",
      "App Activity & Section Data: Identifiers of installed sections, bookmarked/saved sections, and imported homepage templates.",
      "AI Studio Inputs: Product keywords, names, and text prompts submitted in AI Studio (processed statelessly to generate copy).",
      "Billing & Subscription Data: Subscription plan tier (Free or Pro) and purchase status via Shopify's official Billing API."
    ]
  },
  {
    num: "2",
    title: "How We Use Your Information",
    content: [
      "To inject, install, and update Liquid theme sections directly into your active Shopify theme files via Shopify Admin APIs.",
      "To maintain your bookmarked/saved sections library and custom configuration settings across theme changes.",
      "To generate AI promotional headlines, product benefit bullets, and marketing copy inside AI Studio.",
      "To manage your plan features (Free vs Pro) and process customer support inquiries."
    ]
  },
  {
    num: "3",
    title: "Data Storage & Security",
    content: "All data transferred between Shopify, your web browser, and Prime Section Hub servers is encrypted using industry-standard SSL/TLS protocols. We store only the minimal necessary merchant data on secured PostgreSQL databases and NEVER sell, rent, or trade merchant or customer personal data to third parties."
  },
  {
    num: "4",
    title: "GDPR, CCPA & Merchant Data Rights",
    content: [
      "Right to Access: Merchants may request a complete copy of all store data stored by Prime Section Hub.",
      "Right to Erasure (Right to be Forgotten): Merchants may request full deletion of store data upon app uninstallation.",
      "Automatic Cleanup: Upon uninstalling the app, cached store records and section logs are automatically purged according to Shopify App Store data retention standards."
    ]
  },
  {
    num: "5",
    title: "Contact & Privacy Support",
    content: "If you have any questions regarding this Privacy Policy or wish to submit a data privacy request, please contact our support team at mitulzalavadiya10@gmail.com."
  }
];

const TERMS_SECTIONS = [
  {
    num: "1",
    title: "Agreement & Acceptance of Terms",
    content: "By installing or using Prime Section Hub from the Shopify App Store or inside your Shopify Admin, you agree to be bound by these Terms of Service. If you do not agree to these terms, please uninstall the App immediately."
  },
  {
    num: "2",
    title: "Service Description & License Grant",
    content: [
      "Prime Section Hub grants you a non-exclusive, non-transferable, revocable license to access, download, and install our Liquid theme sections, homepage templates, and AI tools on the specific Shopify store where the App is installed.",
      "Free sections are available to all installed stores at no cost.",
      "Pro sections, templates, and premium AI features are unlocked via monthly Pro subscriptions or one-time section purchases."
    ]
  },
  {
    num: "3",
    title: "Intellectual Property & Code License",
    content: [
      "All Liquid code, CSS, JS scripts, design systems, assets, and templates provided by Prime Section Hub remain the exclusive intellectual property of Mitul Zalavadiya (Prime Section Hub).",
      "Permitted Use: You are permitted to customize section colors, fonts, text, images, and settings for your store's commercial operations.",
      "Prohibited Use: You MAY NOT resell, redistribute, sub-license, share, or publish Prime Section Hub Liquid section code, templates, or assets to third parties, agencies, or other Shopify stores."
    ]
  },
  {
    num: "4",
    title: "Shopify Billing & Charges",
    content: [
      "All financial transactions, subscriptions, and one-time section unlocks are billed safely and transparently through Shopify's official Billing API.",
      "Charges will appear directly on your regular monthly Shopify invoice."
    ]
  },
  {
    num: "5",
    title: "Store Performance & Theme Compatibility",
    content: "Our sections are built and tested to comply with Shopify Online Store 2.0 standards and maintain high Lighthouse performance scores. Merchants are responsible for ensuring third-party app scripts on their theme do not conflict with theme layouts."
  },
  {
    num: "6",
    title: "Uninstallation & Cancellation",
    content: "You can cancel your subscription and stop using the App anytime by uninstalling Prime Section Hub from your Shopify Admin -> Apps menu. Recurring billing stops immediately upon uninstallation."
  }
];

async function run() {
  console.log("🚀 Starting Master Fix for Remaining Catalog Names & Legal Sections...");

  const enPath = path.join(LOCALES_DIR, "en.json");
  const enData = JSON.parse(fs.readFileSync(enPath, "utf8"));
  enData.help = enData.help || {};
  enData.help.privacy_sections = PRIVACY_SECTIONS;
  enData.help.terms_sections = TERMS_SECTIONS;
  fs.writeFileSync(enPath, JSON.stringify(enData, null, 2) + "\n", "utf8");
  console.log("✅ Updated en.json with Privacy & Terms sections.");

  // Fix Catalog Names in DE, PT, NL
  const dePath = path.join(LOCALES_DIR, "de.json");
  const deData = JSON.parse(fs.readFileSync(dePath, "utf8"));
  for (const [id, name] of Object.entries(GERMAN_SECTION_NAMES)) {
    if (deData.sections_catalog?.[id]) deData.sections_catalog[id].name = name;
  }
  for (const [id, name] of Object.entries(GERMAN_TEMPLATE_NAMES)) {
    if (deData.templates_catalog?.variants?.[id]) deData.templates_catalog.variants[id].name = name;
  }
  fs.writeFileSync(dePath, JSON.stringify(deData, null, 2) + "\n", "utf8");
  console.log("✅ German catalog names fixed.");

  const ptPath = path.join(LOCALES_DIR, "pt.json");
  const ptData = JSON.parse(fs.readFileSync(ptPath, "utf8"));
  for (const [id, name] of Object.entries(PORTUGUESE_SECTION_NAMES)) {
    if (ptData.sections_catalog?.[id]) ptData.sections_catalog[id].name = name;
  }
  fs.writeFileSync(ptPath, JSON.stringify(ptData, null, 2) + "\n", "utf8");
  console.log("✅ Portuguese catalog names fixed.");

  const nlPath = path.join(LOCALES_DIR, "nl.json");
  const nlData = JSON.parse(fs.readFileSync(nlPath, "utf8"));
  for (const [id, name] of Object.entries(DUTCH_SECTION_NAMES)) {
    if (nlData.sections_catalog?.[id]) nlData.sections_catalog[id].name = name;
  }
  fs.writeFileSync(nlPath, JSON.stringify(nlData, null, 2) + "\n", "utf8");
  console.log("✅ Dutch catalog names fixed.");

  // Translate Privacy & Terms into all non-English locales
  for (const lang of LANGS) {
    console.log(`\n--- Translating Legal Privacy & Terms for ${lang.toUpperCase()} ---`);
    const locPath = path.join(LOCALES_DIR, `${lang}.json`);
    const locData = JSON.parse(fs.readFileSync(locPath, "utf8"));
    locData.help = locData.help || {};

    // Collect all strings from PRIVACY_SECTIONS and TERMS_SECTIONS
    const privacyTitles = PRIVACY_SECTIONS.map((s) => s.title);
    const privacyContents = PRIVACY_SECTIONS.flatMap((s) => (Array.isArray(s.content) ? s.content : [s.content]));
    const termsTitles = TERMS_SECTIONS.map((s) => s.title);
    const termsContents = TERMS_SECTIONS.flatMap((s) => (Array.isArray(s.content) ? s.content : [s.content]));

    const allTexts = [...privacyTitles, ...privacyContents, ...termsTitles, ...termsContents];
    const translated = await translateBatch(allTexts, lang);

    let ptr = 0;
    const trPrivTitles = translated.slice(ptr, ptr + privacyTitles.length); ptr += privacyTitles.length;
    const trPrivContents = translated.slice(ptr, ptr + privacyContents.length); ptr += privacyContents.length;
    const trTermsTitles = translated.slice(ptr, ptr + termsTitles.length); ptr += termsTitles.length;
    const trTermsContents = translated.slice(ptr, ptr + termsContents.length); ptr += termsContents.length;

    let pContentPtr = 0;
    locData.help.privacy_sections = PRIVACY_SECTIONS.map((sec, i) => {
      let contentVal;
      if (Array.isArray(sec.content)) {
        contentVal = sec.content.map(() => trPrivContents[pContentPtr++]);
      } else {
        contentVal = trPrivContents[pContentPtr++];
      }
      return { num: sec.num, title: trPrivTitles[i], content: contentVal };
    });

    let tContentPtr = 0;
    locData.help.terms_sections = TERMS_SECTIONS.map((sec, i) => {
      let contentVal;
      if (Array.isArray(sec.content)) {
        contentVal = sec.content.map(() => trTermsContents[tContentPtr++]);
      } else {
        contentVal = trTermsContents[tContentPtr++];
      }
      return { num: sec.num, title: trTermsTitles[i], content: contentVal };
    });

    fs.writeFileSync(locPath, JSON.stringify(locData, null, 2) + "\n", "utf8");
    console.log(`💾 Saved ${lang}.json with translated Legal Sections.`);
  }

  console.log("\n🎉 ALL REMAINING CATALOG NAMES AND LEGAL SECTIONS FULLY FIXED & TRANSLATED!");
}

run().catch(console.error);
