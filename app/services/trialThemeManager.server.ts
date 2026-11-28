import fs from "fs";
import path from "path";
import { SECTIONS } from "../data/sections";
import { getSectionLiquidCode } from "../data/sections.server";
import { apiVersion } from "../shopify.server";

export const TRIAL_THEME_NAME = "Prime Section Hub Demo [Trial]";
const STARTER_THEME_ZIP_URL = "https://github.com/Shopify/dawn/archive/refs/tags/v15.0.0.zip";

export interface TrialThemeResult {
  success: boolean;
  themeId?: string;
  themeName?: string;
  editorUrl?: string;
  isNew?: boolean;
  error?: string;
}

/**
 * Helper to extract store handle/subdomain from shop domain.
 * e.g. "my-store.myshopify.com" -> "my-store"
 */
export function getShopHandle(shop: string): string {
  return shop.replace(/\.myshopify\.com$/, "");
}

/**
 * Sanitizes and cleans schema settings to match Shopify theme section requirements.
 */
function sanitizeRangeSettings(settings: any[]) {
  if (!Array.isArray(settings)) return;
  settings.forEach((s: any) => {
    if (s && s.type === "range" && typeof s.min === "number" && typeof s.max === "number" && typeof s.step === "number") {
      const min = s.min;
      const step = s.step > 0 ? s.step : 1;
      const diff = s.max - min;
      const rem = diff % step;
      if (rem !== 0) {
        s.max = min + Math.floor(diff / step) * step;
      }
      if (typeof s.default === "number") {
        const defDiff = s.default - min;
        const defRem = defDiff % step;
        if (defRem !== 0) {
          s.default = min + Math.round(defDiff / step) * step;
        }
        if (s.default > s.max) s.default = s.max;
        if (s.default < s.min) s.default = s.min;
      }
    }
  });
}

function sanitizeBlankDefaults(settings: any[]) {
  if (!Array.isArray(settings)) return;
  settings.forEach((s: any) => {
    if (s) {
      if (
        s.default === "" ||
        s.default === null ||
        (typeof s.default === "string" && s.default.trim() === "")
      ) {
        delete s.default;
      }
    }
  });
}

function sanitizeHeaderLengths(settings: any[]) {
  if (!Array.isArray(settings)) return;
  settings.forEach((s: any) => {
    if (s && s.type === "header" && typeof s.content === "string" && s.content.length > 50) {
      s.content = s.content.substring(0, 50);
    }
  });
}

function parseJsonSafely(jsonString: string) {
  try {
    return JSON.parse(jsonString.trim());
  } catch (initialErr) {
    let cleaned = '';
    let inString = false;
    let escape = false;
    for (let i = 0; i < jsonString.length; i++) {
      const c = jsonString[i];
      if (c === '"' && !escape) {
        inString = !inString;
        cleaned += c;
      } else if (inString && c === '\n') {
        cleaned += '\\n';
      } else if (inString && c === '\r') {
        cleaned += '\\r';
      } else if (inString && c === '\t') {
        cleaned += '\\t';
      } else {
        cleaned += c;
      }
      escape = (c === '\\' && !escape);
    }
    return JSON.parse(cleaned.trim());
  }
}

function cleanNativeSchema(code: string): string {
  const copyrightHeader = `{%- comment -%}
  ============================================================================
  © Copyright 2026 Prime Section Hub (Mitul Zalavadiya). All Rights Reserved.
  Sandbox Demo & Trial Version — For preview and testing purposes only.
  ============================================================================
{%- endcomment -%}\n`;

  let processed = code.replace(/({%\s*schema\s*%})([\s\S]*?)({%\s*endschema\s*%})/gi, (match, open, body, close) => {
    try {
      const parsed = parseJsonSafely(body);
      delete parsed.target;
      delete parsed.available_if;
      delete parsed.stylesheet;
      delete parsed.javascript;
      sanitizeRangeSettings(parsed.settings);
      sanitizeBlankDefaults(parsed.settings);
      sanitizeHeaderLengths(parsed.settings);
      if (Array.isArray(parsed.blocks)) {
        parsed.blocks.forEach((b: any) => {
          if (b && b.settings) {
            sanitizeRangeSettings(b.settings);
            sanitizeBlankDefaults(b.settings);
            sanitizeHeaderLengths(b.settings);
          }
          if (b && b.name && b.name.length > 25) {
            b.name = b.name.substring(0, 25).trim();
          }
        });
      }

      if (parsed.name && parsed.name.length > 25) {
        parsed.name = parsed.name.substring(0, 25).trim();
      }

      if (!Array.isArray(parsed.presets) || parsed.presets.length === 0) {
        parsed.presets = [
          {
            name: (parsed.name || "Custom Section").substring(0, 25).trim(),
          },
        ];
      } else {
        parsed.presets = parsed.presets.map((p: any) => {
          const pName = (p.name || parsed.name || "Custom Section").substring(0, 25).trim();
          return {
            ...p,
            name: pName,
          };
        });
      }
      return `${open}\n${JSON.stringify(parsed, null, 2)}\n${close}`;
    } catch {
      return match;
    }
  });

  if (!processed.includes("© Copyright 2026 Prime Section Hub")) {
    processed = copyrightHeader + processed;
  }

  return processed;
}

