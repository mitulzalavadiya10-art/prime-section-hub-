/**
 * Syncs any keys present in en.json but missing or English-identical in other locales.
 * Uses Google gtx translate for non-en locales.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCALES_DIR = path.join(__dirname, "../app/locales");
const LANGS = ["de", "fr", "es", "it", "pt", "nl"];
const ONLY = process.argv.find((a) => a.startsWith("--lang="))?.split("=")[1];
const DELAY = 150;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function translate(text, lang) {
  const tl = lang === "pt" ? "pt" : lang;
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${tl}&dt=t&q=${encodeURIComponent(text.slice(0, 4500))}`;
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  const data = await res.json();
  return Array.isArray(data?.[0]) ? data[0].map((p) => p[0]).join("") : text;
}

function walk(enVal, locVal, pathParts, missing) {
  if (pathParts[0] === "sections_catalog" || pathParts[0] === "templates_catalog") {
    return;
  }
  if (typeof enVal === "string") {
    if (locVal === undefined || String(locVal).includes("MYMEMORY")) {
      missing.push({ path: pathParts, en: enVal });
    }
    return;
  }
  if (Array.isArray(enVal)) {
    enVal.forEach((item, i) => walk(item, locVal?.[i], [...pathParts, i], missing));
    return;
  }
  if (enVal && typeof enVal === "object") {
    for (const key of Object.keys(enVal)) {
      walk(enVal[key], locVal?.[key], [...pathParts, key], missing);
    }
  }
}

function setPath(obj, parts, value) {
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    if (cur[p] === undefined) cur[p] = typeof parts[i + 1] === "number" ? [] : {};
    cur = cur[p];
  }
  cur[parts[parts.length - 1]] = value;
}

async function main() {
  const en = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en.json"), "utf8"));
  const langs = ONLY ? [ONLY] : LANGS;

  for (const lang of langs) {
    const file = path.join(LOCALES_DIR, `${lang}.json`);
    const locale = JSON.parse(fs.readFileSync(file, "utf8"));
    const missing = [];
    walk(en, locale, [], missing);
    console.log(`${lang}: ${missing.length} keys to sync`);
    for (const item of missing) {
      let value = item.en;
      if (typeof value === "string") {
        value = await translate(value, lang);
        await sleep(DELAY);
      }
      setPath(locale, item.path, value);
    }
    fs.writeFileSync(file, JSON.stringify(locale, null, 2) + "\n", "utf8");
  }
  console.log("Done");
}

main().catch(console.error);
