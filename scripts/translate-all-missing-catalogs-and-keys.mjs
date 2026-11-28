import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const LOCALES_DIR = path.join(ROOT, "app/locales");
const SECTIONS_TS = path.join(ROOT, "app/data/sections.ts");
const TEMPLATES_TS = path.join(ROOT, "app/data/templatesData.ts");

const LANGS = ["es", "de", "fr", "it", "pt", "nl"];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// Translate a batch of texts using GTX with ||| delimiter
async function translateBatch(texts, targetLang, retries = 3) {
  if (!texts || texts.length === 0) return [];
  const delimiter = " ||| ";
  const queryStr = texts.join(delimiter);

  // If payload is too large (>4000 chars), split in half recursively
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

  // Fallback: translate one by one if batch splitting failed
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

function parseSections(content) {
  const sections = [];
  const blockRe = /\{\s*\n\s*id:\s*"([^"]+)"([\s\S]*?)\n\s*\},?\s*\n/g;
  let blockMatch;
  while ((blockMatch = blockRe.exec(content)) !== null) {
    const id = blockMatch[1];
    const block = blockMatch[2];
    const nameMatch = block.match(/name:\s*"((?:[^"\\]|\\.)*)"/);
    const descMatch = block.match(/description:\s*"((?:[^"\\]|\\.)*)"/);
    if (nameMatch && descMatch) {
      sections.push({
        id,
        name: nameMatch[1].replace(/\\"/g, '"'),
        description: descMatch[1].replace(/\\"/g, '"'),
      });
    }
  }
  return sections;
}

// Helper to recursively copy missing keys from en into target locale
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

// Collect all strings in object that match english values and need translation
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

