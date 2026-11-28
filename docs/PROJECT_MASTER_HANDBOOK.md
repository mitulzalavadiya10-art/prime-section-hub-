# 📖 Project Master Handbook & AI Agent Guide — Prime Section Hub

> **IMPORTANT FOR NEW AI AGENTS & DEVELOPERS**: Read this entire document before writing code or modifying any section, route, data structure, or build pipeline. This document contains the complete codebase 360-degree blueprint, media asset architecture, developer rules, and step-by-step procedures.

---

## 📑 Table of Contents
1. [Project Overview & Tech Stack](#1-project-overview--tech-stack)
2. [Folder Structure & Core Architecture](#2-folder-structure--core-architecture)
3. [Media Asset Architecture (Images & Videos)](#3-media-asset-architecture-images--videos)
4. [Developer Rule: Handling Media & Link Requests](#4-developer-rule-handling-media--link-requests)
5. [Step-by-Step Workflow: How to Add a New Section](#5-step-by-step-workflow-how-to-add-a-new-section)
6. [Recent Changes & PM2 Server Crash Protection](#6-recent-changes--pm2-server-crash-protection)
7. [Production Build & Server Deployment Workflow](#7-production-build--server-deployment-workflow)
8. [Repository Guidelines & Quality Checklist](#8-repository-guidelines--quality-checklist)

---

## 1. Project Overview & Tech Stack

**Prime Section Hub** is an embedded Shopify App that allows merchants to browse, preview, customize, and install 100+ premium Liquid theme sections into their Shopify store with 1-click.

### 🛠️ Core Technology Stack
- **Framework**: React Router v7 (Remix architecture) + Vite 6 + Node.js 20+
- **Shopify Integrations**: Shopify App Bridge React `^4.1.6`, `@shopify/polaris` `^13.9.5`, `@shopify/shopify-app-react-router` `^1.2.0`
- **Database & ORM**: PostgreSQL database managed via Prisma ORM `^6.19.0`
- **Media Hosting**: External CDN (`/section-previews`)
- **Process Manager**: PM2 (`ecosystem.config.cjs`) on VPS server / Vercel deployment
- **Localization**: `i18next` + `react-i18next` supporting 12+ international languages

---

## 2. Folder Structure & Core Architecture

```
section_app/
├── .agents/                    # Agent rules & repository instructions (AGENTS.md)
├── app/                        # Main React Router v7 application code
│   ├── assets/                 # Local UI icons (bundled via Vite)
│   ├── components/             # Reusable Polaris UI components & section modals
│   ├── constants/              # Global constants (cdn.ts)
│   ├── data/                   # Catalog metadata (sections.ts, sections.server.ts, templatesData.ts)
│   ├── db.server.ts            # Prisma DB client initialization
│   ├── entry.server.tsx        # Node SSR stream entry point & static 404 guard
│   ├── locales/                # Multi-language translation JSON files
│   ├── routes/                 # App routes (app.sections.tsx, app.ai-studio.tsx, etc.)
│   ├── services/               # AI generation & external API handlers
│   ├── shopify.server.ts       # Shopify API & authentication session handler
│   └── subscription.server.ts  # Billing & subscription checking logic
├── prisma/                     # Database schema definition (schema.prisma) & migrations
├── public/                     # Static public assets (favicon, logos, runtime previews)
├── scripts/                    # Build & section compilation scripts
│   ├── compile-sections.js     # Inlines Liquid code into app/data/sections.server.ts
│   ├── full-build.mjs          # Bundles lightweight production package (deploy-package/)
│   └── warm-db.cjs             # Warmup DB script for development server
├── sections/                   # Source directory for 100+ Liquid theme sections
├── extensions/                 # Shopify App Theme Extensions (blocks & assets)
├── SECTION_MEDIA_GUIDE.md      # Detailed Media CDN reference document
├── PROJECT_MASTER_HANDBOOK.md # THIS HANDBOOK (Complete developer reference)
└── vite.config.ts              # Vite build configuration with CDN defines
```

---

## 3. Media Asset Architecture (Images & Videos)

All preview images (`.png`, `.jpg`), animated GIFs (`.gif`), and demonstration videos (`.mp4`) used across the app are hosted on an external CDN.

### 🌐 Centralized CDN URL Definition
- **Base CDN URL**: `/section-previews`
- **Environment Variables**: `.env` specifies:
  ```env
  SECTION_CDN_BASE_URL="/section-previews"
  VITE_SECTION_CDN_URL="/section-previews"
  ```
- **Central Export Module**: `app/constants/cdn.ts`
  ```ts
  export const CDN_BASE_URL =
    (typeof process !== "undefined" && process.env?.SECTION_CDN_BASE_URL) ||
    (typeof process !== "undefined" && process.env?.VITE_SECTION_CDN_URL) ||
    (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_SECTION_CDN_URL) ||
    "/section-previews";

  export const CDN = CDN_BASE_URL;
  ```

### 📍 Where Media Assets Are Used in the App

1. **Section Library Grid (`app/routes/app.sections.tsx`)**:
   - Displays thumbnails for all 100+ sections using `section.previewImage`.
2. **Section Preview Modal (`app/routes/app.sections.tsx`)**:
   - `SectionPreviewModal` checks `SECTION_PREVIEW_ASSETS[section.id]` or falls back to `${CDN}/${section.id}/${section.id}.png`.
3. **Section Metadata Definitions (`app/data/sections.ts`)**:
   - Defines section objects using template literals:
     ```ts
     previewImage: `${CDN_BASE_URL}/<section-id>/<filename>.png`
     ```
4. **Homepage Templates Catalog (`app/data/templatesData.ts`)**:
   - Defines template hero cards and preview media using `CDN_BASE_URL`.
5. **Help & Growth Cards (`app/routes/app.help.tsx`, `app/routes/app.grow.tsx`)**:
   - Displays feature walkthrough images from `CDN`.
6. **Core UI Icons (`app/assets/images/`)**:
   - Bundled directly by Vite for UI icons (star, bookmark, lock, check).

---

## 4. Developer Rule: Handling Media & Link Requests

> ⚠️ **CRITICAL INSTRUCTION FOR ALL AI AGENTS & DEVELOPERS**:
> **NEVER HARDCODE OR GUESS PREVIEW LINKS!**

When working on section preview images, videos, or new section definitions:
1. **Always ask the developer/user directly**: Ask which media link (image/video/GIF) should be used for the section.
2. **Accept provided CDN links**: When the user provides a link (e.g. `/section-previews/my-section/preview.png`), add that link using `CDN_BASE_URL` or the exact URL given.
3. **Shopify Theme Editor Liquid Schema Rules**:
   - In Liquid section files (`{% schema %}`), always keep `image_picker` settings **unassigned/blank** (`"default": ""` or no default).
   - This ensures merchants upload their own custom store images in Shopify Theme Editor without seeing pre-selected placeholders.

---

## 5. Step-by-Step Workflow: How to Add a New Section

Follow this exact step-by-step checklist whenever creating or adding a new Liquid theme section:

### Step 1: Create Section Source Files
Create a new directory under `sections/<section-id>/` containing:
- `sections/<section-id>/<section-id>.liquid` (Liquid markup & `{% schema %}`)
- `sections/<section-id>/<section-id>.css` (Optional custom CSS styling)
- `sections/<section-id>/<section-id>.js` (Optional custom JavaScript logic)

### Step 2: Obtain CDN Link from Developer / User
Ask the user for the CDN link of the preview image/video.
Example CDN format: `/section-previews/<section-id>/<filename>.png`

### Step 3: Register Metadata in `app/data/sections.ts`
Import `CDN_BASE_URL` from `../constants/cdn` and add the new section entry:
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
  previewImage: `${CDN_BASE_URL}/my-new-section/my-new-section.png`,
}
```

### Step 4: Add Modal Mapping in `app/routes/app.sections.tsx`
Add an entry to `SECTION_PREVIEW_ASSETS`:
```ts
const SECTION_PREVIEW_ASSETS: Record<string, string> = {
  // ...
  "my-new-section": `${P}/my-new-section/my-new-section.png`,
};
```

### Step 5: Compile Section Liquid Templates
Run section compilation script to inline the Liquid code into server data:
```bash
npm run compile-sections
```

### Step 6: Verify TypeScript & Build
Run type checking:
```bash
npx tsc --noEmit
```

---

## 6. Recent Changes & PM2 Server Crash Protection

### 🔍 Background & Problem Solved
Previously, missing local media assets (`/section-previews/...`) caused requests to hit Express static middleware and fail. The requests were then passed down to React Router SSR, which tried to render an HTML page for missing `.mp4` or `.png` files. This caused CPU spikes, memory leaks, and frequent **PM2 process crashes (502 Bad Gateway)** on live servers.

### 🛡️ Core Fixes Implemented
1. **100% CDN Migration**: All 198 section preview images, GIFs, and videos were migrated to external CDN `local public/section-previews`.
2. **Instant 404 Guard (`app/entry.server.tsx`)**:
   An explicit regex check catches missing static media extensions (`.png`, `.jpg`, `.mp4`, `.gif`, `.svg`, etc.) at the server entry point and returns an instant `404 text/plain` response with 0ms overhead, completely bypassing React Router SSR rendering.
3. **Deployment Zip Optimization (`scripts/full-build.mjs`)**:
   `npm run full-build` strips the heavy local `section-previews` folder, reducing the deployment zip size from **2.5 GB down to ~2.3 MB**.
4. **Prisma Windows File Lock Resolution**:
   Removed `prisma generate` from the standard `"build"` script to avoid Windows `EPERM` locks on `query_engine-windows.dll.node` while dev server is running. Generation runs cleanly during `setup` / `postinstall`.

---

## 7. Production Build & Server Deployment Workflow

### 📦 Creating the Production Build Package
To create a complete production zip for server deployment:
```bash
npm run full-build
```
This outputs an optimized package in `deploy-package/` and generates `deploy-package.zip` (~2.3 MB).

### 🚀 Deploying to Production Server (VPS / PM2)
On the target production server (Ubuntu VPS), follow these simple automated deployment commands:

```bash
# 1. Extract deploy-package.zip to application directory (e.g. /var/www/prime-section-hub.vercel.app)
cd /var/www/prime-section-hub.vercel.app

# 2. Run the automated deployment & health check script:
bash deploy-setup.sh
```

> **What `deploy-setup.sh` does automatically:**
> 1. Installs production dependencies including `dotenv` (`npm install --production`).
> 2. Generates Prisma client with Linux OS binary targets (`npx prisma generate`).
> 3. Restarts/Starts PM2 process (`prime-section-hub-prod`).
> 4. Tests server health via `http://localhost:6025/health` to confirm 200 OK status.

---

## 8. Repository Guidelines & Quality Checklist

- 🛑 **Git Permissions**: NEVER run `git commit` or `git push` without explicit user permission. Always present commit changes first and provide the push command for the user to execute.
- 🎨 **UI Standards**: All Shopify Admin embedded pages under `/app/*` MUST use `@shopify/polaris` components. Storefront Liquid sections in `sections/` use pure CSS (no Polaris).
- ✅ **Type Safety**: Always run `npx tsc --noEmit` to confirm zero TypeScript compilation errors before completing any task.
- 🧹 **Clean Code**: No commented-out code blocks, unused imports, or dead code should be left behind.
- 📞 **Developer Communication**: Always ask the developer/user for image/video links when adding new sections or updating media assets.

---

## 9. Section Naming & Master Registry Reference

- All 142 sections use the user-facing naming convention: `ASI - [2-Word Section Name] #[Number]` (strictly <= 25 characters to prevent Shopify Theme Editor truncation).
- **Master Registry**: Complete cross-reference lookup table connecting Display Names to internal Folder IDs is documented in [`docs/SECTION_NAMING_REGISTRY.md`](file:///docs/SECTION_NAMING_REGISTRY.md).
- **Line 1 Header Tag**: Every `.liquid` file has Line 1 tagged with `{%- comment -%} Section: ASI - ... | ID: <folder-name> {%- endcomment -%}` for instant text search.
- **Backwards Compatibility**: Internal section IDs (`sections/<id>/<id>.liquid`) MUST NOT be changed, protecting live merchant store installations (`templates/*.json`).

---
*Document Last Updated: October 2026*
