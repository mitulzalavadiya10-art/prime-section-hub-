# Theme App Extension App Block Development Guide

This document provides a comprehensive, 360-degree architectural reference and strict development standards for building **Shopify Theme App Extension App Blocks** (Block-Wise Sections addable inside native Shopify Product Pages, Collection Pages, or Homepage Sections) in the Prime Section Hub codebase.

> [!IMPORTANT]
> **CRITICAL RULES FOR ALL FUTURE AI AGENTS**:
> 1. **ZERO DEAD CODE OR DUMMY SETTINGS**: Do NOT add schema settings, toggle switches, or controls that do not work 100% dynamically in real-time. Every single setting in schema MUST directly control Liquid rendering.
> 2. **NO DEFAULT PRESET IMAGE URLS**: Keep `image_picker` settings blank/unassigned by default so merchants upload their custom images.
> 3. **DYNAMIC SETTINGS RESOLUTION**: Always use `block.id` detection to support both Theme App Extensions (App Blocks) and Standalone Sections.
> 4. **STRICT NAMING SYMMETRY**: Section names must be clean, short (2-3 words), and 100% identical in `sections.ts` and Liquid schema (e.g., "Product Trust Badges").

---

## 1. How App Extension Blocks Work in Shopify OS 2.0

Unlike standard standalone sections that sit at the top/bottom of a page template, **App Extension App Blocks** can be nested directly *inside* native Shopify theme sections (e.g., inside the `Product Information` section under `Details`, `Title`, `Price`, or `Product description`).

### Step-by-Step Merchant Lifecycle:

#### A. Installation (`Install Section`)
1. Merchant clicks **"Add Section to Theme"** in the Prime Section Hub App Dashboard (`/app/sections`).
2. The app registers the install in Prisma DB and inlines/injects the native Liquid section asset into the theme.
3. The app deep-links the merchant to the Shopify Theme Editor directly on the **Default Product Page** (`https://${shop}/admin/themes/${themeId}/editor?template=product`).
4. In Shopify Theme Editor, the block is **instantly available** under:
   `Theme Editor -> Template -> Product Information -> Add block -> Apps -> Product Trust Badges / Product Video Showcase`.
   *(Or as a full standalone section via `Add section -> Product Trust Badges / Product Video Showcase`)*.
   *(Note: `available_if` was removed from extension block schemas because Shopify edge-caching caused app blocks to be intermittently invisible in Theme Editor)*.

#### B. Uninstallation (`Remove Section`)
1. Merchant clicks **"Remove Section"** in the Prime Section Hub App Dashboard (or deletes the block inside Theme Editor).
2. The app removes the DB entry and cleans the theme files.
3. When merchant removes the block from Theme Editor, it disappears cleanly with zero leftover layout or CSS issues.

---

## 2. Technical Architecture & File Map

Every Theme App Extension block consists of files across **4 core layers**:

| Layer | File Path | Purpose |
| :--- | :--- | :--- |
| **1. Source Section Folder** | `sections/<section-id>/<section-id>.liquid`<br>`sections/<section-id>/<section-id>.css`<br>`sections/<section-id>/<section-id>.js`<br>`sections/<section-id>/images/` | Primary source code directory. Contains raw Liquid, CSS, JS, and image assets (SVGs, PNGs). |
| **2. Extension Block Directory** | `extensions/theme-sections/blocks/<section-id>.liquid`<br>`extensions/theme-sections/assets/<asset-files>` | Auto-compiled file served by Shopify CLI / Theme App Extension. |
| **3. Dashboard Registry** | `app/data/sections.ts`<br>`app/data/sections.server.ts` | Metadata registry for section listing, tiering, tags, and server-side liquid map. |
| **4. Dashboard UI & Previews** | `app/routes/app.sections.tsx`<br>`public/section-previews/<section-id>-updated.png` | App UI route, deep-linking URL generator (`template=product`), preview asset map (`SECTION_PREVIEW_ASSETS`). |

---

## 3. Strict Coding Standards & Logic Patterns

### Pattern A: Dual Support for Block & Section Settings (`block.id` Check)

In Shopify Liquid:
- In Theme App Extension (App Block): `block.settings` holds block settings. `section.settings` refers to parent section (`main-product`).
- In Standalone Section: `block.id` is empty/nil, `section.settings` holds section settings.

**Mandatory Liquid Header Pattern**:
```liquid
{% assign s = block.settings %}
{% if block.id == nil or block.id == blank %}
  {% assign s = section.settings %}
{% endif %}
{% assign heading = s.heading_text %}
```

### Pattern B: Real-Time Boolean Toggle Checks

Do NOT use `{% if s.show_gpay != false %}` because `nil != false` evaluates to `true` when uninitialized.
ALWAYS use strict boolean evaluation:
```liquid
{% if s.show_gpay %}
  <div class="badge-item">...</div>
{% endif %}
```

### Pattern C: Blank Input Handling for Headings

If a merchant clears a text input in Theme Editor, `s.heading_text` becomes `""`. Ensure no empty wrapper HTML tag renders:
```liquid
{% if heading != blank %}
  <h4 class="heading-class">{{ heading | escape }}</h4>
{% endif %}
```

### Pattern D: Preserving Schema Defaults in Compiler

In `scripts/compile-sections.js`, preserve `schemaObj.default`. Preserving `"default": true` allows Shopify Theme Editor to initialize settings cleanly without evaluating settings as `nil`.

---

## 4. Deep-Linking & Dashboard Preview Rules

1. **Deep Link Target**: For product-page app blocks or trust sections, ensure `isProductPageOnly` evaluates to `true` in `app/routes/app.sections.tsx` so `targetTemplate` resolves to `"product"`.
2. **Preview Image Fitting**: In `app/routes/app.sections.tsx`, add the section ID to the `objectFit: 'contain'` list for both modal previews and card thumbnails (`.sc-thumb`) to prevent cropping or zoom distortion.
