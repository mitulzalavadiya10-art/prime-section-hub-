/**
 * Syncs homepage template catalog from templatesData.ts into all locale JSON files.
 * Run: node scripts/sync-template-catalog.mjs --translate --lang=es
 */
import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const LOCALES_DIR = path.join(ROOT, "app/locales");
const LANGS = ["en", "de", "fr", "es", "it", "pt", "nl"];
const TRANSLATE = process.argv.includes("--translate");
const ONLY_LANG = process.argv.find((a) => a.startsWith("--lang="))?.split("=")[1];
const DELAY_MS = 250;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function translateText(text, targetLang, retries = 3) {
  if (targetLang === "en" || !text?.trim()) return text;
  const tl = targetLang === "pt" ? "pt" : targetLang;
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${tl}&dt=t&q=${encodeURIComponent(text.slice(0, 4500))}`;
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      const raw = await res.text();
      if (raw.startsWith("<")) {
        await sleep(1000 * (i + 1));
        continue;
      }
      const data = JSON.parse(raw);
      const translated = Array.isArray(data?.[0]) ? data[0].map((p) => p[0]).join("") : null;
      if (translated) return translated;
    } catch {
      await sleep(1000 * (i + 1));
    }
  }
  return text;
}

async function buildCatalog(categories, lang) {
  const catalog = { categories: {}, variants: {} };
  for (const cat of categories) {
    let name = cat.name;
    let description = cat.description;
    if (lang !== "en" && TRANSLATE) {
      name = await translateText(name, lang);
      await sleep(DELAY_MS);
      description = await translateText(description, lang);
      await sleep(DELAY_MS);
      process.stdout.write(".");
    }
    catalog.categories[cat.id] = { name, description };
    for (const variant of cat.variants || []) {
      let vName = variant.name;
      let vDesc = variant.description;
      let notice = variant.headerFooterNotice;
      if (lang !== "en" && TRANSLATE) {
        vName = await translateText(vName, lang);
        await sleep(DELAY_MS);
        vDesc = await translateText(vDesc, lang);
        await sleep(DELAY_MS);
        if (notice) {
          notice = await translateText(notice, lang);
          await sleep(DELAY_MS);
        }
        process.stdout.write(".");
      }
      catalog.variants[variant.id] = {
        name: vName,
        description: vDesc,
        badge: variant.badge,
        ribbonBadge: variant.ribbonBadge,
        headerFooterNotice: notice,
      };
    }
  }
  return catalog;
}

async function main() {
  const mod = await import(pathToFileURL(path.join(ROOT, "app/data/templatesData.ts")).href);
  const categories = mod.TEMPLATE_CATEGORIES;
  console.log(`Loaded ${categories.length} template categories`);

  const langs = ONLY_LANG ? [ONLY_LANG] : LANGS;
  for (const lang of langs) {
    const filePath = path.join(LOCALES_DIR, `${lang}.json`);
    const locale = JSON.parse(fs.readFileSync(filePath, "utf8"));
    const FORCE = process.argv.includes("--force");
    if (!FORCE && lang !== "en" && !TRANSLATE && locale.templates_catalog?.categories?.jewelry) {
      console.log(`Skip ${lang} — catalog exists (use --force to rebuild)`);
      continue;
    }
    console.log(`\nBuilding templates_catalog for ${lang}...`);
    locale.templates_catalog = await buildCatalog(categories, lang);
    fs.writeFileSync(filePath, JSON.stringify(locale, null, 2) + "\n", "utf8");
    console.log(`\nUpdated ${lang}.json (${Object.keys(locale.templates_catalog.variants).length} variants)`);
  }
}

main().catch(console.error);