async function run() {
  console.log("🚀 Starting Full 100% Locale & Catalog Auto-Translation Master Script...");

  const enLocale = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en.json"), "utf8"));
  const sectionsContent = fs.readFileSync(SECTIONS_TS, "utf8");
  const parsedSections = parseSections(sectionsContent);
  const templatesMod = await import(pathToFileURL(TEMPLATES_TS).href);
  const categories = templatesMod.TEMPLATE_CATEGORIES;

  for (const lang of LANGS) {
    console.log(`\n========================================`);
    console.log(` 🌍 Processing Language: ${lang.toUpperCase()}`);
    console.log(`========================================`);

    const localePath = path.join(LOCALES_DIR, `${lang}.json`);
    const localeData = JSON.parse(fs.readFileSync(localePath, "utf8"));

    // 1. Sync missing structural keys from en.json first
    const addedCount = syncMissingKeys(enLocale, localeData);
    console.log(`Synced ${addedCount} missing keys from en.json into ${lang}.json`);

    // 2. Translate Missing Core UI Keys
    const untranslatedCore = getUntranslatedCoreKeys(enLocale, localeData);
    if (untranslatedCore.length > 0) {
      console.log(`Found ${untranslatedCore.length} core UI strings needing translation in ${lang.toUpperCase()}...`);
      const BATCH_SIZE = 25;
      for (let i = 0; i < untranslatedCore.length; i += BATCH_SIZE) {
        const chunk = untranslatedCore.slice(i, i + BATCH_SIZE);
        const texts = chunk.map((item) => item.text);
        const translated = await translateBatch(texts, lang);
        for (let j = 0; j < chunk.length; j++) {
          if (translated[j] && translated[j] !== chunk[j].text) {
            chunk[j].obj[chunk[j].key] = translated[j];
          }
        }
        await sleep(150);
      }
      console.log(`✅ Core UI strings translated for ${lang.toUpperCase()}.`);
    }

    // 3. Translate Sections Catalog
    localeData.sections_catalog = localeData.sections_catalog || {};
    const sectionItemsToTranslate = [];

    for (const sec of parsedSections) {
      const existing = localeData.sections_catalog[sec.id];
      const enName = sec.name;
      const enDesc = sec.description;

      const needsName = !existing?.name || existing.name === enName;
      const needsDesc = !existing?.description || existing.description === enDesc || existing.description.startsWith("A custom ");

      if (needsName || needsDesc) {
        sectionItemsToTranslate.push({
          id: sec.id,
          enName,
          enDesc,
          needsName,
          needsDesc,
        });
      }
    }

    if (sectionItemsToTranslate.length > 0) {
      console.log(`Translating ${sectionItemsToTranslate.length} section catalog entries for ${lang.toUpperCase()}...`);
      const BATCH_SIZE = 15;
      for (let i = 0; i < sectionItemsToTranslate.length; i += BATCH_SIZE) {
        const batch = sectionItemsToTranslate.slice(i, i + BATCH_SIZE);
        const toTranslate = [];
        for (const item of batch) {
          if (item.needsName) toTranslate.push(item.enName);
          if (item.needsDesc) toTranslate.push(item.enDesc);
        }

        const translated = await translateBatch(toTranslate, lang);
        let ptr = 0;
        for (const item of batch) {
          localeData.sections_catalog[item.id] = localeData.sections_catalog[item.id] || {};
          if (item.needsName) {
            localeData.sections_catalog[item.id].name = translated[ptr] || item.enName;
            ptr++;
          }
          if (item.needsDesc) {
            localeData.sections_catalog[item.id].description = translated[ptr] || item.enDesc;
            ptr++;
          }
        }
        process.stdout.write(`\rSections (${lang.toUpperCase()}): ${Math.min(i + BATCH_SIZE, sectionItemsToTranslate.length)}/${sectionItemsToTranslate.length} translated`);
        await sleep(150);
      }
      console.log(`\n✅ Sections catalog complete for ${lang.toUpperCase()} (${Object.keys(localeData.sections_catalog).length}/126 sections).`);
    } else {
      console.log(`✅ Sections catalog already 100% translated for ${lang.toUpperCase()}.`);
    }

    // 4. Translate Templates Catalog
    localeData.templates_catalog = localeData.templates_catalog || { categories: {}, variants: {} };
    localeData.templates_catalog.categories = localeData.templates_catalog.categories || {};
    localeData.templates_catalog.variants = localeData.templates_catalog.variants || {};

    const templateTextsToTranslate = [];
    const templateRefMap = [];

    for (const cat of categories) {
      const existingCat = localeData.templates_catalog.categories[cat.id];
      if (!existingCat?.name || existingCat.name === cat.name) {
        templateTextsToTranslate.push(cat.name);
        templateRefMap.push({ type: "cat", id: cat.id, field: "name", fallback: cat.name });
      }
      if (!existingCat?.description || existingCat.description === cat.description) {
        templateTextsToTranslate.push(cat.description);
        templateRefMap.push({ type: "cat", id: cat.id, field: "description", fallback: cat.description });
      }

      for (const v of cat.variants || []) {
        const existingVar = localeData.templates_catalog.variants[v.id];
        if (!existingVar?.name || existingVar.name === v.name) {
          templateTextsToTranslate.push(v.name);
          templateRefMap.push({ type: "var", id: v.id, field: "name", fallback: v.name, badge: v.badge, ribbonBadge: v.ribbonBadge });
        }
        if (!existingVar?.description || existingVar.description === v.description) {
          templateTextsToTranslate.push(v.description);
          templateRefMap.push({ type: "var", id: v.id, field: "description", fallback: v.description, badge: v.badge, ribbonBadge: v.ribbonBadge });
        }
        if (v.headerFooterNotice && (!existingVar?.headerFooterNotice || existingVar.headerFooterNotice === v.headerFooterNotice)) {
          templateTextsToTranslate.push(v.headerFooterNotice);
          templateRefMap.push({ type: "var", id: v.id, field: "headerFooterNotice", fallback: v.headerFooterNotice, badge: v.badge, ribbonBadge: v.ribbonBadge });
        }
      }
    }

    if (templateTextsToTranslate.length > 0) {
      console.log(`Translating ${templateTextsToTranslate.length} template catalog strings for ${lang.toUpperCase()}...`);
      const translatedTmpl = await translateBatch(templateTextsToTranslate, lang);
      for (let i = 0; i < templateRefMap.length; i++) {
        const ref = templateRefMap[i];
        const val = translatedTmpl[i] || ref.fallback;
        if (ref.type === "cat") {
          localeData.templates_catalog.categories[ref.id] = localeData.templates_catalog.categories[ref.id] || {};
          localeData.templates_catalog.categories[ref.id][ref.field] = val;
        } else if (ref.type === "var") {
          localeData.templates_catalog.variants[ref.id] = localeData.templates_catalog.variants[ref.id] || {};
          localeData.templates_catalog.variants[ref.id][ref.field] = val;
          if (ref.badge) localeData.templates_catalog.variants[ref.id].badge = ref.badge;
          if (ref.ribbonBadge) localeData.templates_catalog.variants[ref.id].ribbonBadge = ref.ribbonBadge;
        }
      }
      console.log(`✅ Templates catalog complete for ${lang.toUpperCase()}.`);
    } else {
      console.log(`✅ Templates catalog already 100% translated for ${lang.toUpperCase()}.`);
    }

    // Save final updated json file
    fs.writeFileSync(localePath, JSON.stringify(localeData, null, 2) + "\n", "utf8");
    console.log(`💾 Saved updated ${lang}.json successfully.`);
  }

  console.log("\n🎉 ALL 6 NON-ENGLISH LOCALES FULLY TRANSLATED & SAVED TO DISK!");
}

run().catch((err) => {
  console.error("Master translation error:", err);
});
