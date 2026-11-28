/**
 * Centralized Media Base Path Configuration
 * Serves section preview media locally from public/section-previews by default,
 * or from an optional custom base URL via SECTION_CDN_BASE_URL / VITE_SECTION_CDN_URL.
 */

export const CDN_BASE_URL =
  (typeof process !== "undefined" && process.env?.SECTION_CDN_BASE_URL) ||
  (typeof process !== "undefined" && process.env?.VITE_SECTION_CDN_URL) ||
  (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_SECTION_CDN_URL) ||
  "/section-previews";

export const CDN = CDN_BASE_URL;
