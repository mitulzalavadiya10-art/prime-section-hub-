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

function syncMissingKeys(enObj, targetObj) {
  let count = 0;
  for (const [k, v] of Object.entries(enObj)) {
    if (k === "sections_catalog" || k === "templates_catalog") continue;
    if (targetObj[k] === undefined) {
      targetObj[k] = JSON.parse(JSON.stringify(v));
      count++;
    } else if (typeof v === "object" && v !== null && !Array.isArray(v)) {
      count += syncMissingKeys(v, targetObj[k]);
    }
  }
  return count;
}

function getUntranslatedCoreKeys(enObj, targetObj, pathPrefix = "") {
  let items = [];
  for (const [k, v] of Object.entries(enObj)) {
    if (k === "sections_catalog" || k === "templates_catalog") continue;
    const currentPath = pathPrefix ? `${pathPrefix}.${k}` : k;
    if (typeof v === "string" && v.trim()) {
      if (targetObj[k] === undefined || targetObj[k] === v) {
        items.push({ path: currentPath, text: v, obj: targetObj, key: k });
      }
    } else if (typeof v === "object" && v !== null && !Array.isArray(v)) {
      if (targetObj[k] && typeof targetObj[k] === "object") {
        items = items.concat(getUntranslatedCoreKeys(v, targetObj[k], currentPath));
      }
    }
  }
  return items;
}

const BADGE_MAP = {
  es: { Free: "Gratis", NEW: "NUEVO", HOT: "POPULAR" },
  de: { Free: "Kostenlos", NEW: "NEU", HOT: "BELIEBT" },
  fr: { Free: "Gratuit", NEW: "NOUVEAU", HOT: "POPULAIRE" },
  it: { Free: "Gratuito", NEW: "NUOVO", HOT: "POPOLARE" },
  pt: { Free: "Grátis", NEW: "NOVO", HOT: "POPULAR" },
  nl: { Free: "Gratis", NEW: "NIEUW", HOT: "POPULAIR" },
};

async function run() {
  console.log("🚀 Starting Phase 1 — Missing Keys & Template Badges Sync...");
  const enPath = path.join(LOCALES_DIR, "en.json");
  const enLocale = JSON.parse(fs.readFileSync(enPath, "utf8"));

  for (const lang of LANGS) {
    console.log(`\n--- Processing ${lang.toUpperCase()} ---`);
    const locPath = path.join(LOCALES_DIR, `${lang}.json`);
    const locData = JSON.parse(fs.readFileSync(locPath, "utf8"));

    // 1. Sync missing keys from en.json
    const synced = syncMissingKeys(enLocale, locData);
    console.log(`Synced ${synced} missing keys into ${lang}.json`);

    // 2. Translate any core keys equal to EN
    const untranslated = getUntranslatedCoreKeys(enLocale, locData);
    if (untranslated.length > 0) {
      console.log(`Translating ${untranslated.length} missing/untranslated keys for ${lang.toUpperCase()}...`);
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

    // 3. Localize template badges (Free / NEW / HOT)
    const badges = BADGE_MAP[lang] || {};
    if (locData.templates_catalog?.variants) {
      for (const [vId, vObj] of Object.entries(locData.templates_catalog.variants)) {
        if (vObj.badge && badges[vObj.badge]) {
          vObj.badge = badges[vObj.badge];
        }
        if (vObj.ribbonBadge && badges[vObj.ribbonBadge]) {
          vObj.ribbonBadge = badges[vObj.ribbonBadge];
        }
      }
      console.log(`Localized template badges for ${lang.toUpperCase()}.`);
    }

    fs.writeFileSync(locPath, JSON.stringify(locData, null, 2) + "\n", "utf8");
    console.log(`💾 Saved ${lang}.json successfully.`);
  }

  console.log("\n🎉 Phase 1 Complete: All missing keys & template badges synced across 7 languages!");
}

run().catch(console.error);
