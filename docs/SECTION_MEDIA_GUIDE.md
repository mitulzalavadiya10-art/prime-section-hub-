# 📘 Section & Media Asset Architecture Guide — Prime Section Hub

This guide details the complete architecture, CDN media delivery pipeline, and step-by-step developer workflow for adding new theme sections and managing preview media (images, GIFs, MP4 videos) in **Prime Section Hub**.

---

## 📑 Table of Contents
1. [Core Architecture & Design Principles](#1-core-architecture--design-principles)
2. [Media Asset Map & Usage Across App](#2-media-asset-map--usage-across-app)
3. [Developer Workflow: Adding a New Section](#3-developer-workflow-adding-a-new-section)
4. [Shopify Theme Editor & Liquid Schema Rules](#4-shopify-theme-editor--liquid-schema-rules)
5. [Production Build & PM2 Protection System](#5-production-build--pm2-protection-system)
6. [Command & Verification Cheat Sheet](#6-command--verification-cheat-sheet)

---

## 1. Core Architecture & Design Principles

### 🌐 Centralized External CDN
All section preview images, GIFs, and MP4 videos are served directly from an external CDN:
`/section-previews/<section-id>/<filename>`

### ⚙️ Environment Configuration (`.env`)
The base CDN URL is defined in `.env`:
```env
SECTION_CDN_BASE_URL="/section-previews"
VITE_SECTION_CDN_URL="/section-previews"
```

### 📦 Central CDN Constant Module (`app/constants/cdn.ts`)
```ts
export const CDN_BASE_URL =
  (typeof process !== "undefined" && process.env?.SECTION_CDN_BASE_URL) ||
  (typeof process !== "undefined" && process.env?.VITE_SECTION_CDN_URL) ||
  (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_SECTION_CDN_URL) ||
  "/section-previews";

export const CDN = CDN_BASE_URL;
```

### ⚡ Vite Build Injection (`vite.config.ts`)
Vite embeds `SECTION_CDN_BASE_URL` into production client & server bundles at compile time via the `define` block, ensuring 0 runtime lookup overhead.

---

## 2. Media Asset Map & Usage Across App

| App Location | File | Media Resolution Strategy |
| :--- | :--- | :--- |
| **Section Library Grid** | `app/routes/app.sections.tsx` | Uses `SECTION_PREVIEW_ASSETS[section.id]` or `section.previewImage` |
| **Section Modal Preview** | `app/routes/app.sections.tsx` (`SectionPreviewModal`) | Uses `SECTION_PREVIEW_ASSETS[section.id]` fallback `${CDN}/${section.id}/${section.id}.png` |
| **Section Catalog Objects** | `app/data/sections.ts` | `` previewImage: `${CDN_BASE_URL}/<section-id>/<filename>` `` |
| **Homepage Templates** | `app/data/templatesData.ts` | `const P = CDN_BASE_URL;` template preview images/GIFs |
| **Help & Growth Tabs** | `app.help.tsx`, `app.grow.tsx` | Imports `CDN` from `~/constants/cdn` for feature walkthrough cards |
| **App Core UI Icons** | `app/assets/images/` | Imported directly as Vite bundled SVG/PNG assets (bookmark, lock, star, check) |

---

## 3. Developer Workflow: Adding a New Section

Follow these exact steps whenever you build or add a new theme section to the project:

### Step 1: Create Liquid Section File
Create the Liquid file inside `sections/<section-id>/<section-id>.liquid`.

### Step 2: Upload Preview Media to CDN
Upload the preview image (`.png`/`.jpg`), animated `.gif`, or `.mp4` video to the CDN subfolder:
`/section-previews/<section-id>/<filename>`

> ⚠️ **DEVELOPER RULE**: Always ask the user/merchant for explicit confirmation before assigning default preset images or preview links!

### Step 3: Add Section Definition in `app/data/sections.ts`
Import `CDN_BASE_URL` from `../constants/cdn` and add the section object:
```ts
{
  id: "my-new-section",
  name: "My New Section Name",
  description: "High-converting section description...",
  category: "features",
  price: 0,
  tier: "free",
  tags: ["new", "features", "free"],
  liquidFile: "my-new-section.liquid",
  previewImage: `${CDN_BASE_URL}/my-new-section/my-new-section-preview.png`,
}
```

### Step 4: Add Modal Mapping in `app/routes/app.sections.tsx`
Add entry to `SECTION_PREVIEW_ASSETS`:
```ts
const SECTION_PREVIEW_ASSETS: Record<string, string> = {
  // ...
  "my-new-section": `${P}/my-new-section/my-new-section-preview.png`,
};
```

---

## 4. Shopify Theme Editor & Liquid Schema Rules

- **Unassigned Image Settings**: In section Liquid `{% schema %}`, keep `image_picker` settings blank/unassigned by default:
  ```json
  {
    "type": "image_picker",
    "id": "image",
    "label": "Image"
  }
  ```
  *(Do NOT set preset default image URLs in Liquid schema settings so merchants upload their own store assets in Shopify Theme Editor).*

---

## 5. Production Build & PM2 Protection System

### 🚀 Optimized Production Package (`scripts/full-build.mjs`)
- Runs `compile-sections` & `react-router build`.
- Bundles clean output into `deploy-package/`.
- Automatically strips local `section-previews` folder, reducing deployment size from **2.5 GB to ~9 MB**.

### 🛡️ Fast Static Asset 404 Guard (`app/entry.server.tsx`)
Intercepts any missing static asset extension request (`.png`, `.jpg`, `.gif`, `.mp4`, `.svg`) at the server entry point and returns an instant `404 text/plain` response. This prevents React Router SSR from attempting to render HTML for media files, keeping Node CPU/memory minimal and protecting PM2 from crashing.

---

## 6. Command & Verification Cheat Sheet

```bash
# 1. Check TypeScript types for 0 errors
npx tsc --noEmit

# 2. Test live HTTP 200 responses for all CDN media URLs
node scratch/verify_all_cdn_assets_http.mjs

# 3. Compile full optimized production build package (~9 MB)
npm run full-build

# 4. Production Server PM2 Commands (run on server after unzip)
pm2 flush 16
pm2 restart 16
pm2 logs 16
```