/**
 * Resolves the full Liquid source code for a section (from disk or memory fallback).
 */
export function resolveSectionLiquid(sectionId: string): string {
  const section = SECTIONS.find((s) => s.id === sectionId);
  let rawLiquidCode = "";

  try {
    const secPath = path.join(process.cwd(), "sections", sectionId, `${sectionId}.liquid`);
    const cssPath = path.join(process.cwd(), "sections", sectionId, `${sectionId}.css`);
    const jsPath = path.join(process.cwd(), "sections", sectionId, `${sectionId}.js`);

    if (fs.existsSync(secPath)) {
      let src = fs.readFileSync(secPath, "utf8");
      if (fs.existsSync(cssPath)) {
        const css = fs.readFileSync(cssPath, "utf8").trim();
        if (css) src = `{%- style -%}\n${css}\n{%- endstyle -%}\n` + src;
      }
      if (fs.existsSync(jsPath)) {
        const js = fs.readFileSync(jsPath, "utf8").trim();
        if (js) {
          const sIdx = src.indexOf("{% schema %}");
          if (sIdx !== -1) {
            src = src.substring(0, sIdx) + `<script>\n${js}\n</script>\n` + src.substring(sIdx);
          } else {
            src += `\n<script>\n${js}\n</script>\n`;
          }
        }
      }
      rawLiquidCode = `{%- assign block = section -%}\n` + src;
    }
  } catch {
    // Non-fatal, fallback to memory
  }

  if (!rawLiquidCode) {
    rawLiquidCode = getSectionLiquidCode(sectionId);
  }

  return cleanNativeSchema(rawLiquidCode);
}

const ASH_SECTION_FILES = new Set(SECTIONS.map((s) => s.liquidFile).filter(Boolean));

async function purgeOtherAshSectionsFromTrialTheme(
  shop: string,
  accessToken: string,
  themeId: string,
  currentSectionFile: string
) {
  try {
    const res = await fetch(`https://${shop}/admin/api/${apiVersion}/themes/${themeId}/assets.json`, {
      headers: { "X-Shopify-Access-Token": accessToken },
    });
    if (!res.ok) return;
    const data = (await res.json()) as any;
    const assets: Array<{ key: string }> = data?.assets || [];

    const toDelete = assets
      .map((a) => a.key)
      .filter((k) => {
        if (!k.startsWith("sections/") || !k.endsWith(".liquid")) return false;
        const filename = k.replace("sections/", "");
        if (filename === currentSectionFile || filename === "ash-onboarding-header.liquid") return false;
        // ONLY delete previous ASH section files — NEVER delete Dawn's native theme sections!
        return ASH_SECTION_FILES.has(filename);
      });

    for (const key of toDelete) {
      await fetch(
        `https://${shop}/admin/api/${apiVersion}/themes/${themeId}/assets.json?asset[key]=${encodeURIComponent(key)}`,
        {
          method: "DELETE",
          headers: { "X-Shopify-Access-Token": accessToken },
        }
      ).catch(() => null);
    }
  } catch {
    // Non-critical cleanup
  }
}

// In-memory cache of resolved trial theme ID per shop for sub-second responses
const TRIAL_THEME_CACHE = new Map<string, string>();

/**
 * Discovers or creates a dedicated single trial theme named "Prime Section Hub Demo [Trial]".
 * Enforces Shopify 20-theme ceiling and reuses the existing theme if already present.
 */
