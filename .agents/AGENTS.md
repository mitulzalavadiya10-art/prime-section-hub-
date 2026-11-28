# Repository Rules — Prime Section Hub

## Git & Build Rules

- NEVER run `git commit`, `git push`, or any build command WITHOUT asking the user for explicit permission first.
- Always show the user what changes will be committed and ask for approval before running `git commit`.
- Always give the user the push command (e.g. `git push origin main`) and let them run it themselves — do NOT push automatically.
- After the user approves a commit/push, report the exact commit hash and what was pushed.
- Build verification (`npx tsc --noEmit`, `npx react-router build`) may be run automatically after code changes to verify correctness, but ONLY for checking — NOT for deployment.

## Code Quality Rules

- NEVER leave dead code, unused imports, or commented-out blocks behind after changes.
- Always run TypeScript check (`npx tsc --noEmit`) before suggesting a commit.
- If build or TypeScript check fails, fix errors before asking for commit permission.

## Project-Specific Notes

- Framework: React Router v7 (Remix) + Vite + Shopify App Bridge
- Database: Prisma + PostgreSQL
- UI: `@shopify/polaris` for Admin embedded pages; custom CSS for Liquid theme sections (storefront)
- Deploy: Vercel (production), `npm run dev` for local dev
- All admin pages (`/app/*`) must import and use `@shopify/polaris` components for Shopify Built for Shopify compliance
- Liquid theme sections in `sections/` folder use custom CSS — do NOT apply Polaris to them

## Research & Feature Implementation Rules

- MANDATORY FIRST STEP FOR ANY NEW SESSION / TAB / TASK: The agent MUST first inspect all project files, folders, architecture, database schemas, routes, and functionalities, and read `docs/PROJECT_MASTER_HANDBOOK.md` and `docs/THEME_CONFLICT_RESOLUTION_AND_SECTION_AUDIT_REPORT.md` to gain a 360-degree understanding of the entire codebase and theme isolation standards before taking any action.
- ZERO CODE WRITING UNTIL RESEARCH IS COMPLETE: Do NOT write code or make edits blindly until the codebase research phase is fully complete and all existing patterns are understood.
- ALWAYS perform deep, thorough research BEFORE writing code or adding any new feature, functionality, or UI/UX change.
- Never rush or write ad-hoc code blindly. Take whatever time is necessary to fully research and plan.
- Check relevant documentation, dependencies, and existing project files/patterns to understand how the feature integrates into our architecture.
- Research how top competing Shopify apps and industry leaders handle the feature (UI, UX, workflows, performance) to ensure our implementation is state-of-the-art and user-friendly.
- Ensure the proposed solution is clean, robust, and maintains high aesthetic standards without breaking existing live features.

## Theme Section Isolation & Safety Rules

- NEVER use `html, body` or bare `body` CSS selectors in section stylesheets.
- NEVER set `overflow-x: hidden` or `overflow: hidden` on `html` or `body` — always scope containment to the section's root container (`overflow: clip;` or `overflow: hidden;`).
- NEVER use abusive sibling/ancestor selectors such as `*:has(...)` or `#MainContent` overrides that alter adjacent theme sections.
- For all interactive JavaScript sections, ALWAYS hook into `shopify:section:unload` to clean up event listeners (`window.removeEventListener`), disconnect observers (`IntersectionObserver.disconnect()`), and cancel loops/timers (`cancelAnimationFrame`, `clearInterval`).
- Full audit and section statuses are documented in `docs/THEME_CONFLICT_RESOLUTION_AND_SECTION_AUDIT_REPORT.md`.

## Section Naming & File Registry Rules

