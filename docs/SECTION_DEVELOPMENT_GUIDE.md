# 📘 Section Development Guide — Prime Section Hub
## Complete Reference for Adding New Sections (For Humans & AI Agents)

> **MANDATORY FOR ALL DEVELOPERS & AI AGENTS**: Read this guide before writing or editing any section in this repository. Every section must adhere to the architecture, safety standards, and conventions detailed below.

---

## 📑 Table of Contents
1. [Architecture Overview & Section Lifecycle](#1-architecture-overview--section-lifecycle)
2. [Folder & File Conventions (`sections/<id>/`)](#2-folder--file-conventions)
3. [Liquid Schema & Setting Standards](#3-liquid-schema--setting-standards)
4. [CSS Styling & Theme Isolation Rules](#4-css-styling--theme-isolation-rules)
5. [JavaScript Lifecycle & Shopify Events](#5-javascript-lifecycle--shopify-events)
6. [Media Assets, CDN & Video Performance](#6-media-assets-cdn--video-performance)
7. [Pricing & Tier Rules](#7-pricing--tier-rules)
8. [Step-by-Step: Adding a New Section](#8-step-by-step-adding-a-new-section)
9. [Build, Verification & Deployment](#9-build-verification--deployment)

---

## 1. Architecture Overview & Section Lifecycle

Prime Section Hub is an embedded Shopify app built on:
- **Framework**: React Router v7 (Remix style) + Vite 6 + Node.js
- **Embedded Admin**: Shopify App Bridge + `@shopify/polaris`
- **Storefront Theme Sections**: Native Shopify Liquid sections injected directly into the merchant's theme via the Shopify Theme Assets API (`themes/{id}/assets.json`).

### End-to-End Section Flow:
```
1. Source Section Folder
   sections/<section-id>/
   ├── <section-id>.liquid   (HTML structure + schema)
   ├── <section-id>.css      (Scoped styling)
   └── <section-id>.js       (Interactive logic)
            │
            ▼
2. Compilation Script (scripts/compile-sections.js)
   - Inlines CSS into {%- style -%} tag (sanitizing unsafe global CSS)
   - Inlines JS into <script> tag (before {% schema %})
   - Inlines {%- assign block = section -%} for backward compatibility
   - Sanitizes Liquid schema (lengths, range steps, presets)
   - Generates server-only mapping in app/data/sections.server.ts
            │
            ▼
3. Catalog Metadata (app/data/sections.ts)
   - Registers section id, name, description, category, tags, pricing, and preview image CDN URL.
            │
            ▼
4. Explore & Modal Preview (app/routes/app.sections.tsx)
   - Displays cards with lazy-loaded media (images/videos via IntersectionObserver).
   - Previews in device modal (Desktop / Mobile).
            │
            ▼
5. Merchant Installation ("Add to Theme" / "Try Section")
   - Reads compiled section code from disk or sections.server.ts.
   - Cleans schema using cleanNativeSchema().
   - Uploads via Shopify REST Asset API (PUT /themes/{themeId}/assets.json?asset[key]=sections/<id>.liquid).
   - Section becomes immediately available in merchant's Shopify Theme Editor.
```

---

## 2. Folder & File Conventions

All sections reside in `sections/<section-id>/`:
```
sections/<section-id>/
├── <section-id>.liquid   # REQUIRED: Main Liquid markup and {% schema %}
├── <section-id>.css      # OPTIONAL: CSS styles (compiled into Liquid)
└── <section-id>.js       # OPTIONAL: Vanilla JS (compiled into Liquid)
```

### Critical Rules:
- The folder name, liquid file name, css file name, and js file name **MUST match exactly**:
  - Example: `sections/rotating-dial-hero/rotating-dial-hero.liquid`
- Do NOT use uppercase letters, underscores, or spaces in section IDs (use kebab-case).
- Keep dependencies zero: Storefront sections run inside third-party merchant themes and must NOT depend on jQuery, Tailwind, or external libraries unless loaded conditionally via standard script tags.

---

## 3. Liquid Schema & Setting Standards

### Schema Constraints:
1. **Name Length Limits**:
   - Section `name`: **Maximum 25 characters** (Shopify Theme Editor restriction).
   - Block `name`: **Maximum 25 characters**.
   - Preset `name`: **Maximum 25 characters**.
   - Header `content`: **Maximum 50 characters**.
2. **Range Settings**:
   - `min`, `max`, `step`, and `default` must be numerically valid.
   - `(max - min) % step === 0`.
   - `(default - min) % step === 0`.
3. **No Blank String Defaults**:
   - Do NOT include `"default": ""` on `text`, `textarea`, or `url` settings. Omit the default if empty.
4. **Blank Image Pickers (MANDATORY)**:
   - For `image_picker` settings, NEVER set preset image URLs or hardcoded defaults without explicit confirmation.
   - Leave image settings empty so merchants upload their own brand imagery in the Shopify Theme Editor.
5. **Always Include Presets**:
   - Every section must contain at least one preset in `presets` array with a descriptive `name` and realistic default blocks.

---

## 4. CSS Styling & Theme Isolation Rules

Sections are injected into third-party themes (Dawn, Prestige, Impulse, etc.). A single bad selector can break the merchant's entire store!

### 🛑 STRICT SAFETY RULES:
- **NEVER use `html`, `body`, or bare element root selectors**:
  ```css
  /* ❌ FORBIDDEN */
  html, body { overflow-x: hidden; margin: 0; }
  body { font-family: Inter; }

  /* ✅ CORRECT: Scope to section root container */
  .my-section-root {
    width: 100%;
    position: relative;
    overflow: clip;
    box-sizing: border-box;
  }
  ```
- **NEVER lock overflow globally**:
  - Use `overflow: clip;` or `overflow: hidden;` on `.my-section-root`.
- **NEVER use aggressive ancestor/sibling overrides**:
  - Do NOT use `*:has(...)` or `#MainContent` overrides.
- **Strict Class Prefixing**:
  - Every CSS class must start with the section's unique prefix (e.g. `.rdh-` for `rotating-dial-hero`, `.bih-` for `bouncing-image-hero`).
- **Use CSS Variables for Settings**:
  - Pass settings from Liquid to root inline styles (e.g., `--prefix-bg-color: {{ section.settings.bg_color }};`).

---

## 5. JavaScript Lifecycle & Shopify Events

Interactive sections must handle both standard page loads AND dynamic re-rendering inside the Shopify Theme Editor.

### 🛑 Strict JS Pattern:
```javascript
(function () {
  "use strict";

  function initSection(sectionRoot) {
    // 1. Guard against duplicate initialization
    if (!sectionRoot || sectionRoot.dataset.mySectionInit === "true") return;
    sectionRoot.dataset.mySectionInit = "true";

    let animFrameId = null;
    let resizeTimer = null;

    function handleResize() {
      // Logic...
    }

    window.addEventListener("resize", handleResize);

    // 2. Strict Cleanup Function
    function cleanup() {
      if (animFrameId) cancelAnimationFrame(animFrameId);
      if (resizeTimer) clearTimeout(resizeTimer);
      window.removeEventListener("resize", handleResize);
      sectionRoot.dataset.mySectionInit = "false";
    }

    // 3. Listen to Shopify Theme Editor Unload
    document.addEventListener("shopify:section:unload", function (e) {
      if (e.target && e.target.contains(sectionRoot)) {
        cleanup();
      }
    });
  }

  // Auto-init on page load
  function initAll() {
    document.querySelectorAll(".my-section-root").forEach(initSection);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }

  // 4. Listen to Shopify Theme Editor Load (re-rendered on setting change)
  document.addEventListener("shopify:section:load", function (e) {
    const root = e.target.querySelector(".my-section-root");
    if (root) initSection(root);
  });
})();
```

---

## 6. Media Assets, CDN & Video Performance

### 🌐 Centralized CDN URL
- **Base URL**: `/section-previews`
- Exported via `app/constants/cdn.ts` (`CDN_BASE_URL` or `CDN`).
- **Never guess or invent media URLs**: Always ask the developer/user for the exact preview video/image link.

### 🎥 Video Performance & Browser Crash Prevention
- **Viewport Lazy-Mounting (`isInView`)**: Never mount `<video>` elements unconditionally for cards off-screen. Chromium's hardware decoder limit is 4–8 decoders; mounting 50+ videos crashes Chrome's GPU process and turns cards black (`#000000`).
- **Viewport Play / Pause**: Only videos currently in viewport are allowed to play. Off-screen videos must pause immediately.
- **No Blind Timeouts**: Shimmer skeleton remains until video frame buffers (`onLoadedData`).
- **No `<link rel="preload" as="video">`** in document `<head>`.

---

## 7. Pricing & Tier Rules

### 🛑 MANDATORY DEFAULT FREE RULE:
- **ALL newly added sections MUST ALWAYS be FREE by default**:
  ```ts
  price: 0,
  tier: "free"
  ```
- NEVER assign a paid tier (`tier: "growth"`, `tier: "pro"`, or `price > 0`) without explicit permission from the user.

---

## 8. Step-by-Step: Adding a New Section

Follow this checklist whenever creating a new section:

1. **Create Files**:
   - `sections/<section-id>/<section-id>.liquid`
   - `sections/<section-id>/<section-id>.css`
   - `sections/<section-id>/<section-id>.js` (if interactive)
2. **Obtain CDN Link**:
   - Ask the user for the preview image or MP4 link on CDN.
3. **Register Metadata in `app/data/sections.ts`**:
   - Add section object with `id`, `name`, `description`, `category`, `price: 0`, `tier: "free"`, `tags`, `liquidFile`, and `previewImage`.
4. **Register in `app/routes/app.sections.tsx`**:
   - Add section entry into `SECTION_PREVIEW_ASSETS`.
5. **Run Section Compilation**:
   ```bash
   node scripts/compile-sections.js
   ```
6. **Verify TypeScript**:
   ```bash
   npx tsc --noEmit
   ```

---

## 9. Build, Verification & Deployment

- **Compilation**: `node scripts/compile-sections.js`
- **TypeScript Check**: `npx tsc --noEmit`
- **Full Production Build**: `npm run full-build` (outputs `deploy-package.zip`)
- **Git Rules**: NEVER run `git commit` or `git push` without user permission. Always report commit hash and show changes.