export async function getOrCreateTrialTheme(
  shop: string,
  accessToken: string
): Promise<{ success: boolean; themeId?: string; themeName?: string; isNew?: boolean; error?: string }> {
  try {
    if (TRIAL_THEME_CACHE.has(shop)) {
      return {
        success: true,
        themeId: TRIAL_THEME_CACHE.get(shop)!,
        themeName: TRIAL_THEME_NAME,
        isNew: false,
      };
    }

    const themesRes = await fetch(`https://${shop}/admin/api/${apiVersion}/themes.json`, {
      headers: {
        "X-Shopify-Access-Token": accessToken,
        "Content-Type": "application/json",
      },
    });

    if (!themesRes.ok) {
      const errText = await themesRes.text();
      return { success: false, error: `Failed to fetch themes (${themesRes.status}): ${errText}` };
    }

    const themesData = (await themesRes.json()) as any;
    const allThemes: any[] = themesData?.themes || [];

    // 1. Search for existing trial theme
    const existingTrial = allThemes.find(
      (t: any) =>
        t.name === TRIAL_THEME_NAME ||
        t.name?.includes("Prime Section Hub Demo") ||
        t.name?.toLowerCase().includes("prime section hub demo") ||
        t.name?.includes("AI Section Hub Demo")
    );

    if (existingTrial) {
      TRIAL_THEME_CACHE.set(shop, String(existingTrial.id));
      return {
        success: true,
        themeId: String(existingTrial.id),
        themeName: existingTrial.name,
        isNew: false,
      };
    }

    // 2. Check Shopify 20-theme limit before creating a new draft theme
    if (allThemes.length >= 20) {
      return {
        success: false,
        error: "THEME_LIMIT_REACHED: Your store has reached Shopify's limit of 20 themes. Please delete an unused draft theme in Online Store > Themes to enable Try Section.",
      };
    }

    // 3. Create new dedicated unpublished trial theme
    const createRes = await fetch(`https://${shop}/admin/api/${apiVersion}/themes.json`, {
      method: "POST",
      headers: {
        "X-Shopify-Access-Token": accessToken,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        theme: {
          name: TRIAL_THEME_NAME,
          role: "unpublished",
          src: STARTER_THEME_ZIP_URL,
        },
      }),
    });

    if (!createRes.ok) {
      const createErr = await createRes.text();
      return { success: false, error: `Theme creation failed (${createRes.status}): ${createErr}` };
    }

    const createData = (await createRes.json()) as any;
    const newTheme = createData?.theme;

    if (!newTheme || !newTheme.id) {
      return { success: false, error: "Failed to obtain theme ID for new trial theme" };
    }

    const newThemeId = String(newTheme.id);

    // 4. Poll for theme readiness until templates/index.json is extracted by Shopify
    let attempts = 0;
    while (attempts < 25) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      attempts++;

      try {
        const checkRes = await fetch(
          `https://${shop}/admin/api/${apiVersion}/themes/${newThemeId}/assets.json?asset[key]=templates/index.json`,
          {
            headers: {
              "X-Shopify-Access-Token": accessToken,
              "Content-Type": "application/json",
            },
          }
        );
        if (checkRes.ok) {
          const checkData = (await checkRes.json()) as any;
          if (checkData?.asset?.value) {
            break;
          }
        }
      } catch {
        // Continue polling
      }
    }

    // 5. Initial cleanup: purge other ASH sections if any
    await purgeOtherAshSectionsFromTrialTheme(shop, accessToken, newThemeId, "");

    return {
      success: true,
      themeId: newThemeId,
      themeName: newTheme.name || TRIAL_THEME_NAME,
      isNew: true,
    };
  } catch (err: any) {
    console.error("[getOrCreateTrialTheme] Exception:", err);
    return { success: false, error: err?.message || "Failed to initialize trial theme" };
  }
}

/**
 * Injects the requested section into the trial theme, configures the preview environment,
 * and generates the canonical deep link into Shopify Theme Customizer.
 */
