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

// Additional submodal dictionaries to inject into en.json & target locales
const SUBMODAL_KEYS = {
  conversion_blocks: {
    wizard: {
      select_theme: "Select Target Theme",
      search_placeholder: "Search products in store...",
      customize_title: "Customize Block Design & Branding",
      loading_step1: "Scanning theme structure...",
      loading_step2: "Generating Liquid code...",
      loading_step3: "Injecting style tokens...",
      loading_step4: "Finalizing customizer settings...",
      loading_step5: "Deploying section to theme...",
      success_title: "AI Conversion Block Injected!",
      success_desc: "Your block has been created and injected into your target theme.",
      style_modern: "Modern Clean",
      style_bold: "Bold High-Contrast",
      style_luxury: "Luxury Serif",
      style_playful: "Playful Rounded",
    }
  },
  grow: {
    roadmap: {
      vote_success: "Vote recorded successfully!",
      vote_error: "Could not record vote. Please try again.",
      upvoted: "Upvoted",
      upvote: "Upvote",
      suggest_title: "Suggest a New Section or Feature",
      suggest_title_placeholder: "e.g., Dynamic Countdown Timer Hero",
      suggest_desc_placeholder: "Describe how this section should work...",
      submit_suggestion: "Submit Suggestion"
    },
    request: {
      title_placeholder: "Custom Section Title",
      desc_placeholder: "Explain your design requirements...",
      submit_success: "Custom request submitted! Our design team will review it."
    },
    showcase: {
      store_url: "Storefront URL (e.g. store.com)",
      submit_success: "Store submitted for showcase spotlight!"
    },
    agency: {
      brand_placeholder: "Brand Name",
      budget_options: "Select Monthly Budget Range"
    }
  },
  ai_studio: {
    guide: {
      title: "AI Studio Feature Guide",
      subtitle: "Learn how to generate high-converting copy, banners, and color schemes for your store.",
      close: "Close Guide",
      try_feature: "Try Feature Now",
      inject_confirm_title: "Inject AI Content to Store",
      inject_confirm_desc: "Are you sure you want to inject this generated content into your active theme?",
      injecting: "Injecting content into theme..."
    }
  },
  instagram: {
    tutorial: {
      title: "Instagram Feed Setup Guide",
      subtitle: "Connect your Instagram account and feature live reels directly on your storefront.",
      step1: "Connect Account",
      step2: "Select Reels",
      step3: "Embed Section"
    },
    stats: {
      total_reels: "Total Reels Fetched",
      on_storefront: "Active Storefront Feed",
      views_count: "Total Views"
    },
    placeholder: {
      username: "@yourbrand",
      hashtag: "#yourhashtag"
    }
  },
  templates: {
    modals: {
      video_walkthrough_title: "Template Video Walkthrough",
      uninstalled_title: "Template Uninstalled",
      auto_injected_title: "Template Suite Injected!",
      request_title_label: "Request Custom Template Suite",
      request_desc_placeholder: "Describe the niche or aesthetic you need...",
      upgrade_to_growth: "Upgrade to Growth Plan to Unlock All Templates",
      uninstall_confirm: "Are you sure you want to uninstall this template suite?"
    }
  }
};

function deepMerge(target, source) {
  for (const key of Object.keys(source)) {
    if (source[key] instanceof Object && key in target) {
      Object.assign(source[key], deepMerge(target[key], source[key]));
    }
  }
  Object.assign(target || {}, source);
  return target;
}

function getUntranslatedNodes(enObj, targetObj, prefix = "") {
  let items = [];
  for (const [k, v] of Object.entries(enObj)) {
    const currentPath = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string" && v.trim()) {
      if (targetObj[k] === undefined || targetObj[k] === v) {
        items.push({ path: currentPath, text: v, obj: targetObj, key: k });
      }
    } else if (typeof v === "object" && v !== null && !Array.isArray(v)) {
      if (targetObj[k] && typeof targetObj[k] === "object") {
        items = items.concat(getUntranslatedNodes(v, targetObj[k], currentPath));
      }
    }
  }
  return items;
}

async function run() {
  console.log("🚀 Injecting and Translating Sub-Modal Strings across All Locales...");

  const enPath = path.join(LOCALES_DIR, "en.json");
  const enData = JSON.parse(fs.readFileSync(enPath, "utf8"));

  // Merge SUBMODAL_KEYS into en.json
  deepMerge(enData, SUBMODAL_KEYS);
  fs.writeFileSync(enPath, JSON.stringify(enData, null, 2) + "\n", "utf8");
  console.log("✅ Updated en.json with sub-modal keys.");

  for (const lang of LANGS) {
    const locPath = path.join(LOCALES_DIR, `${lang}.json`);
    const locData = JSON.parse(fs.readFileSync(locPath, "utf8"));

    // Ensure structure exists
    deepMerge(locData, JSON.parse(JSON.stringify(SUBMODAL_KEYS)));

    const untranslated = getUntranslatedNodes(SUBMODAL_KEYS, locData);
    if (untranslated.length > 0) {
      console.log(`Translating ${untranslated.length} sub-modal keys for ${lang.toUpperCase()}...`);
      const BATCH_SIZE = 25;
      for (let i = 0; i < untranslated.length; i += BATCH_SIZE) {
        const chunk = untranslated.slice(i, i + BATCH_SIZE);
        const texts = chunk.map((item) => item.text);
        const translated = await translateBatch(texts, lang);
        for (let j = 0; j < chunk.length; j++) {
          if (translated[j] && translated[j] !== chunk[j].text) {
            chunk[j].obj[chunk[j].key] = translated[j];
          }
        }
        await sleep(100);
      }
    }

    fs.writeFileSync(locPath, JSON.stringify(locData, null, 2) + "\n", "utf8");
    console.log(`💾 Saved ${lang}.json successfully.`);
  }

  console.log("\n🎉 ALL SUB-MODAL KEYS FULLY INJECTED & TRANSLATED ACROSS ALL LOCALES!");
}

run().catch(console.error);
