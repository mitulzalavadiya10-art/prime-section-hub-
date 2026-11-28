/**
 * Restores any locale values corrupted by MyMemory API limit warnings from en.json baseline.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCALES_DIR = path.join(__dirname, "../app/locales");
const LANGS = ["de", "fr", "es", "it", "pt", "nl"];

const en = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en.json"), "utf8"));

function isCorrupt(value) {
  return typeof value === "string" && value.includes("MYMEMORY WARNING");
}

function restoreFromEn(target, source, path = "") {
  let fixed = 0;
  if (typeof source === "string") {
    if (isCorrupt(target)) {
      return { value: source, fixed: 1 };
    }
    return { value: target, fixed: 0 };
  }
  if (Array.isArray(source)) {
    const result = [];
    for (let i = 0; i < source.length; i++) {
      const tVal = Array.isArray(target) ? target[i] : undefined;
      const sVal = source[i];
      if (typeof sVal === "object" && sVal !== null) {
        const restored = restoreFromEn(tVal ?? {}, sVal, `${path}[${i}]`);
        result.push(restored.value);
        fixed += restored.fixed;
      } else if (isCorrupt(tVal)) {
        result.push(sVal);
        fixed++;
      } else {
        result.push(tVal ?? sVal);
      }
    }
    return { value: result, fixed };
  }
  if (source && typeof source === "object") {
    const result = { ...(target && typeof target === "object" ? target : {}) };
    for (const key of Object.keys(source)) {
      const restored = restoreFromEn(result[key], source[key], `${path}.${key}`);
      result[key] = restored.value;
      fixed += restored.fixed;
    }
    return { value: result, fixed };
  }
  return { value: target, fixed: 0 };
}

for (const lang of LANGS) {
  const filePath = path.join(LOCALES_DIR, `${lang}.json`);
  const locale = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const { value, fixed } = restoreFromEn(locale, en);
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2) + "\n", "utf8");
  console.log(`${lang}.json: restored ${fixed} corrupted values from en baseline`);
}

console.log("Done.");
