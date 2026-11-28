import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP = path.join(__dirname, "../app");

const ROUTES = [
  "routes/app._index.tsx",
  "routes/app.sections.tsx",
  "routes/app.homepage-templates.tsx",
  "routes/app.billing.tsx",
  "routes/app.conversion-blocks.tsx",
  "routes/app.grow.tsx",
  "routes/app.help.tsx",
  "routes/app.ai-studio.tsx",
  "routes/app.instagram.tsx",
  "components/Chatbot.tsx",
];

const RE = /(?:title|label|placeholder|heading|content|showToast\()\s*[=({]\s*["']([A-Z][^"']{8,})["']/g;
const JSX_RE = />\s*([A-Z][A-Za-z ,!?.'\-→|&]{10,})\s*</g;

for (const rel of ROUTES) {
  const file = path.join(APP, rel);
  const content = fs.readFileSync(file, "utf8");
  const hasI18n = content.includes("useTranslation");
  const hardcoded = new Set();
  let m;
  while ((m = RE.exec(content))) hardcoded.add(m[1].slice(0, 60));
  while ((m = JSX_RE.exec(content))) {
    if (!m[1].includes("{") && !m[1].includes("t(")) hardcoded.add(m[1].slice(0, 60));
  }
  console.log(`\n${rel} | useTranslation=${hasI18n} | hardcoded~${hardcoded.size}`);
  [...hardcoded].slice(0, 8).forEach((s) => console.log("  -", s));
}