export async function setupSectionInTrialTheme(
  shop: string,
  accessToken: string,
  sectionId: string
): Promise<TrialThemeResult> {
  const section = SECTIONS.find((s) => s.id === sectionId);
  if (!section) {
    return { success: false, error: `Section "${sectionId}" not found in catalog` };
  }

  // 1. Get or create the trial theme
  const themeResult = await getOrCreateTrialTheme(shop, accessToken);
  if (!themeResult.success || !themeResult.themeId) {
    return { success: false, error: themeResult.error || "Could not setup trial theme" };
  }

  const trialThemeId = themeResult.themeId;
  const sectionFileName = section.liquidFile || `ash-${section.id}.liquid`;

  // 2. Resolve cleaned Liquid code for the section
  const liquidCode = resolveSectionLiquid(sectionId);
  if (!liquidCode) {
    return { success: false, error: `Could not resolve Liquid code for section "${sectionId}"` };
  }

  // 3. Prepare clean templates/index.json containing ONLY the tested section
  const sectionKey = `ash_${section.id.replace(/-/g, "_")}`;
  const sectionType = section.liquidFile.replace(/\.liquid$/, "");

  let sectionBlocks: Record<string, any> = {};
  let sectionBlockOrder: string[] = [];
  let sectionSettings: Record<string, any> = {};

  try {
    const schemaMatch = liquidCode.match(/\{%\s*schema\s*%\}([\s\S]*?)\{%\s*endschema\s*%\}/i);
    if (schemaMatch) {
      const parsedSchema = parseJsonSafely(schemaMatch[1].trim());
      const preset = parsedSchema?.presets?.[0];
      if (preset) {
        if (preset.settings && typeof preset.settings === "object") {
          sectionSettings = { ...preset.settings };
        }
        if (Array.isArray(preset.blocks)) {
          preset.blocks.forEach((b: any, idx: number) => {
            const bId = `preset_block_${idx + 1}`;
            sectionBlocks[bId] = {
              type: b.type,
              settings: b.settings || {},
            };
            sectionBlockOrder.push(bId);
          });
        }
      }
    }
  } catch {
    // Non-fatal, fallback to empty defaults
  }

  const sectionEntry: any = {
    type: sectionType,
    settings: sectionSettings,
  };
  if (sectionBlockOrder.length > 0) {
    sectionEntry.blocks = sectionBlocks;
    sectionEntry.block_order = sectionBlockOrder;
  }

  const cleanIndexJson = {
    sections: {
      [sectionKey]: sectionEntry,
    },
    order: [sectionKey],
  };

  // 4. Upload section liquid AND templates/index.json in PARALLEL for sub-second execution
  try {
    const [uploadRes, indexRes] = await Promise.all([
      fetch(`https://${shop}/admin/api/${apiVersion}/themes/${trialThemeId}/assets.json`, {
        method: "PUT",
        headers: {
          "X-Shopify-Access-Token": accessToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          asset: {
            key: `sections/${sectionFileName}`,
            value: liquidCode,
          },
        }),
      }),
      fetch(`https://${shop}/admin/api/${apiVersion}/themes/${trialThemeId}/assets.json`, {
        method: "PUT",
        headers: {
          "X-Shopify-Access-Token": accessToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          asset: {
            key: "templates/index.json",
            value: JSON.stringify(cleanIndexJson, null, 2),
          },
        }),
      }),
    ]);

    if (!uploadRes.ok) {
      const uploadErr = await uploadRes.text();
      console.error(`[setupSectionInTrialTheme] Asset upload failed: ${uploadRes.status}`, uploadErr);
      return { success: false, error: `Failed to inject section into trial theme (${uploadRes.status})` };
    }
    if (!indexRes.ok) {
      const indexErr = await indexRes.text();
      console.error(`[setupSectionInTrialTheme] Index template update failed: ${indexRes.status}`, indexErr);
      return { success: false, error: `Failed to update trial template (${indexRes.status})` };
    }
  } catch (err: any) {
    return { success: false, error: `Asset upload exception: ${err?.message}` };
  }

  // 5. Self-heal header-group if it was previously corrupted, and purge older ASH sections
  void (async () => {
    try {
      await purgeOtherAshSectionsFromTrialTheme(shop, accessToken, trialThemeId, sectionFileName);
      
      const headerCheckRes = await fetch(
        `https://${shop}/admin/api/${apiVersion}/themes/${trialThemeId}/assets.json?asset[key]=sections/header-group.json`,
        { headers: { "X-Shopify-Access-Token": accessToken } }
      );
      if (headerCheckRes.ok) {
        const hData = (await headerCheckRes.json()) as any;
        const val = hData?.asset?.value;
        if (!val || !val.includes('"name"')) {
          await fetch(`https://${shop}/admin/api/${apiVersion}/themes/${trialThemeId}/assets.json`, {
            method: "PUT",
            headers: { "X-Shopify-Access-Token": accessToken, "Content-Type": "application/json" },
            body: JSON.stringify({
              asset: {
                key: "sections/header-group.json",
                value: JSON.stringify({
                  name: "t:sections.header.name",
                  type: "header",
                  sections: {
                    "announcement-bar": {
                      type: "announcement-bar",
                      blocks: {
                        "announcement-bar-0": {
                          type: "announcement",
                          settings: { text: "Welcome to our store", link: "" },
                        },
                      },
                      block_order: ["announcement-bar-0"],
                      settings: {},
                    },
                    header: {
                      type: "header",
                      settings: {
                        logo_position: "middle-left",
                        menu: "main-menu",
                        menu_type_desktop: "dropdown",
                        sticky_header_type: "on-scroll-up",
                        show_line_separator: true,
                        color_scheme: "scheme-1",
                      },
                    },
                  },
                  order: ["announcement-bar", "header"],
                }, null, 2),
              },
            }),
          });
        }
      }
    } catch (_) {}
  })();

  // 6. Generate canonical deep link to Shopify Theme Editor focusing on the index template
  const shopHandle = getShopHandle(shop);
  const editorUrl = `https://admin.shopify.com/store/${shopHandle}/themes/${trialThemeId}/editor?template=index`;

  return {
    success: true,
    themeId: trialThemeId,
    themeName: themeResult.themeName || TRIAL_THEME_NAME,
    editorUrl,
    isNew: themeResult.isNew,
  };
}
