import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const LOCALES_DIR = path.join(ROOT, "app/locales");
const SECTIONS_TS = path.join(ROOT, "app/data/sections.ts");
const TEMPLATES_TS = path.join(ROOT, "app/data/templatesData.ts");

const LANGS = ["es", "fr", "nl", "de", "it", "pt"];
const TARGET_LANG = process.argv.find((a) => a.startsWith("--lang="))?.split("=")[1];
const TARGET_LANGS = TARGET_LANG ? [TARGET_LANG] : LANGS;

const DELAY_MS = 150;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function translateText(text, targetLang, retries = 3) {
  if (!text || targetLang === "en") return text;
  const str = String(text).trim();
  if (!str) return text;

  const tl = targetLang === "pt" ? "pt" : targetLang;
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${tl}&dt=t&q=${encodeURIComponent(str.slice(0, 4500))}`;

  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!res.ok) {
        await sleep(500 * (i + 1));
        continue;
      }
      const raw = await res.text();
      if (raw.startsWith("<")) {
        await sleep(500 * (i + 1));
        continue;
      }
      const data = JSON.parse(raw);
      const translated = Array.isArray(data?.[0]) ? data[0].map((p) => p[0]).join("") : null;
      if (translated && !translated.includes("MYMEMORY")) return translated;
    } catch {
      await sleep(500 * (i + 1));
    }
  }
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

async function run() {
  const enLocale = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en.json"), "utf8"));
  const sectionsContent = fs.readFileSync(SECTIONS_TS, "utf8");
  const parsedSections = parseSections(sectionsContent);

  const templatesMod = await import(pathToFileURL(TEMPLATES_TS).href);
  const categories = templatesMod.TEMPLATE_CATEGORIES;

  console.log(`Starting Translation for languages: ${TARGET_LANGS.join(", ")}`);
  console.log(`Total sections: ${parsedSections.length}, Total template categories: ${categories.length}`);

  for (const lang of TARGET_LANGS) {
    console.log(`\n========================================`);
    console.log(` Processing Language: ${lang.toUpperCase()}`);
    console.log(`========================================`);

    const localePath = path.join(LOCALES_DIR, `${lang}.json`);
    const localeData = JSON.parse(fs.readFileSync(localePath, "utf8"));

    // 1. Translate Sections Catalog
    localeData.sections_catalog = localeData.sections_catalog || {};
    let translatedSecs = 0;

    for (let i = 0; i < parsedSections.length; i++) {
      const sec = parsedSections[i];
      const existing = localeData.sections_catalog[sec.id];

      // Check if already translated (description differs from English)
      const enDesc = enLocale.sections_catalog?.[sec.id]?.description || sec.description;
      const isAlreadyTranslated = existing?.description && existing.description !== enDesc && !existing.description.startsWith("A custom ");

      if (isAlreadyTranslated) {
        continue;
      }

      const translatedName = await translateText(sec.name, lang);
      await sleep(DELAY_MS);
      const translatedDesc = await translateText(sec.description, lang);
      await sleep(DELAY_MS);

      localeData.sections_catalog[sec.id] = {
        name: translatedName,
        description: translatedDesc,
      };
      translatedSecs++;
      process.stdout.write(`\rSections (${lang}): ${i + 1}/${parsedSections.length} [Translated new: ${translatedSecs}]`);
    }
    console.log(`\n✅ Sections catalog finished for ${lang}.`);

    // 2. Translate Templates Catalog
    localeData.templates_catalog = localeData.templates_catalog || { categories: {}, variants: {} };
    localeData.templates_catalog.categories = localeData.templates_catalog.categories || {};
    localeData.templates_catalog.variants = localeData.templates_catalog.variants || {};

    let translatedTmpls = 0;
    for (const cat of categories) {
      const enCat = enLocale.templates_catalog?.categories?.[cat.id] || cat;
      const existingCat = localeData.templates_catalog.categories[cat.id];

      if (!existingCat || existingCat.description === enCat.description) {
        const catName = await translateText(cat.name, lang);
        await sleep(DELAY_MS);
        const catDesc = await translateText(cat.description, lang);
        await sleep(DELAY_MS);

        localeData.templates_catalog.categories[cat.id] = {
          name: catName,
          description: catDesc,
        };
        translatedTmpls++;
      }

      for (const variant of cat.variants || []) {
        const enVar = enLocale.templates_catalog?.variants?.[variant.id] || variant;
        const existingVar = localeData.templates_catalog.variants[variant.id];

        if (!existingVar || existingVar.description === enVar.description) {
          const vName = await translateText(variant.name, lang);
          await sleep(DELAY_MS);
          const vDesc = await translateText(variant.description, lang);
          await sleep(DELAY_MS);
          let notice = variant.headerFooterNotice;
          if (notice) {
            notice = await translateText(notice, lang);
            await sleep(DELAY_MS);
          }

          localeData.templates_catalog.variants[variant.id] = {
            name: vName,
            description: vDesc,
            badge: variant.badge,
            ribbonBadge: variant.ribbonBadge,
            headerFooterNotice: notice,
          };
          translatedTmpls++;
        }
      }
    }
    console.log(`✅ Templates catalog finished for ${lang}.`);

    // Save updated locale file
    fs.writeFileSync(localePath, JSON.stringify(localeData, null, 2) + "\n", "utf8");
    console.log(`💾 Saved updated ${lang}.json`);
  }

  console.log("\n🎉 ALL CATALOG TRANSLATIONS COMPLETED SUCCESSFULLY!");
}

run().catch(console.error);
