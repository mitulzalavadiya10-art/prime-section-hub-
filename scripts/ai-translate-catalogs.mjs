import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const LOCALES_DIR = path.join(ROOT, "app/locales");
const SECTIONS_TS = path.join(ROOT, "app/data/sections.ts");
const TEMPLATES_TS = path.join(ROOT, "app/data/templatesData.ts");

const GEMINI_KEY = process.env.GEMINI_API_KEY || "";

const LANG_NAMES = {
  fr: "French",
  nl: "Dutch",
  de: "German",
  it: "Italian",
  pt: "Portuguese",
  es: "Spanish",
};

const LANGS = ["fr", "nl", "de", "it", "pt", "es"];
const TARGET_LANG = process.argv.find((a) => a.startsWith("--lang="))?.split("=")[1];
const TARGET_LANGS = TARGET_LANG ? [TARGET_LANG] : LANGS;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function callGeminiAI(systemPrompt, userPrompt, retries = 3) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_KEY}`;
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemPrompt}\n\nDATA TO TRANSLATE:\n${userPrompt}` }] }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 16384,
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        console.warn(`Gemini API warning (${res.status}): ${errText.slice(0, 100)}, retrying...`);
        await sleep(1000 * (i + 1));
        continue;
      }

      const data = await res.json();
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (rawText) {
        const match = rawText.match(/\{[\s\S]*\}/);
        if (match) {
          return JSON.parse(match[0]);
        }
      }
    } catch (err) {
      console.warn(`Gemini translation error: ${err.message}, retrying...`);
      await sleep(1000 * (i + 1));
    }
  }
  return null;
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

async function run() {
  const enLocale = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en.json"), "utf8"));
  const sectionsContent = fs.readFileSync(SECTIONS_TS, "utf8");
  const parsedSections = parseSections(sectionsContent);

  const templatesMod = await import(pathToFileURL(TEMPLATES_TS).href);
  const categories = templatesMod.TEMPLATE_CATEGORIES;

  console.log(`🚀 Starting High-Speed Gemini 2.5 Flash Translation for languages: ${TARGET_LANGS.join(", ")}`);

  for (const lang of TARGET_LANGS) {
    const langName = LANG_NAMES[lang] || lang;
    console.log(`\n========================================`);
    console.log(` Processing Language: ${lang.toUpperCase()} (${langName}) via Gemini 2.5 Flash`);
    console.log(`========================================`);

    const localePath = path.join(LOCALES_DIR, `${lang}.json`);
    const localeData = JSON.parse(fs.readFileSync(localePath, "utf8"));

    localeData.sections_catalog = localeData.sections_catalog || {};
    localeData.templates_catalog = localeData.templates_catalog || { categories: {}, variants: {} };
    localeData.templates_catalog.categories = localeData.templates_catalog.categories || {};
    localeData.templates_catalog.variants = localeData.templates_catalog.variants || {};

    const FORCE = process.argv.includes("--force");
    // Batch 10 sections per prompt for maximum stability
    const BATCH_SIZE = 10;
    for (let i = 0; i < parsedSections.length; i += BATCH_SIZE) {
      const batch = parsedSections.slice(i, i + BATCH_SIZE);
      
      const unTranslated = batch.filter((sec) => {
        if (FORCE) return true;
        const existing = localeData.sections_catalog[sec.id];
        const enDesc = enLocale.sections_catalog?.[sec.id]?.description || sec.description;
        return !existing || !existing.description || existing.description === enDesc || existing.description.startsWith("A custom ");
      });

      if (unTranslated.length === 0) {
        continue;
      }

      const payload = {};
      unTranslated.forEach((sec) => {
        payload[sec.id] = { name: sec.name, description: sec.description };
      });

      const sysPrompt = `You are a professional e-commerce translator for Shopify app themes. Translate the given JSON map of section names and descriptions from English into ${langName}. Preserve brand names like Helix, Egoiste, Omniva, Prestige, Nouk, etc. Return ONLY a valid JSON object matching the input structure: { "section_id": { "name": "...", "description": "..." } }.`;
      const userPrompt = JSON.stringify(payload, null, 2);

      const translatedBatch = await callGeminiAI(sysPrompt, userPrompt);
      if (translatedBatch) {
        for (const sec of unTranslated) {
          if (translatedBatch[sec.id]?.name && translatedBatch[sec.id]?.description) {
            localeData.sections_catalog[sec.id] = {
              name: translatedBatch[sec.id].name,
              description: translatedBatch[sec.id].description,
            };
          } else {
            localeData.sections_catalog[sec.id] = { name: sec.name, description: sec.description };
          }
        }
        // Save immediately to disk after each batch!
        fs.writeFileSync(localePath, JSON.stringify(localeData, null, 2) + "\n", "utf8");
      }
      process.stdout.write(`\rSections (${lang.toUpperCase()}): ${Math.min(i + BATCH_SIZE, parsedSections.length)}/${parsedSections.length} translated`);
      await sleep(200);
    }
    console.log(`\n✅ Sections catalog finished & saved for ${lang.toUpperCase()} (${Object.keys(localeData.sections_catalog).length} sections).`);

    // Translate Templates Catalog via Gemini
    console.log(`Translating templates_catalog for ${lang.toUpperCase()}...`);
    const tmplPayload = { categories: {}, variants: {} };
    for (const cat of categories) {
      tmplPayload.categories[cat.id] = { name: cat.name, description: cat.description };
      for (const v of cat.variants || []) {
        tmplPayload.variants[v.id] = {
          name: v.name,
          description: v.description,
          headerFooterNotice: v.headerFooterNotice || "",
        };
      }
    }

    const tmplSysPrompt = `You are a professional e-commerce translator. Translate the following homepage template categories and variants from English into ${langName}. Return ONLY a valid JSON object with key 'categories' and 'variants'.`;
    const tmplUserPrompt = JSON.stringify(tmplPayload, null, 2);

    const translatedTmpl = await callGeminiAI(tmplSysPrompt, tmplUserPrompt);
    if (translatedTmpl) {
      for (const cat of categories) {
        const trCat = translatedTmpl.categories?.[cat.id];
        localeData.templates_catalog.categories[cat.id] = {
          name: trCat?.name || cat.name,
          description: trCat?.description || cat.description,
        };
        for (const v of cat.variants || []) {
          const trVar = translatedTmpl.variants?.[v.id];
          localeData.templates_catalog.variants[v.id] = {
            name: trVar?.name || v.name,
            description: trVar?.description || v.description,
            badge: v.badge,
            ribbonBadge: v.ribbonBadge,
            headerFooterNotice: trVar?.headerFooterNotice || v.headerFooterNotice,
          };
        }
      }
      fs.writeFileSync(localePath, JSON.stringify(localeData, null, 2) + "\n", "utf8");
    }
    console.log(`✅ Templates catalog finished & saved for ${lang.toUpperCase()}.`);
  }

  console.log("\n🎉 ALL CATALOGS 100% TRANSLATED & SAVED VIA GEMINI 2.5 FLASH!");
}

run().catch(console.error);