- All sections have user-facing display names formatted as `ASI - [2-Word Section Name] #[Number]` (strictly <= 25 characters to prevent Shopify Theme Editor truncation).
- When a user or prompt refers to a section by its display name (e.g. `ASI - Hero Slider #1`), ALWAYS look up `docs/SECTION_NAMING_REGISTRY.md` or `app/data/sections.ts` to find the exact internal folder (e.g. `sections/atelier-hero-slider/`).
- Every `.liquid` file has Line 1 tagged with `{%- comment -%} Section: ASI - ... | ID: <folder-name> {%- endcomment -%}` for instant grep/text search.
- NEVER rename physical folders in `sections/` or change internal section `id`s. Shopify theme templates (`templates/*.json`) link directly to physical section types, so changing physical names breaks existing live merchant stores.

## Media Asset & CDN Architecture Rules

- All section preview images, GIFs, and MP4 videos are served locally from `public/section-previews/<section-id>/<filename>`.
- Environment variable `SECTION_CDN_BASE_URL` (and `VITE_SECTION_CDN_URL`) defaults to `/section-previews` in `.env` and `app/constants/cdn.ts`.
- Centralized CDN constant export is defined in `app/constants/cdn.ts`.
- NEVER hardcode external `solvifytech.in` URLs in route components, data files (`sections.ts`, `templatesData.ts`), or compile scripts; always use `CDN_BASE_URL` / `PUBLIC_PREVIEW_BASE` (`/section-previews`).
- Production build script (`scripts/full-build.mjs`) builds optimized output into `deploy-package/` (~9 MB) excluding local preview media.
- Server request handler (`app/entry.server.tsx`) maintains a fast static asset 404 guard returning `404 text/plain` instantly for missing static extensions to protect Node server and PM2 stability.

## Section Design & Media Rules

- NEVER set default images or preset image URLs in section Liquid schemas, preset settings, or preview mappings without asking the user for explicit confirmation first.
- Always keep image picker settings blank/unassigned by default so merchants upload their own custom images in the Shopify Theme Editor.
- **DEFAULT FREE PRICING RULE (MANDATORY)**: NEVER assign a price or paid tier (`price: > 0`, `tier: "growth"`, `tier: "pro"`) to any new section or existing section without asking the user for explicit permission first. ALL newly created or added sections MUST ALWAYS be FREE by default (`price: 0`, `tier: "free"`). Do NOT set paid pricing unless the user explicitly instructs you to do so.


## Video Previews & Media Performance Rules (CRITICAL — PREVENTS BROWSER CRASH & BLACK BOXES)

- **Strict Viewport Lazy-Mounting (`isInView`)**: In `LazyVideo` and preview feeds, NEVER mount `<video>` DOM elements unconditionally for all cards on the page. With 50+ video sections, mounting all video elements exhausts Chromium's hardware video decoder limit (typically 4–8 decoders), crashes Chrome's GPU process, causes the entire browser window to reload, and renders all video cards as solid black boxes (`#000000`).
- **Mount only near-viewport videos**: Always use `IntersectionObserver` to set `isInView` (e.g. `rootMargin: "350px 0px"`). Cards further down the page must remain as lightweight shimmer skeletons until scrolled close to the viewport.
- **Strict Viewport Play / Pause**: Only videos currently visible in the viewport (`isIntersecting === true`) are allowed to play. As soon as a card scrolls off-screen, it must pause immediately (`safePause()`) to free up GPU decoder pipelines and CPU cycles. NEVER call `play()` or `safePlay()` unconditionally on mount across all cards.
- **NO Blind Timeouts to Reveal Videos**: NEVER use a `setTimeout` that unconditionally sets `isLoaded = true` after a fixed time. The shimmer skeleton must stay in place until actual video frame data arrives (`onLoadedData`, `onPlaying`, or `currentTime > 0`). Revealing a video before its first frame is buffered causes Chrome to display a black box.
- **NO Aggressive Video Preloads in `<Page>` Head**: NEVER add `<link rel="preload" as="video">` tags for multiple MP4 files in route components. Preloading multiple heavy MP4 files chokes HTTP/2 network streams, blocks app bundle execution, and triggers memory exhaustion.
- **Clean Branded Error Fallbacks**: If a video fails to load or CDN times out, always render a clean light placeholder card with the section name and an icon — NEVER leave a naked black rectangle.

