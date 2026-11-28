/**
 * Syncs section catalog translations from sections.ts into all locale JSON files.
 * Run: node scripts/sync-section-catalog.mjs
 * Optional: node scripts/sync-section-catalog.mjs --translate (uses MyMemory API for non-en locales)
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const SECTIONS_TS = path.join(ROOT, "app/data/sections.ts");
const LOCALES_DIR = path.join(ROOT, "app/locales");

const LANGS = ["en", "de", "fr", "es", "it", "pt", "nl"];
const TRANSLATE = process.argv.includes("--translate");
const ONLY_LANG = process.argv.find((a) => a.startsWith("--lang="))?.split("=")[1];
const DELAY_MS = 200;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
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

async function translateText(text, targetLang) {
  if (targetLang === "en" || !text.trim()) return text;
  const tl = targetLang === "pt" ? "pt" : targetLang;
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${tl}&dt=t&q=${encodeURIComponent(text.slice(0, 4500))}`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    const data = await res.json();
    const translated = Array.isArray(data?.[0]) ? data[0].map((p) => p[0]).join("") : null;
    if (translated && !translated.includes("MYMEMORY")) return translated;
  } catch (e) {
    console.warn(`  translate failed (${targetLang}):`, e.message);
  }
  return text;
}

async function buildCatalog(sections, lang) {
  const catalog = {};
  for (const sec of sections) {
    let name = sec.name;
    let description = sec.description;
    if (lang !== "en" && TRANSLATE) {
      name = await translateText(name, lang);
      await sleep(DELAY_MS);
      description = await translateText(description, lang);
      await sleep(DELAY_MS);
      process.stdout.write(".");
    } else if (lang !== "en" && !TRANSLATE) {
      // Keep existing translation if present
    }
    catalog[sec.id] = { name, description };
  }
  return catalog;
}

async function main() {
  const content = fs.readFileSync(SECTIONS_TS, "utf8");
  const sections = parseSections(content);
  console.log(`Parsed ${sections.length} sections from sections.ts`);

  const langs = ONLY_LANG ? [ONLY_LANG] : LANGS;
  for (const lang of langs) {
    const filePath = path.join(LOCALES_DIR, `${lang}.json`);
    const locale = JSON.parse(fs.readFileSync(filePath, "utf8"));
    const existing = locale.sections_catalog || {};

    if (lang === "en") {
      locale.sections_catalog = {};
      for (const sec of sections) {
        locale.sections_catalog[sec.id] = { name: sec.name, description: sec.description };
      }
    } else if (TRANSLATE) {
      console.log(`\nTranslating catalog to ${lang}...`);
      locale.sections_catalog = {};
      for (const sec of sections) {
        const prev = existing[sec.id];
        if (prev?.name && prev?.description && prev.name !== sec.name) {
          locale.sections_catalog[sec.id] = prev;
        } else {
          const name = await translateText(sec.name, lang);
          await sleep(DELAY_MS);
          const description = await translateText(sec.description, lang);
          await sleep(DELAY_MS);
          locale.sections_catalog[sec.id] = { name, description };
          process.stdout.write(".");
        }
      }
      console.log();
    } else {
      locale.sections_catalog = locale.sections_catalog || {};
      for (const sec of sections) {
        if (!locale.sections_catalog[sec.id]) {
          locale.sections_catalog[sec.id] = { name: sec.name, description: sec.description };
        } else {
          locale.sections_catalog[sec.id] = {
            name: locale.sections_catalog[sec.id].name || sec.name,
            description: locale.sections_catalog[sec.id].description || sec.description,
          };
        }
      }
    }

    fs.writeFileSync(filePath, JSON.stringify(locale, null, 2) + "\n", "utf8");
    console.log(`Updated ${lang}.json (${Object.keys(locale.sections_catalog).length} sections)`);
  }
}

main().catch(console.error);
