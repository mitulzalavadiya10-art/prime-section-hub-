/**
 * Adds missing UI i18n keys to all locale JSON files and optionally translates them.
 * Run: node scripts/sync-ui-i18n-keys.mjs --translate
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCALES_DIR = path.join(__dirname, "../app/locales");
const LANGS = ["en", "de", "fr", "es", "it", "pt", "nl"];
const TRANSLATE = process.argv.includes("--translate");
const DELAY_MS = 300;

const NEW_KEYS = {
  "app.loading": "Loading Prime Section Hub...",
  "app.logo_alt": "Prime Section Hub Logo",
  "app.service_error_title": "Application Service Error",
  "app.service_error_message": "A temporary service error occurred while connecting to the app. Please reload the page or contact support if the issue persists.",
  "app.growth_quote_1": "High-converting sections can boost store conversions by up to 34%!",
  "app.growth_quote_2": "Native Liquid theme sections load with 0ms impact on store speed.",
  "app.growth_quote_3": "Adding customer reviews & social proof increases buy intent by 40%.",
  "app.growth_quote_4": "Over 1,200+ Shopify merchants build their stores with Prime Section Hub.",
  "app.growth_quote_5": "Tip: Pair countdown timers with flash deals for maximum urgency!",
  "app.growth_quote_6": "Pro tip: Test different CTA button colors for higher click rates.",
  "errors.page_not_found_title": "Page Not Found",
  "errors.page_not_found_message": "We couldn't find the page you were looking for.",
  "errors.unexpected_reload": "An unexpected error occurred. Please try reloading the page.",

  "sections.preview_n": "Preview {{n}}",
  "sections.live_preview_editor": "Live preview in Theme Editor",
  "sections.mobile_layout": "Mobile Storefront Layout",
  "sections.in_development": "In Development",
  "sections.installed_badge": "Installed",
  "sections.purchased_badge": "Purchased",
  "sections.quick_mobile_preview": "Quick Mobile Preview",
  "sections.quick_preview": "Quick preview",
  "sections.remove_saved": "Remove from saved",
  "sections.uninstall_title": "Uninstall",
  "sections.one_time_purchase": "One-time purchase",
  "sections.redirecting_checkout": "Redirecting to checkout...",
  "sections.buy_section": "Buy Section (${{price}} One-time)",
  "sections.secure_checkout": "Secure checkout via Shopify Billing",
  "sections.downgrade_title": "Downgrade to Free Plan?",
  "sections.keep_pro": "Keep Pro",
  "sections.pro_tier_active": "PRO Tier Active",
  "sections.subscription_success": "Subscription Successful!",
  "sections.installing": "Installing...",
  "sections.dont_close": "Please don't close this page",
  "sections.request_modal_title": "Request a Custom Section",
  "sections.asset_modal_title": "Request Custom Images/Assets",

  "help.no_saved_sections": "No saved sections yet",
  "help.search_questions": "Search questions",
  "help.search_placeholder": "Search questions or keywords...",
  "help.location_modal_title": "Section Location & Installation Path",
  "help.explore_catalog": "Explore Sections Catalog",
  "help.faq_cat_all": "All Questions",
  "help.faq_cat_getting_started": "Getting Started",
  "help.faq_cat_sections": "Sections & Customization",
  "help.faq_cat_templates": "Homepage Templates",
  "help.faq_cat_ai_studio": "AI Studio",
  "help.faq_cat_instagram": "Instagram Reels",
  "help.faq_cat_performance": "Speed & Performance",
  "help.faq_cat_saved": "Saved Sections",
  "help.faq_cat_billing": "Billing & Plans",

  "ai_studio.toast_error": "Something went wrong",
  "ai_studio.toast_brand_complete": "Brand analysis complete!",
  "ai_studio.toast_section_generated": "Section generated!",
  "ai_studio.toast_copy_ready": "Copy ready!",
  "ai_studio.toast_copy_deleted": "Copy deleted!",
  "ai_studio.toast_section_injected": "Section injected into your theme!",
  "ai_studio.toast_section_deleted": "Section deleted permanently!",
  "ai_studio.toast_install_updated": "Section installation status updated!",
  "ai_studio.toast_recommendations": "Recommendations scan complete!",
  "ai_studio.toast_palette": "Color palette generated!",
  "ai_studio.toast_faqs": "FAQs generated successfully!",
  "ai_studio.toast_product_desc": "Product descriptions completed!",
  "ai_studio.toast_meta": "Meta tags written!",
  "ai_studio.toast_audit": "Store audit completed!",
  "ai_studio.toast_push": "Push notifications generated!",
  "ai_studio.toast_enter_description": "Please enter a description",
  "ai_studio.toast_upload_image": "Please upload an image first",
  "ai_studio.toast_describe_product": "Please describe your store/product",
  "ai_studio.toast_no_code": "No code to inject",
  "ai_studio.toast_code_copied": "Code copied to clipboard!",
  "ai_studio.generate_ai": "Generate AI",
  "ai_studio.clear_prompt": "Clear Prompt",
  "ai_studio.inspect_modal_title": "Inspect Generated Liquid Section",
  "ai_studio.injecting": "Injecting...",
  "ai_studio.overwrite_update": "Overwrite & Update",
  "ai_studio.inject_section": "Inject Section",
  "ai_studio.inject_warning": "This will inject the generated Liquid section directly into your active theme. Existing sections with the same filename will be overwritten.",

  "billing.plan_free": "Free",
  "billing.plan_starter": "Starter",
  "billing.plan_growth": "Growth",
  "billing.plan_all_access": "All Access",
  "billing.plan_free_desc": "Essential sections to get started",
  "billing.plan_starter_desc": "Remove footer branding & unlock basic features",
  "billing.plan_growth_desc": "Advanced animations, reels feeds & monthly claims",
  "billing.plan_all_access_desc": "All premium sections, custom requests & dedicated support",
  "billing.cancel_plan_question": "Cancel your plan?",
  "billing.switch_plan_question": "Switch to {{plan}}?",
  "billing.downgrade_warning": "All premium sections will be removed from your Theme Editor. You can upgrade again anytime.",
  "billing.go_back": "Go Back",
  "billing.processing": "Processing...",
  "billing.confirm": "Confirm",
  "billing.confirm_plan_change": "Confirm Plan Change",
  "billing.always_free": "Always Free",
  "billing.per_month": "${{price}}/mo",
  "billing.most_popular": "Most Popular",
  "billing.required_for_section": "Required for Section",
  "billing.whats_included": "What's included",
  "billing.cancel_plan": "Cancel Plan",
  "billing.upgrade_to": "Upgrade to {{plan}}",
  "billing.switch_to": "Switch to {{plan}}",
  "billing.footer_note": "All plans billed monthly · Cancel anytime · Works with any Shopify 2.0 theme",

  "chatbot.app_name": "Prime Section Hub",
  "chatbot.disable_sounds": "Disable Sounds",
  "chatbot.enable_sounds": "Enable Sounds",
  "chatbot.helpful": "Helpful",
  "chatbot.not_helpful": "Not helpful",
  "chatbot.suggested_questions": "Suggested Questions",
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
  const enPath = path.join(LOCALES_DIR, "en.json");
  const en = JSON.parse(fs.readFileSync(enPath, "utf8"));

  for (const [key, value] of Object.entries(NEW_KEYS)) {
    if (!getNested(en, key)) setNested(en, key, value);
  }
  fs.writeFileSync(enPath, JSON.stringify(en, null, 2) + "\n", "utf8");
  console.log(`Updated en.json with ${Object.keys(NEW_KEYS).length} UI keys`);

  for (const lang of LANGS.filter((l) => l !== "en")) {
    const filePath = path.join(LOCALES_DIR, `${lang}.json`);
    const locale = JSON.parse(fs.readFileSync(filePath, "utf8"));
    console.log(`Syncing ${lang}...`);
    for (const [key, enValue] of Object.entries(NEW_KEYS)) {
      const existing = getNested(locale, key);
      if (existing && existing !== enValue && !TRANSLATE) continue;
      let value = enValue;
      if (TRANSLATE) {
        value = await translateText(enValue, lang);
        await sleep(DELAY_MS);
        process.stdout.write(".");
      }
      setNested(locale, key, value);
    }
    console.log();
    fs.writeFileSync(filePath, JSON.stringify(locale, null, 2) + "\n", "utf8");
  }
}

main().catch(console.error);
