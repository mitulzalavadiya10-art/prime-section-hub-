import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCALES_DIR = path.join(__dirname, "../app/locales");
const LANGS = ["en", "es", "de", "fr", "it", "pt", "nl"];

function keys(o, p = "") {
  return Object.entries(o).flatMap(([k, v]) => {
    const pathKey = p ? `${p}.${k}` : k;
    if (typeof v === "string") return [pathKey];
    if (Array.isArray(v))
      return v.flatMap((item, i) =>
        typeof item === "object" && item ? keys(item, `${pathKey}[${i}]`) : []
      );
    if (v && typeof v === "object") return keys(v, pathKey);
    return [];
  });
}

function catalogMatchRatio(catalog, enCatalog, fields = ["name", "description"]) {
  if (!catalog || !enCatalog) return { total: 0, matched: 0, pct: 0 };
  let total = 0;
  let matched = 0;
  for (const id of Object.keys(enCatalog)) {
    for (const field of fields) {
      const ev = enCatalog[id]?.[field];
      if (!ev) continue;
      total++;
      const v = catalog[id]?.[field];
      if (v && v !== ev) matched++;
    }
  }
  return { total, matched, pct: total ? Math.round((matched / total) * 100) : 100 };
}

const en = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en.json"), "utf8"));
const enKeys = keys(en);
const enSections = en.sections_catalog || {};

const enTemplateEntries = {};
for (const [k, v] of Object.entries(en.templates_catalog?.categories || {}))
  enTemplateEntries[`cat_${k}`] = v;
for (const [k, v] of Object.entries(en.templates_catalog?.variants || {}))
  enTemplateEntries[`var_${k}`] = v;

console.log("LANGUAGE MATRIX");
console.log("lang\tcoreKeys\tmissing\tcorrupt\tcorePct\tsectionsPct\ttemplatesPct\tfaqs");

for (const lang of LANGS) {
  const j = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, `${lang}.json`), "utf8"));
  const jKeys = keys(j);
  const missing = enKeys.filter((k) => !jKeys.includes(k)).length;
  const corrupt = JSON.stringify(j).includes("MYMEMORY");
  const sec = catalogMatchRatio(j.sections_catalog, enSections);
  const tc = {};
  for (const [k, v] of Object.entries(j.templates_catalog?.categories || {}))
    tc[`cat_${k}`] = v;
  for (const [k, v] of Object.entries(j.templates_catalog?.variants || {}))
    tc[`var_${k}`] = v;
  let tTotal = 0;
  let tMatched = 0;
  for (const id of Object.keys(enTemplateEntries)) {
    for (const f of ["name", "description", "headerFooterNotice"]) {
      const ev = enTemplateEntries[id]?.[f];
      if (!ev) continue;
      tTotal++;
      const v = tc[id]?.[f];
      if (v && v !== ev) tMatched++;
    }
  }
  const tPct = tTotal ? Math.round((tMatched / tTotal) * 100) : 100;
  const faqCount = j.help?.faq_items?.length || 0;
  const faqFirst = j.help?.faq_items?.[0]?.q || "";
  const faqsOk =
    faqCount >= 20 && (lang === "en" || !faqFirst.startsWith("What is"));
  const corePct = lang === "en" ? 100 : Math.round((jKeys.length / enKeys.length) * 100);
  console.log(
    `${lang}\t${jKeys.length}\t${missing}\t${corrupt}\t${corePct}%\t${sec.pct}%\t${tPct}%\t${faqsOk ? "ok" : "partial"}`
  );
}

console.log("\nSECTION SAMPLES");
for (const lang of LANGS) {
  const j = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, `${lang}.json`), "utf8"));
  console.log(`${lang}: ${j.sections_catalog?.["helix-showcase-carousel"]?.name}`);
}

console.log("\nTEMPLATE SAMPLES");
for (const lang of LANGS) {
  const j = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, `${lang}.json`), "utf8"));
  console.log(
    `${lang}: cat=${j.templates_catalog?.categories?.jewelry?.name?.slice(0, 40)} | var=${j.templates_catalog?.variants?.["jewelry-template-vogue"]?.name?.slice(0, 40)}`
  );
}
