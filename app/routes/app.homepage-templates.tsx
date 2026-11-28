import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useLoaderData, useFetcher, useRevalidator, useRouteError, isRouteErrorResponse } from "react-router";
import AppErrorPage from "../components/AppErrorPage";
import React, { useState, useEffect } from "react";
import {
  Page,
  Card,
  Button,
  Modal,
  Text,
  Badge,
  BlockStack,
  InlineStack,
  Banner,
  Spinner,
  TextField,
} from "@shopify/polaris";

import { authenticate, apiVersion } from "../shopify.server";
import db from "../db.server";
import { getShopPlan } from "../subscription.server";
import { getCached, setCached, invalidateShopCache } from "../utils/cache.server";
import { SECTIONS } from "../data/sections";
import { TEMPLATE_CATEGORIES, TemplateVariant, NicheCategory, TemplateSectionItem } from "../data/templatesData";
import { useTranslation } from "react-i18next";
import { translateSectionName } from "../utils/sectionI18n";
import { translateTemplateCategory, translateTemplateVariant } from "../utils/templateI18n";
import { useMemo } from "react";
import LanguageSwitcher from "../components/LanguageSwitcher";

// ─── LOADER ────────────────────────────────────────────────────────────────────
function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const url = new URL(request.url);
  const isPurchasedSuccess = url.searchParams.get("purchased") === "1";
  const purchasedParam = url.searchParams.get("purchased_id");
  if (isPurchasedSuccess) {
    invalidateShopCache(shop);
  }

  const cacheKey = `homepage_templates_${shop}`;
  const cachedData = !isPurchasedSuccess ? getCached<any>(cacheKey) : null;
  if (cachedData) {
    return cachedData;
  }

  const { DEVELOPER_SHOPS } = await import("../subscription.server");
  const adminShopsEnv = process.env.ADMIN_SHOPS ? process.env.ADMIN_SHOPS.split(",") : [];
  const normalizedShop = shop.trim().toLowerCase();
  const isAdmin =
    DEVELOPER_SHOPS.some((s) => s.trim().toLowerCase() === normalizedShop || normalizedShop.includes(s.replace(".myshopify.com", ""))) ||
    adminShopsEnv.some((s) => s.trim().toLowerCase() === normalizedShop || normalizedShop.includes(s.replace(".myshopify.com", "")));

  const [installed, purchased, plan] = await Promise.all([
    withTimeout(
      db.installedSection.findMany({
        where: { shop, isActive: true },
        select: { sectionId: true },
      }).catch(() => []),
      3500,
      []
    ),
    withTimeout(
      db.sectionPurchase.findMany({
        where: { shop, status: "active" },
        select: { sectionId: true },
      }).catch(() => []),
      3500,
      []
    ),
    withTimeout(getShopPlan(shop).catch(() => "free"), 3500, "free"),
  ]);

  const result = {
    installedIds: installed.map((s: { sectionId: string }) => s.sectionId),
    purchasedIds: purchased.map((p: { sectionId: string }) => p.sectionId),
    purchasedParam,
    plan,
    shop,
    isAdmin,
  };

  return setCached(cacheKey, result, 60000);
};

export const shouldRevalidate = ({ formMethod, actionResult }: any) => {
  if (formMethod && formMethod !== "GET") return true;
  if (actionResult) return true;
  return false;
};

// ─── HELPER: AUTOMATIC HOMEPAGE JSON INJECTION ──────────────────────────────────
const applyTemplateToHomepageJson = async (
  shop: string,
  accessToken: string,
  targetThemeOrThemes: any,
  variantSections: TemplateSectionItem[]
) => {
  const themesToApply = Array.isArray(targetThemeOrThemes) ? targetThemeOrThemes : [targetThemeOrThemes];
  for (const t of themesToApply) {
    if (!t || t.role === "demo") continue;
    try {
      const assetsListRes = await fetch(
        `https://${shop}/admin/api/${apiVersion}/themes/${t.id}/assets.json`,
        {
          headers: {
            "X-Shopify-Access-Token": accessToken,
            "Content-Type": "application/json",
          },
        }
      );
      if (!assetsListRes.ok) continue;
      const assetsListJson = (await assetsListRes.json()) as any;
      const existingSectionFiles = new Set<string>(
        assetsListJson.assets
          ?.filter((a: any) => a.key.startsWith("sections/") && a.key.endsWith(".liquid"))
          .map((a: any) => a.key.replace("sections/", "").replace(".liquid", "")) || []
      );

      const indexRes = await fetch(
        `https://${shop}/admin/api/${apiVersion}/themes/${t.id}/assets.json?asset[key]=templates/index.json`,
        {
          headers: {
            "X-Shopify-Access-Token": accessToken,
            "Content-Type": "application/json",
          },
        }
      );
      if (!indexRes.ok) continue;
      const indexData = (await indexRes.json()) as any;
      if (!indexData?.asset?.value) continue;

      let indexJson: any = {};
      try {
        indexJson = JSON.parse(indexData.asset.value);
      } catch (e) {
        continue;
      }

      if (!indexJson.sections) indexJson.sections = {};
      if (!Array.isArray(indexJson.order)) indexJson.order = [];

      for (const [secKey, secObj] of Object.entries(indexJson.sections)) {
        const typeStr = (secObj as any)?.type;
        if (typeStr && !existingSectionFiles.has(typeStr)) {
          delete indexJson.sections[secKey];
          indexJson.order = indexJson.order.filter((k: string) => k !== secKey);
        }
      }

      const newKeysToAdd: string[] = [];
      const instanceCounts: Record<string, number> = {};
      for (const secItem of variantSections) {
        const secDef = SECTIONS.find((s) => s.id === secItem.id);
        if (!secDef) continue;
        const sectionType = secDef.liquidFile.replace(/\.liquid$/, "");
        instanceCounts[sectionType] = (instanceCounts[sectionType] || 0) + 1;
        const suffix = instanceCounts[sectionType] > 1 ? `_${instanceCounts[sectionType]}` : "";
        const uniqueKey = `sec_app_${sectionType.replace(/-/g, "_")}${suffix}`;

        indexJson.sections[uniqueKey] = {
          type: sectionType,
          settings: {},
        };

        if (!indexJson.order.includes(uniqueKey)) {
          newKeysToAdd.push(uniqueKey);
        }
      }

      if (newKeysToAdd.length > 0) {
        indexJson.order.unshift(...newKeysToAdd);
      }

      const putRes = await fetch(
        `https://${shop}/admin/api/${apiVersion}/themes/${t.id}/assets.json`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "X-Shopify-Access-Token": accessToken,
          },
          body: JSON.stringify({
            asset: { key: "templates/index.json", value: JSON.stringify(indexJson, null, 2) },
          }),
        }
      );

      if (!putRes.ok) {
        console.error("[applyTemplateToHomepageJson] PUT index.json status:", putRes.status, await putRes.text());
      }
    } catch (err) {
      console.error("[applyTemplateToHomepageJson error]", err);
    }
  }
};

// ─── HELPER: AUTOMATIC UNINSTALL & CLEANUP ─────────────────────────────────────
const removeTemplateAndSections = async (
  shop: string,
  accessToken: string,
  targetThemeOrThemes: any,
  variantSections: TemplateSectionItem[]
) => {
  const themesToRemove = Array.isArray(targetThemeOrThemes) ? targetThemeOrThemes : [targetThemeOrThemes];
  for (const t of themesToRemove) {
    if (!t || t.role === "demo") continue;
    try {
      // 1. Fetch templates/index.json and prune section keys
      const indexRes = await fetch(
        `https://${shop}/admin/api/${apiVersion}/themes/${t.id}/assets.json?asset[key]=templates/index.json`,
        {
          headers: {
            "X-Shopify-Access-Token": accessToken,
            "Content-Type": "application/json",
          },
        }
      );

      if (indexRes.ok) {
        const indexData = (await indexRes.json()) as any;
        if (indexData?.asset?.value) {
          let indexJson: any = {};
          try {
            indexJson = JSON.parse(indexData.asset.value);
          } catch (e) {}

          if (indexJson.sections && Array.isArray(indexJson.order)) {
            let modified = false;
            for (const secItem of variantSections) {
              const secDef = SECTIONS.find((s) => s.id === secItem.id);
              if (!secDef) continue;
              const sectionType = secDef.liquidFile.replace(/\.liquid$/, "");
              const baseKey = `sec_app_${sectionType.replace(/-/g, "_")}`;

              for (const existingKey of Object.keys(indexJson.sections)) {
                if (existingKey === baseKey || existingKey.startsWith(`${baseKey}_`)) {
                  delete indexJson.sections[existingKey];
                  modified = true;
                }
              }
              indexJson.order = indexJson.order.filter(
                (k: string) => k !== baseKey && !k.startsWith(`${baseKey}_`)
              );
            }

            if (modified) {
              await fetch(
                `https://${shop}/admin/api/${apiVersion}/themes/${t.id}/assets.json`,
                {
                  method: "PUT",
                  headers: {
                    "Content-Type": "application/json",
                    "X-Shopify-Access-Token": accessToken,
                  },
                  body: JSON.stringify({
                    asset: { key: "templates/index.json", value: JSON.stringify(indexJson, null, 2) },
                  }),
                }
              );
            }
          }
        }
      }

      // 2. Delete section liquid asset files from theme
      for (const secItem of variantSections) {
        const secDef = SECTIONS.find((s) => s.id === secItem.id);
        if (!secDef) continue;
        const liquidKey = `sections/${secDef.liquidFile}`;

        await fetch(
          `https://${shop}/admin/api/${apiVersion}/themes/${t.id}/assets.json?asset[key]=${encodeURIComponent(liquidKey)}`,
          {
            method: "DELETE",
            headers: {
              "X-Shopify-Access-Token": accessToken,
              "Content-Type": "application/json",
            },
          }
        );
      }
    } catch (err) {
      console.error("[removeTemplateAndSections error]", err);
    }
  }
};

// ─── ACTION ────────────────────────────────────────────────────────────────────
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const shop = session.shop;
  invalidateShopCache(shop);
  const accessToken = session.accessToken;
  const formData = await request.formData();
  const actionType = formData.get("actionType") as string;

  if (actionType === "install_section") {
    const sectionId = formData.get("sectionId") as string;
    const isTemplateRecord = formData.get("isTemplateRecord") === "true";
    const templateVariantId = formData.get("templateVariantId") as string;

    if (!accessToken) {
      return { error: "No access token in session." };
    }

    const themeRes = await fetch(
      `https://${shop}/admin/api/${apiVersion}/themes.json`,
      {
        headers: {
          "X-Shopify-Access-Token": accessToken,
          "Content-Type": "application/json",
        },
      }
    );
    if (!themeRes.ok) {
      return { error: "Could not fetch themes" };
    }

    const themeJson = (await themeRes.json()) as any;
    const allThemes: any[] = themeJson?.themes || [];
    const mainTheme = allThemes.find((t: any) => t.role === "main") || allThemes[0];
    const themeNumericId = mainTheme ? String(mainTheme.id) : "";

    if (isTemplateRecord && templateVariantId) {
      const templateDbId = `template_${templateVariantId}`;

      let targetVariant: TemplateVariant | undefined;
      for (const cat of TEMPLATE_CATEGORIES) {
        const found = cat.variants?.find((v) => v.id === templateVariantId);
        if (found) {
          targetVariant = found;
          break;
        }
      }

      if (targetVariant) {
        const { DEVELOPER_SHOPS } = await import("../subscription.server");
        const adminShopsEnv = process.env.ADMIN_SHOPS ? process.env.ADMIN_SHOPS.split(",") : [];
        const normalizedShop = shop.trim().toLowerCase();
        const isAdmin =
          DEVELOPER_SHOPS.some((s) => s.trim().toLowerCase() === normalizedShop || normalizedShop.includes(s.replace(".myshopify.com", ""))) ||
          adminShopsEnv.some((s) => s.trim().toLowerCase() === normalizedShop || normalizedShop.includes(s.replace(".myshopify.com", "")));

        const isFreeTemplate = !targetVariant.price || targetVariant.price === 0;

        // Security paywall: Non-admin stores MUST have an active one-time purchase in DB for paid templates (unless already installed)
        const isAlreadyInstalled = await db.installedSection.findFirst({
          where: { shop, sectionId: templateDbId, isActive: true },
        });
        if (!isAdmin && !isFreeTemplate && !isAlreadyInstalled) {
          const purchaseRecord = await db.sectionPurchase.findFirst({
            where: { shop, sectionId: templateDbId, status: "active" },
          });
          if (!purchaseRecord) {
            return { error: `Please purchase ${targetVariant.name} ($12) before installing.` };
          }
        }

        const copyrightHeader = `{%- comment -%}
  ============================================================================
  © Copyright 2026 Prime Section Hub (Mitul Zalavadiya). All Rights Reserved.
  Protected under International Copyright Laws & Shopify Partner Policy.
  Unauthorized copying, redistribution, or reselling is strictly prohibited.
  ============================================================================
{%- endcomment -%}\n`;

        const parseJsonSafely = (jsonString: string) => {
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
        };

        const cleanNativeSchema = (code: string) => {
          let processed = code.replace(/({%\s*schema\s*%})([\s\S]*?)({%\s*endschema\s*%})/gi, (match, open, body, close) => {
            try {
              const parsed = parseJsonSafely(body);
              delete parsed.target;
              delete parsed.available_if;
              delete parsed.stylesheet;
              delete parsed.javascript;
              if (!parsed.presets || parsed.presets.length === 0) {
                parsed.presets = [{ name: parsed.name, category: "Custom Sections" }];
              }
              return `${open}${JSON.stringify(parsed, null, 2)}\n${close}`;
            } catch (e) {
              return match;
            }
          });

          processed = processed.replace(/({%-?\s*style\s*-?%}|<style[^>]*>)([\s\S]*?)({%-?\s*endstyle\s*-?%}|<\/style>)/gi, (m, open, css, close) => {
            const liquidTokens: string[] = [];
            const protectedCss = css.replace(/({%-?[\s\S]*?-?%}|{{-?[\s\S]*?-?}})/g, (match: string) => {
              liquidTokens.push(match);
              return `__LIQUID_TOK_${liquidTokens.length - 1}__`;
            });
            const minCss = protectedCss
              .replace(/\/\*[\s\S]*?\*\//g, '')
              .replace(/\s+/g, ' ')
              .replace(/\s*([{}:;,])\s*/g, '$1')
              .trim();
            let restored = minCss.replace(/__LIQUID_TOK_(\d+)__/g, (_: string, index: string) => liquidTokens[Number(index)]);
            restored = restored
              .replace(/{\s*{%/g, '{ {%')
              .replace(/{\s*{{/g, '{ {{');
            return `${open}\n${restored}\n${close}`;
          });

          if (!processed.includes("© Copyright 2026 Prime Section Hub")) {
            processed = copyrightHeader + processed;
          }

          return processed;
        };

        const { getSectionLiquidCode } = await import("../data/sections.server");

          // Upload all Liquid section files belonging to this template stack to main theme
          if (mainTheme) {
            for (const secItem of targetVariant.sections) {
              const secDef = SECTIONS.find((s) => s.id === secItem.id);
              if (!secDef) continue;
              const rawCode = getSectionLiquidCode(secItem.id);
              if (!rawCode) continue;
              const cleanCode = cleanNativeSchema(rawCode);

              try {
                await fetch(
                  `https://${shop}/admin/api/${apiVersion}/themes/${mainTheme.id}/assets.json`,
                  {
                    method: "PUT",
                    headers: {
                      "Content-Type": "application/json",
                      "X-Shopify-Access-Token": accessToken,
                    },
                    body: JSON.stringify({
                      asset: { key: `sections/${secDef.liquidFile}`, value: cleanCode },
                    }),
                  }
                );
              } catch (e) {}
            }

            await applyTemplateToHomepageJson(shop, accessToken, mainTheme, targetVariant.sections);
          }
      }

      try {
        await db.installedSection.upsert({
          where: { shop_sectionId: { shop, sectionId: templateDbId } },
          create: {
            shop,
            sectionId: templateDbId,
            sectionName: `Template (${templateVariantId})`,
            category: "homepage_template",
            isActive: true,
          },
          update: { isActive: true },
        });
        const deepLink = `https://${shop}/admin/themes/${themeNumericId}/editor`;
        return { success: true, isTemplateRecord: true, templateDbId, deepLink };
      } catch (err: any) {
        return { error: err.message || "Failed to record template install" };
      }
    }

    const section = SECTIONS.find((s) => s.id === sectionId);
    if (!section) return { error: `Section ${sectionId} not found` };

    try {
      const copyrightHeader = `{%- comment -%}
  ============================================================================
  © Copyright 2026 Prime Section Hub (Mitul Zalavadiya). All Rights Reserved.
  Protected under International Copyright Laws & Shopify Partner Policy.
  Unauthorized copying, redistribution, or reselling is strictly prohibited.
  ============================================================================
{%- endcomment -%}\n`;

      const parseJsonSafely = (jsonString: string) => {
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
      };

      const cleanNativeSchema = (code: string) => {
        let processed = code.replace(/({%\s*schema\s*%})([\s\S]*?)({%\s*endschema\s*%})/gi, (match, open, body, close) => {
          try {
            const parsed = parseJsonSafely(body);
            delete parsed.target;
            delete parsed.available_if;
            delete parsed.stylesheet;
            delete parsed.javascript;
            if (!parsed.presets || parsed.presets.length === 0) {
              parsed.presets = [{ name: parsed.name, category: "Custom Sections" }];
            }
            return `${open}${JSON.stringify(parsed, null, 2)}\n${close}`;
          } catch (e) {
            return match;
          }
        });

        processed = processed.replace(/({%-?\s*style\s*-?%}|<style[^>]*>)([\s\S]*?)({%-?\s*endstyle\s*-?%}|<\/style>)/gi, (m, open, css, close) => {
          const liquidTokens: string[] = [];
          const protectedCss = css.replace(/({%-?[\s\S]*?-?%}|{{-?[\s\S]*?-?}})/g, (match: string) => {
            liquidTokens.push(match);
            return `__LIQUID_TOK_${liquidTokens.length - 1}__`;
          });
          const minCss = protectedCss
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/\s+/g, ' ')
            .replace(/\s*([{}:;,])\s*/g, '$1')
            .trim();
          let restored = minCss.replace(/__LIQUID_TOK_(\d+)__/g, (_: string, index: string) => liquidTokens[Number(index)]);
          restored = restored
            .replace(/{\s*{%/g, '{ {%')
            .replace(/{\s*{{/g, '{ {{');
          return `${open}\n${restored}\n${close}`;
        });

        if (!processed.includes("© Copyright 2026 Prime Section Hub")) {
          processed = copyrightHeader + processed;
        }

        return processed;
      };

      const { getSectionLiquidCode } = await import("../data/sections.server");
      const rawLiquidCode = getSectionLiquidCode(sectionId);
      const cleanCode = cleanNativeSchema(rawLiquidCode);

      if (rawLiquidCode && accessToken) {
        await Promise.all(
          allThemes.map(async (t: any) => {
            if (t.role === "demo") return;
            await fetch(
              `https://${shop}/admin/api/${apiVersion}/themes/${t.id}/assets.json`,
              {
                method: "PUT",
                headers: {
                  "Content-Type": "application/json",
                  "X-Shopify-Access-Token": accessToken,
                },
                body: JSON.stringify({
                  asset: { key: `sections/${section.liquidFile}`, value: cleanCode },
                }),
              }
            );
          })
        );
      }

      const { setPaidSectionMetafield } = await import("../subscription.server");
      await setPaidSectionMetafield(admin, sectionId, true);

      const deepLink = `https://${shop}/admin/themes/${themeNumericId}/editor`;
      return { success: true, sectionId, sectionName: section.name, deepLink };
    } catch (err: any) {
      console.error("[homepage-templates install_section error]", err);
      return { error: err.message || "Failed to install section" };
    }
  }

  if (actionType === "uninstall_template") {
    const templateVariantId = formData.get("templateVariantId") as string;
    if (!accessToken) return { error: "No access token." };

    const themeRes = await fetch(
      `https://${shop}/admin/api/${apiVersion}/themes.json`,
      {
        headers: {
          "X-Shopify-Access-Token": accessToken,
          "Content-Type": "application/json",
        },
      }
    );
    if (!themeRes.ok) return { error: "Could not fetch themes" };
    const themeJson = (await themeRes.json()) as any;
    const allThemes: any[] = themeJson?.themes || [];
    const mainTheme = allThemes.find((t: any) => t.role === "main") || allThemes[0];
    const themeNumericId = mainTheme ? String(mainTheme.id) : "";

    let targetVariant: TemplateVariant | undefined;
    for (const cat of TEMPLATE_CATEGORIES) {
      const found = cat.variants?.find((v) => v.id === templateVariantId);
      if (found) {
        targetVariant = found;
        break;
      }
    }

    if (!targetVariant) return { error: `Template variant ${templateVariantId} not found` };

    // Remove sections & liquid files from main theme
    await removeTemplateAndSections(shop, accessToken, mainTheme, targetVariant.sections);

    const templateDbId = `template_${templateVariantId}`;
    try {
      await db.installedSection.deleteMany({
        where: { shop, sectionId: templateDbId },
      });

      const deepLink = `https://${shop}/admin/themes/${themeNumericId}/editor`;
      return {
        success: true,
        uninstalledTemplateId: templateDbId,
        uninstalledVariantName: targetVariant.name,
        deepLink,
      };
    } catch (err: any) {
      return { error: err.message || "Failed to uninstall template" };
    }
  }

  if (actionType === "custom_request") {
    const reqName = (formData.get("reqName") as string) || "Custom Homepage Template";
    const reqDesc = (formData.get("reqDesc") as string) || "";
    const reqType = (formData.get("reqType") as string) || "Custom Request";

    try {
      await db.customSectionRequest.create({
        data: {
          shop,
          description: `[HOMEPAGE TEMPLATE REQUEST - ${reqType}]\nName: ${reqName}\nDescription: ${reqDesc}`,
        },
      });

      return { success: true, customSubmitted: true };
    } catch (err: any) {
      return { error: err.message || "Failed to submit custom request" };
    }
  }

  return { error: "Invalid action" };
};

export default function HomepageTemplatesPage() {
  const { t, i18n } = useTranslation();
  const { installedIds: initialInstalled, purchasedIds: initialPurchased = [], purchasedParam, plan, isAdmin, shop } = useLoaderData<typeof loader>();
  const [selectedTemplateForModal, setSelectedTemplateForModal] = useState<TemplateVariant | null>(null);
  const [purchasedSet, setPurchasedSet] = useState<Set<string>>(new Set(initialPurchased));
  const billingFetcher = useFetcher<any>();

  useEffect(() => {
    if (purchasedParam) {
      setPurchasedSet((prev) => new Set([...prev, purchasedParam]));
      setToastMessage(t("toasts.section_unlocked") || "Template unlocked successfully!");
      setTimeout(() => setToastMessage(null), 4000);
    }
  }, [purchasedParam]);

  useEffect(() => {
    const bd = billingFetcher.data as any;
    if (!bd) return;
    if (bd.success && bd.purchased) {
      setPurchasedSet((p) => new Set([...p, bd.sectionId]));
      setToastMessage(`${bd.sectionName || "Template"} unlocked successfully!`);
      setTimeout(() => setToastMessage(null), 3500);
      if (selectedTemplateForModal && `template_${selectedTemplateForModal.id}` === bd.sectionId) {
        startBatchInstall(selectedTemplateForModal);
      }
    }
    if (bd.success && bd.confirmationUrl) {
      if (typeof window !== "undefined") {
        try {
          window.open(bd.confirmationUrl, "_top");
        } catch (_) {
          window.location.href = bd.confirmationUrl;
        }
      }
    }
  }, [billingFetcher.data]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedTemplateForModal(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const translatedCategories = useMemo(
    () =>
      TEMPLATE_CATEGORIES.map((cat) => ({
        ...cat,
        ...translateTemplateCategory(cat, t),
        variants: (cat.variants || []).map((v) => ({
          ...v,
          ...translateTemplateVariant(v, t),
        })),
      })),
    [t, i18n.language]
  );

  const allCategory = useMemo(
    (): NicheCategory => ({
      id: "all",
      name: t("templates.all_templates"),
      description: t("templates.all_desc"),
      status: "active",
    }),
    [t, i18n.language]
  );
  const fetcher = useFetcher<any>();
  const customFetcher = useFetcher<any>();
  const revalidator = useRevalidator();

  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => {
    setIsMounted(true);
  }, []);

  const [installedSet, setInstalledSet] = useState<Set<string>>(new Set(initialInstalled));
  const [selectedCategory, setSelectedCategory] = useState<NicheCategory | null>(null);
  useEffect(() => {
    setSelectedCategory((prev) => (prev?.id === "all" || !prev ? allCategory : prev));
  }, [allCategory]);

  const [installingVariant, setInstallingVariant] = useState<TemplateVariant | null>(null);
  const [uninstallingVariant, setUninstallingVariant] = useState<TemplateVariant | null>(null);
  const [installProgress, setInstallProgress] = useState<{
    currentStep: number;
    totalSteps: number;
    completedSections: string[];
    currentSectionName: string;
    isFinished: boolean;
    deepLink: string;
  }>({
    currentStep: 0,
    totalSteps: 0,
    completedSections: [],
    currentSectionName: "",
    isFinished: false,
    deepLink: "",
  });

  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [completedVariant, setCompletedVariant] = useState<TemplateVariant | null>(null);

  const [isUninstallGuideOpen, setIsUninstallGuideOpen] = useState<boolean>(false);
  const [uninstallDeepLink, setUninstallDeepLink] = useState<string>("");
  const [uninstalledVariantName, setUninstalledVariantName] = useState<string>("");

  const [isRequestModalOpen, setIsRequestModalOpen] = useState<boolean>(false);
  const [requestType, setRequestType] = useState<string>("Custom Category");
  const [reqName, setReqName] = useState<string>("");
  const [reqDesc, setReqDesc] = useState<string>("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [interestRegistered, setInterestRegistered] = useState<boolean>(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [favoriteTemplates, setFavoriteTemplates] = useState<Set<string>>(new Set());
  const [isSectionsExpandedInModal, setIsSectionsExpandedInModal] = useState<boolean>(false);

  const toggleSectionsExpanded = (variantId: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(variantId)) next.delete(variantId);
      else next.add(variantId);
      return next;
    });
  };

  const startBatchInstall = (variant: TemplateVariant) => {
    const isFree = !variant.price || variant.price === 0;
    const isUnlocked = isFree || purchasedSet.has(`template_${variant.id}`) || installedSet.has(`template_${variant.id}`) || isAdmin;

    if (!isUnlocked) {
      billingFetcher.submit(
        {
          actionType: "purchase_section",
          sectionId: `template_${variant.id}`,
          price: String(variant.price || 12),
          sectionName: variant.name,
        },
        { method: "POST", action: "/app/billing" }
      );
      return;
    }

    const sectionsToInstall = variant.sections.map((s: TemplateSectionItem) => s.id);
    setInstallingVariant(variant);
    setInstallProgress({
      currentStep: 0,
      totalSteps: sectionsToInstall.length,
      completedSections: [],
      currentSectionName: variant.sections[0]?.name || "",
      isFinished: false,
      deepLink: "",
    });

    fetcher.submit(
      { actionType: "install_section", sectionId: sectionsToInstall[0] },
      { method: "POST" }
    );
  };

  const startUninstallTemplate = (variant: TemplateVariant) => {
    setUninstallingVariant(variant);
    fetcher.submit(
      { actionType: "uninstall_template", templateVariantId: variant.id },
      { method: "POST" }
    );
  };

  useEffect(() => {
    if (!fetcher.data) return;

    if (fetcher.data.success) {
      if (fetcher.data.uninstalledTemplateId) {
        const templateDbId = fetcher.data.uninstalledTemplateId;
        const deepLink = fetcher.data.deepLink || "";
        const vName = fetcher.data.uninstalledVariantName || "Template";

        setInstalledSet((prev) => {
          const next = new Set(prev);
          next.delete(templateDbId);
          return next;
        });
        setUninstallingVariant(null);
        setUninstallDeepLink(deepLink);
        setUninstalledVariantName(vName);
        setIsUninstallGuideOpen(true);
        revalidator.revalidate();
        return;
      }

      if (fetcher.data.isTemplateRecord && installingVariant) {
        const templateDbId = fetcher.data.templateDbId;
        const deepLink = fetcher.data.deepLink || installProgress.deepLink;
        setInstalledSet((prev) => new Set([...prev, templateDbId]));

        setInstallProgress((prev) => ({
          ...prev,
          isFinished: true,
          deepLink,
        }));

        setCompletedVariant(installingVariant);
        setInstallingVariant(null);
        setIsGuideOpen(true);
        revalidator.revalidate();
        return;
      }

      if (installingVariant) {
        const sectionId = fetcher.data.sectionId;
        const deepLink = fetcher.data.deepLink || installProgress.deepLink;

        const nextStep = installProgress.currentStep + 1;
        const sectionsList = installingVariant.sections;

        if (nextStep < sectionsList.length) {
          const nextSection = sectionsList[nextStep];
          setInstallProgress((prev) => ({
            ...prev,
            currentStep: nextStep,
            completedSections: [...prev.completedSections, sectionId],
            currentSectionName: nextSection.name,
            deepLink,
          }));

          fetcher.submit(
            { actionType: "install_section", sectionId: nextSection.id },
            { method: "POST" }
          );
        } else {
          setInstallProgress((prev) => ({
            ...prev,
            currentStep: sectionsList.length,
            completedSections: [...prev.completedSections, sectionId],
            currentSectionName: "Injecting All Sections onto Homepage Live...",
            deepLink,
          }));

          fetcher.submit(
            {
              actionType: "install_section",
              isTemplateRecord: "true",
              templateVariantId: installingVariant.id,
            },
            { method: "POST" }
          );
        }
      }
    } else if (fetcher.data.error) {
      setToastMessage(`Error: ${fetcher.data.error}`);
      setTimeout(() => setToastMessage(null), 4000);
      setInstallingVariant(null);
      setUninstallingVariant(null);
    }
  }, [fetcher.data]);

  const handleCustomRequestSubmit = () => {
    customFetcher.submit(
      { actionType: "custom_request", reqType: requestType, reqName, reqDesc },
      { method: "POST" }
    );
    setIsRequestModalOpen(false);
    setReqName("");
    setReqDesc("");
    setToastMessage("Your request has been submitted successfully!");
    setTimeout(() => setToastMessage(null), 4000);
  };

  return (
    <Page fullWidth>
      <div style={{ position: 'relative', width: '100%', minHeight: 'calc(100vh - 80px)' }}>
        <style>{`
        /* ── RESET & BASE ── */
        *, *::before, *::after { box-sizing: border-box; }

        /* ── CONTAINER ── */
        .ht-container {
          max-width: 1200px;
          padding: 0 16px;
          margin: 0 auto;
        }

        /* ── HERO HEADER ── */
        .ht-header {
          text-align: center;
          max-width: 720px;
          margin: 24px auto 28px auto;
          padding: 0 12px;
        }
        .ht-label {
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: #6b7280;
          margin-bottom: 10px;
          display: block;
        }
        .ht-title {
          font-size: clamp(22px, 3.5vw, 38px);
          font-weight: 800;
          line-height: 1.15;
          color: #0f172a;
          margin: 0 0 10px 0;
          letter-spacing: -0.025em;
        }
        .ht-subtext {
          font-size: 14px;
          line-height: 1.65;
          color: #64748b;
          max-width: 580px;
          margin: 0 auto;
        }

        /* ── WATCH TUTORIAL BUTTON ── */
        .ht-tutorial-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 18px;
          border-radius: 999px;
          background: #ffffff;
          color: #0f172a;
          border: 1.5px solid #e2e8f0;
          font-size: 13px;
          font-weight: 700;
          text-decoration: none;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          cursor: pointer;
        }
        .ht-tutorial-btn:hover {
          background: #f8fafc;
          border-color: #cbd5e1;
          color: #0f172a;
          transform: translateY(-1px);
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
        }

        /* ── VIDEO WALKTHROUGH BANNER ── */
        .ht-video-banner {
          max-width: 860px;
          margin: 0 auto 32px auto;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 20px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
          text-align: center;
        }
        .ht-video-header {
          margin-bottom: 14px;
        }
        .ht-video-tag {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: #008060;
          background: #e6f4ea;
          padding: 4px 10px;
          border-radius: 20px;
          display: inline-block;
          margin-bottom: 8px;
        }
        .ht-video-heading {
          font-size: 17px;
          font-weight: 700;
          color: #0f172a;
          margin: 0;
        }
        .ht-video-embed-wrapper {
          position: relative;
          width: 100%;
          padding-bottom: 56.25%;
          height: 0;
          border-radius: 12px;
          overflow: hidden;
          background: #0f172a;
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
        }
        .ht-video-iframe {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          border: 0;
          border-radius: 12px;
        }

        /* ── POLARIS SHOPIFY ADMIN CATEGORY TABS ── */
        .ht-category-selector-container {
          background: #ffffff;
          border: 1px solid #e1e3e5;
          border-radius: 10px;
          padding: 6px 10px;
          margin: 0 auto 24px auto;
          display: flex;
          align-items: center;
          gap: 12px;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
        }
        .ht-cat-label {
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.05em;
          color: #616161;
          text-transform: uppercase;
          padding-left: 6px;
          white-space: nowrap;
          flex-shrink: 0;
        }
        .ht-cat-tabs-list {
          display: flex;
          align-items: center;
          gap: 4px;
          overflow-x: auto;
          scrollbar-width: none;
          -ms-overflow-style: none;
          padding: 2px 0;
          flex: 1;
        }
        .ht-cat-tabs-list::-webkit-scrollbar {
          display: none;
        }
        .ht-cat-tab-btn {
          background: transparent;
          border: 1px solid transparent;
          border-radius: 8px;
          padding: 6px 14px;
          font-size: 13px;
          font-weight: 500;
          color: #4a4a4a;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          white-space: nowrap;
          flex-shrink: 0;
          transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
          user-select: none;
        }
        .ht-cat-tab-btn:hover {
          background: #f1f2f4;
          color: #1a1a1a;
        }
        .ht-cat-tab-btn.active {
          background: #303030;
          color: #ffffff;
          border-color: #303030;
          font-weight: 600;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
        }
        .ht-tab-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #008060;
          flex-shrink: 0;
        }
        .ht-cat-tab-btn.active .ht-tab-dot {
          background: #34d399;
        }
        .ht-tab-badge-soon {
          font-size: 10px;
          font-weight: 600;
          text-transform: uppercase;
          background: #e3e3e3;
          color: #616161;
          padding: 1px 6px;
          border-radius: 4px;
          letter-spacing: 0.02em;
        }
        .ht-cat-tab-btn.active .ht-tab-badge-soon {
          background: rgba(255, 255, 255, 0.2);
          color: #ffffff;
        }

        /* ── VARIANTS SECTION ── */
        .ht-variants-section {
          width: 100%;
          margin: 0 auto 40px auto;
        }
        .ht-variants-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
          margin-top: 16px;
        }
        @media (max-width: 1400px) {
          .ht-variants-grid { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 640px) {
          .ht-variants-grid { grid-template-columns: 1fr; gap: 16px; }
        }

        /* ── TEMPLATE CARD ── */
        .ht-variant-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 18px;
          overflow: hidden;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
          display: flex;
          flex-direction: column;
          transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
          cursor: pointer;
          position: relative;
        }
        .ht-variant-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 14px 34px rgba(0, 0, 0, 0.1);
          border-color: #cbd5e1;
        }

        /* ── CARD HOVER QUICK VIEW OVERLAY ── */
        .ht-card-hover-actions {
          position: absolute;
          inset: 0;
          background: rgba(15, 23, 42, 0.15);
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.2s ease;
          z-index: 12;
        }
        .ht-variant-card:hover .ht-card-hover-actions {
          opacity: 1;
        }
        .ht-card-quick-view-btn {
          background: rgba(255, 255, 255, 0.95);
          backdrop-filter: blur(8px);
          color: #0f172a;
          font-size: 13px;
          font-weight: 700;
          padding: 10px 22px;
          border-radius: 30px;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
          display: inline-flex;
          align-items: center;
          gap: 8px;
          transform: translateY(6px);
          transition: all 0.2s ease;
        }
        .ht-variant-card:hover .ht-card-quick-view-btn {
          transform: translateY(0);
        }

        /* ── CARD FOOTER BAR (EXACTLY LIKE EXPLORE SECTIONS) ── */
        .ht-card-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 13px 16px;
          background: #ffffff;
          gap: 10px;
          border-top: 1px solid #f3f4f6;
        }
        .ht-card-footer-name {
          font-size: 14px;
          font-weight: 600;
          color: #1f2937;
          letter-spacing: -0.01em;
          margin: 0;
          line-height: 1.35;
          flex: 1;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .ht-card-footer-meta {
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
        }
        .ht-card-footer-price {
          font-size: 13.5px;
          font-weight: 700;
          letter-spacing: -0.01em;
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
        }
        .ht-card-footer-price--free {
          color: #108043;
        }
        .ht-card-footer-price--paid {
          color: #202223;
          font-weight: 700;
        }
        .ht-status-tag {
          font-size: 11px;
          font-weight: 700;
          padding: 3px 8px;
          border-radius: 6px;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          white-space: nowrap;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }
        .ht-status-tag--installed {
          background: #e2f1e8;
          color: #108043;
        }

        /* ── TEMPLATE DETAIL MODAL OVERLAY ── */
        .ht-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 99999;
          background: rgba(15, 23, 42, 0.65);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          animation: htFadeIn 0.2s ease-out;
        }
        @keyframes htFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        .ht-modal-dialog {
          background: #ffffff;
          border-radius: 16px;
          width: 95vw;
          max-width: 1220px;
          height: 90vh;
          max-height: 850px;
          display: flex;
          flex-direction: column;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
          overflow: hidden;
          animation: htSlideUp 0.22s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes htSlideUp {
          from { opacity: 0; transform: translateY(16px) scale(0.99); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        .ht-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 16px 24px;
          border-bottom: 1px solid #e5e7eb;
          background: #ffffff;
          flex-shrink: 0;
        }
        .ht-modal-title {
          font-size: 18px;
          font-weight: 800;
          color: #111827;
          letter-spacing: -0.02em;
          margin: 0;
        }
        .ht-modal-close-btn {
          background: transparent;
          border: none;
          width: 32px;
          height: 32px;
          border-radius: 6px;
          color: #4b5563;
          font-size: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .ht-modal-close-btn:hover {
          background: #f3f4f6;
          color: #111827;
        }

        .ht-modal-content {
          display: grid;
          grid-template-columns: minmax(0, 1.4fr) 390px;
          gap: 20px;
          padding: 20px;
          flex: 1;
          min-height: 0;
          overflow: hidden;
          background: #ffffff;
        }
        @media (max-width: 960px) {
          .ht-modal-content {
            grid-template-columns: 1fr;
            overflow-y: auto;
          }
        }

        /* ── PREVIEW COLUMN (LIGHT GRAY SPACIOUS VIEWPORT) ── */
        .ht-modal-preview-col {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          display: flex;
          flex-direction: column;
          align-items: center;
          overflow-y: auto;
          overflow-x: hidden;
          padding: 16px;
          position: relative;
          scrollbar-width: thin;
          scrollbar-color: #cbd5e1 #f8fafc;
        }

        .ht-modal-preview-img-scroll {
          width: 100%;
          height: auto;
          display: block;
          border-radius: 8px;
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.05);
        }

        /* ── SIDEBAR CARD (MATCHING REFERENCE EXACTLY) ── */
        .ht-modal-sidebar {
          display: flex;
          flex-direction: column;
          overflow-y: auto;
          scrollbar-width: thin;
        }
        .ht-ref-card {
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          padding: 20px;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
          display: flex;
          flex-direction: column;
        }
        .ht-ref-primary-btn {
          width: 100%;
          padding: 12px 18px;
          border-radius: 8px;
          background: #2b2b2b;
          color: #ffffff;
          font-size: 14px;
          font-weight: 600;
          border: none;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
          transition: all 0.15s ease;
        }
        .ht-ref-primary-btn:hover {
          background: #171717;
          transform: translateY(-1px);
        }
        .ht-ref-secondary-btn {
          padding: 9px 12px;
          border-radius: 8px;
          border: 1px solid #d1d5db;
          background: #ffffff;
          color: #374151;
          font-size: 13px;
          font-weight: 600;
          text-decoration: none;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .ht-ref-secondary-btn:hover {
          background: #f9fafb;
          border-color: #9ca3af;
          color: #111827;
        }

        /* ── PREVIEW IMAGE AREA ── */
        .ht-variant-preview-wrap {
          width: 100%;
          height: 500px;
          overflow: hidden;
          position: relative;
          background: #f1f5f9;
          border-bottom: 1px solid #e2e8f0;
          cursor: pointer;
        }
        @media (max-width: 1024px) {
          .ht-variant-preview-wrap { height: 420px; }
        }
        @media (max-width: 640px) {
          .ht-variant-preview-wrap { height: 340px; }
        }
        .ht-variant-preview-img {
          width: 100%;
          height: auto;
          display: block;
          position: absolute;
          top: 0;
          left: 0;
          transform: translateY(0);
          transition: transform 0.4s ease-out;
        }
        .ht-variant-preview-wrap:hover .ht-variant-preview-img {
          transform: translateY(calc(500px - 100%));
          transition: transform 11s linear;
        }
        @media (max-width: 1024px) {
          .ht-variant-preview-wrap:hover .ht-variant-preview-img {
            transform: translateY(calc(420px - 100%));
            transition: transform 10s linear;
          }
        }
        @media (max-width: 640px) {
          .ht-variant-preview-wrap:hover .ht-variant-preview-img {
            transform: translateY(calc(340px - 100%));
            transition: transform 9s linear;
          }
        }

        /* ── BADGE CIRCLE ── */
        .ht-badge-circle {
          position: absolute;
          top: 14px;
          right: 14px;
          width: 42px;
          height: 42px;
          border-radius: 50%;
          color: #ffffff;
          font-weight: 800;
          font-size: 10.5px;
          letter-spacing: 0.04em;
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 10;
        }
        .ht-badge-circle--new {
          background: linear-gradient(135deg, #ff2d55 0%, #e11d48 100%);
          box-shadow: 0 4px 12px rgba(255,45,85,0.38);
        }
        .ht-badge-circle--hot {
          background: linear-gradient(135deg, #ff6b00 0%, #ff1744 100%);
          box-shadow: 0 4px 12px rgba(255,107,0,0.42);
        }

        /* ── HEADER / FOOTER INCLUSION TAG ── */
        .ht-header-footer-tag {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 11.5px;
          font-weight: 600;
          padding: 6px 10px;
          border-radius: 6px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          color: #334155;
          margin-top: 10px;
          line-height: 1.4;
        }

        /* ── HOVER HINT PILL ── */
        .ht-hover-hint {
          position: absolute;
          bottom: 12px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(15,23,42,0.82);
          backdrop-filter: blur(6px);
          color: #ffffff;
          font-size: 11px;
          font-weight: 600;
          padding: 5px 14px;
          border-radius: 20px;
          pointer-events: none;
          opacity: 1;
          transition: opacity 0.25s ease;
          z-index: 10;
          white-space: nowrap;
        }
        .ht-variant-preview-wrap:hover .ht-hover-hint {
          opacity: 0;
        }

        /* ── CARD BODY ── */
        .ht-variant-body {
          padding: 20px;
          display: flex;
          flex-direction: column;
          flex: 1;
          gap: 0;
        }

        /* ── SECTIONS ACCORDION ── */
        .ht-section-chip-list {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: 8px;
          margin-bottom: 4px;
        }
        .ht-chip {
          font-size: 12px;
          font-weight: 500;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          color: #475569;
          padding: 4px 10px;
          border-radius: 6px;
          display: inline-flex;
          align-items: center;
        }
        .ht-sections-accordion-btn {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 8px 12px;
          cursor: pointer;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.06em;
          color: #64748b;
          text-transform: uppercase;
          transition: background 0.15s, border-color 0.15s;
          margin-top: 12px;
        }
        .ht-sections-accordion-btn:hover {
          background: #f1f5f9;
          border-color: #cbd5e1;
          color: #334155;
        }
        .ht-accordion-arrow {
          font-size: 14px;
          transition: transform 0.2s ease;
          display: inline-block;
          line-height: 1;
        }
        .ht-accordion-arrow.open {
          transform: rotate(180deg);
        }

        /* ── CUSTOM REQUEST BANNER ── */
        .ht-custom-banner {
          background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 28px 32px;
          margin: 0 auto 48px auto;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          flex-wrap: wrap;
        }
        @media (max-width: 640px) {
          .ht-custom-banner { padding: 20px; flex-direction: column; align-items: flex-start; }
        }
        .ht-custom-title {
          font-size: 18px;
          font-weight: 700;
          color: #0f172a;
          margin: 0 0 5px 0;
        }
        .ht-custom-sub {
          font-size: 13px;
          color: #64748b;
          margin: 0;
          line-height: 1.5;
        }

        /* ── INSTALL PROGRESS STEPS ── */
        .ht-step-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 14px;
          border-radius: 8px;
          background: #f8fafc;
          border: 1px solid #f1f5f9;
          margin-bottom: 6px;
        }
        .ht-step-num {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: #e2e8f0;
          color: #334155;
          font-size: 11px;
          font-weight: 700;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        /* ── RESPONSIVE TEXT OVERFLOW ── */
        @media (max-width: 480px) {
          .ht-header { margin: 16px auto 20px auto; }
          .ht-title { font-size: 22px; }
          .ht-subtext { font-size: 13px; }
          .ht-variant-body { padding: 16px; }
          .ht-cat-tab-btn { font-size: 12px; padding: 5px 10px; }
          .ht-category-selector-container { padding: 8px 12px; }
          .ht-ai-banner { padding: 12px 14px; }
        }
      `}</style>

      {/* ── Toast Notification ── */}
      {toastMessage && (
        <div style={{ position: "fixed", top: 20, right: 20, zIndex: 9999 }}>
          <Banner title={toastMessage} onDismiss={() => setToastMessage(null)} />
        </div>
      )}

      <div className="ht-container">
        {/* ── HERO HEADER ── */}
        <div className="ht-header">
          <div style={{ display: "flex", justifyContent: "flex-end", width: "100%", marginBottom: "8px" }}>
            <LanguageSwitcher compact />
          </div>
          <span className="ht-label">{t("templates.hero_badge")}</span>
          <h1 className="ht-title">
            {t("templates.title")}
          </h1>
          <p className="ht-subtext">
            {t("templates.subtitle")}
          </p>
          <div style={{ marginTop: "16px", display: "flex", justifyContent: "center" }}>
            <a
              href="https://www.youtube.com/watch?v=dsNNWYILRFo"
              target="_blank"
              rel="noopener noreferrer"
              className="ht-tutorial-btn"
              title="Watch 1-Click Homepage Templates Tutorial on YouTube"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="#ef4444" style={{ flexShrink: 0 }}>
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
              </svg>
              <span>{t("templates.watch_tutorial", "Watch Tutorial")}</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.55 }}>
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                <polyline points="15 3 21 3 21 9"/>
                <line x1="10" y1="14" x2="21" y2="3"/>
              </svg>
            </a>
          </div>
        </div>

        {/* ── 1-LINE HORIZONTAL CATEGORIES BAR (SHOPIFY POLARIS STYLE) ── */}
        <div className="ht-category-selector-container">
          <span className="ht-cat-label">{t("templates.categories")}</span>

          <div className="ht-cat-tabs-list">
            {/* All Templates Tab */}
            <button
              type="button"
              className={`ht-cat-tab-btn ${selectedCategory?.id === "all" ? "active" : ""}`}
              onClick={() => setSelectedCategory(allCategory)}
            >
              <span>{t("templates.all_templates")}</span>
            </button>

            {translatedCategories.map((cat: NicheCategory) => {
              const isActive = cat.status === "active";
              const isSelected = selectedCategory?.id === cat.id;

              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`ht-cat-tab-btn ${isSelected ? "active" : ""}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  <span>{cat.name}</span>
                  {!isActive && <span className="ht-tab-badge-soon">{t("templates.soon")}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── SELECTED CATEGORY TEMPLATES ── */}
        {(() => {
          const isAll = selectedCategory?.id === "all";
          const displayedVariants: TemplateVariant[] = isAll
            ? translatedCategories.flatMap((c) => c.variants || [])
            : selectedCategory?.variants || [];

          return (
            <div className="ht-variants-section">
              <BlockStack gap="200">
                <InlineStack align="space-between" blockAlign="center">
                  <div>
                    <Text as="h2" variant="headingLg" fontWeight="bold">
                      {isAll ? t("templates.all_homepage_templates") : t("templates.niche_templates", { name: selectedCategory?.name })}
                    </Text>
                    <Text as="p" variant="bodyMd" tone="subdued">
                      {isAll
                        ? t("templates.all_desc")
                        : t("templates.niche_desc")}
                    </Text>
                  </div>
                </InlineStack>
              </BlockStack>

              {displayedVariants.length > 0 ? (
                <div className="ht-variants-grid">
                  {displayedVariants.map((variant: TemplateVariant) => {
                    const isTemplateInstalled = installedSet.has(`template_${variant.id}`);

                    return (
                      <div
                        key={variant.id}
                        className="ht-variant-card"
                        onClick={() => setSelectedTemplateForModal(variant)}
                      >
                        {/* FULL-PAGE HOVER AUTO-SCROLL PREVIEW WRAPPER */}
                        <div className="ht-variant-preview-wrap">
                          <img
                            src={variant.previewImage}
                            alt={variant.name}
                            className="ht-variant-preview-img"
                            onError={(e) => {
                              const target = e.currentTarget;
                              if (!target.src.includes("/section-previews/templates/")) {
                                target.src = "/section-previews/templates/template-1-image.jpg";
                              }
                            }}
                          />

                          {/* Quick View overlay */}
                          <div className="ht-card-hover-actions">
                            <span className="ht-card-quick-view-btn">
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                <circle cx="12" cy="12" r="3" />
                              </svg>
                              Quick View
                            </span>
                          </div>
                        </div>

                        {/* MINIMAL SLEEK FOOTER (MATCHING EXPLORE SECTIONS) */}
                        <div className="ht-card-footer">
                          <h3 className="ht-card-footer-name" title={variant.name}>
                            {variant.name}
                          </h3>
                          <div className="ht-card-footer-meta">
                            <span className={`ht-card-footer-price ${variant.price && variant.price > 0 ? "ht-card-footer-price--paid" : "ht-card-footer-price--free"}`}>
                              {variant.price && variant.price > 0 ? `$${variant.price}` : "Free"}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: "16px",
                  padding: "48px 32px",
                  textAlign: "center",
                  marginTop: "24px"
                }}>
                  <Text as="h3" variant="headingMd" fontWeight="bold">
                    {`${selectedCategory?.name || "Category"} Templates in Production`}
                  </Text>
                  <div style={{ maxWidth: 540, margin: "8px auto 20px auto" }}>
                    <Text as="p" variant="bodyMd" tone="subdued">
                      Our design team is crafting dedicated template stacks for {selectedCategory?.name || "this category"}. Need this niche right away? Request a custom stack below!
                    </Text>
                  </div>
                  <Button
                    variant="primary"
                    onClick={() => {
                      const catName = selectedCategory?.name || "Custom Category";
                      setRequestType(catName);
                      setReqName(`${catName} Homepage Stack`);
                      setIsRequestModalOpen(true);
                    }}
                  >
                    {`Request Custom ${selectedCategory?.name || "Category"} Stack`}
                  </Button>
                </div>
              )}
            </div>
          );
        })()}



        {/* ── CUSTOM REQUEST BANNER ── */}
        <div className="ht-custom-banner">
          <div>
            <h3 className="ht-custom-title">Need Something Custom?</h3>
            <p className="ht-custom-sub">
              If you want a custom category, custom section, or custom images/assets created, message us via chat or email — we will build it for you!
            </p>
          </div>

          <InlineStack gap="300">
            <Button
              size="medium"
              variant="primary"
              onClick={() => {
                setRequestType("Custom Template");
                setReqName("Custom Template Request");
                setIsRequestModalOpen(true);
              }}
            >
              Request Custom Template / Section
            </Button>
            <Button
              size="medium"
              variant="secondary"
              onClick={() => {
                window.open("mailto:mitulzalavadiya10@gmail.com?subject=Custom Section or Image Request", "_blank");
              }}
            >
              Email Support
            </Button>
          </InlineStack>
        </div>
      </div>
    </div>

      {/* ── TEMPLATE DETAIL PREVIEW & MANAGEMENT MODAL (EXACT REFERENCE DESIGN) ── */}
      {selectedTemplateForModal && (
        <div className="ht-modal-overlay" onClick={() => setSelectedTemplateForModal(null)}>
          <div className="ht-modal-dialog" onClick={(e) => e.stopPropagation()}>
            {/* MINIMAL MODAL HEADER MATCHING REFERENCE */}
            <div className="ht-modal-header">
              <h2 className="ht-modal-title">{selectedTemplateForModal.name}</h2>
              <button
                type="button"
                className="ht-modal-close-btn"
                onClick={() => setSelectedTemplateForModal(null)}
                title="Close (Esc)"
              >
                ✕
              </button>
            </div>

            {/* MODAL CONTENT GRID (2 COLUMNS: LARGE PREVIEW + FLOATING CARD) */}
            <div className="ht-modal-content">
              {/* LEFT: FULL HOMEPAGE PREVIEW CANVAS */}
              <div className="ht-modal-preview-col">
                <img
                  src={selectedTemplateForModal.previewImage}
                  alt={selectedTemplateForModal.name}
                  className="ht-modal-preview-img-scroll"
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (!target.src.includes("/section-previews/templates/")) {
                      target.src = "/section-previews/templates/template-1-image.jpg";
                    }
                  }}
                />
              </div>

              {/* RIGHT: FLOATING CARD SIDEBAR (EXACT MATCH TO COMPETITOR REFERENCE) */}
              <div className="ht-modal-sidebar">
                <div className="ht-ref-card">
                  {/* Title & Favorite Heart */}
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '14px' }}>
                    <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#111827', letterSpacing: '-0.01em', lineHeight: 1.35 }}>
                      {selectedTemplateForModal.name}
                    </h3>
                    <button
                      type="button"
                      aria-label="Save to favorites"
                      onClick={() => {
                        setFavoriteTemplates((prev) => {
                          const next = new Set(prev);
                          if (next.has(selectedTemplateForModal.id)) next.delete(selectedTemplateForModal.id);
                          else next.add(selectedTemplateForModal.id);
                          return next;
                        });
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        padding: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: favoriteTemplates.has(selectedTemplateForModal.id) ? '#ef4444' : '#6b7280',
                        transition: 'color 0.15s ease',
                        flexShrink: 0
                      }}
                    >
                      <svg width="22" height="22" viewBox="0 0 24 24" fill={favoriteTemplates.has(selectedTemplateForModal.id) ? '#ef4444' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                      </svg>
                    </button>
                  </div>

                  {/* Pricing Row */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '18px' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '22px', fontWeight: 800, color: '#111827', letterSpacing: '-0.02em' }}>
                        {selectedTemplateForModal.price && selectedTemplateForModal.price > 0 ? `$${selectedTemplateForModal.price}` : "Free"}
                      </span>
                      <span style={{ fontSize: '15px', color: '#9ca3af', textDecoration: 'line-through', fontWeight: 500 }}>
                        $49
                      </span>
                      <span style={{ fontSize: '13px', color: '#6b7280', fontWeight: 400 }}>
                        (One-time charge)
                      </span>
                    </div>
                    <span style={{
                      background: '#dcfce7',
                      color: '#15803d',
                      fontSize: '12px',
                      fontWeight: 700,
                      padding: '4px 10px',
                      borderRadius: '6px',
                      letterSpacing: '0.01em',
                      whiteSpace: 'nowrap'
                    }}>
                      {selectedTemplateForModal.price && selectedTemplateForModal.price > 0 ? '75% off' : '100% off'}
                    </span>
                  </div>

                  {/* Primary Action Button */}
                  {installedSet.has(`template_${selectedTemplateForModal.id}`) ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <button
                        type="button"
                        className="ht-ref-primary-btn"
                        style={{ background: '#108043' }}
                        onClick={() => {
                          const themeEditorUrl = `https://${shop}/admin/themes/current/editor`;
                          window.open(themeEditorUrl, "_blank");
                        }}
                      >
                        <span>Open in Theme Editor</span>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                          <polyline points="15 3 21 3 21 9" />
                          <line x1="10" y1="14" x2="21" y2="3" />
                        </svg>
                      </button>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          style={{
                            flex: 1,
                            padding: '9px 12px',
                            borderRadius: '8px',
                            background: '#f3f4f6',
                            color: '#374151',
                            fontSize: '12.5px',
                            fontWeight: 600,
                            border: '1px solid #d1d5db',
                            cursor: 'pointer'
                          }}
                          onClick={() => {
                            const variant = selectedTemplateForModal;
                            setSelectedTemplateForModal(null);
                            startBatchInstall(variant);
                          }}
                        >
                          Re-apply Layout
                        </button>
                        <button
                          type="button"
                          style={{
                            padding: '9px 12px',
                            borderRadius: '8px',
                            background: '#fee2e2',
                            color: '#dc2626',
                            fontSize: '12.5px',
                            fontWeight: 600,
                            border: '1px solid #fca5a5',
                            cursor: 'pointer'
                          }}
                          onClick={() => {
                            const variant = selectedTemplateForModal;
                            setSelectedTemplateForModal(null);
                            startUninstallTemplate(variant);
                          }}
                        >
                          Uninstall
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      {(() => {
                        const isFree = !selectedTemplateForModal.price || selectedTemplateForModal.price === 0;
                        const isUnlocked = isFree || purchasedSet.has(`template_${selectedTemplateForModal.id}`) || isAdmin;
                        const isBuying = billingFetcher.state !== "idle" && billingFetcher.formData?.get("sectionId") === `template_${selectedTemplateForModal.id}`;

                        if (!isUnlocked) {
                          return (
                            <button
                              type="button"
                              className="ht-ref-primary-btn"
                              disabled={isBuying}
                              onClick={() => {
                                billingFetcher.submit(
                                  {
                                    actionType: "purchase_section",
                                    sectionId: `template_${selectedTemplateForModal.id}`,
                                    price: String(selectedTemplateForModal.price || 12),
                                    sectionName: selectedTemplateForModal.name,
                                  },
                                  { method: "POST", action: "/app/billing" }
                                );
                              }}
                            >
                              <span>{isBuying ? "Processing..." : "Purchase now"}</span>
                              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                                <line x1="7" y1="7" x2="7.01" y2="7" />
                              </svg>
                            </button>
                          );
                        }

                        return (
                          <button
                            type="button"
                            className="ht-ref-primary-btn"
                            onClick={() => {
                              const variant = selectedTemplateForModal;
                              setSelectedTemplateForModal(null);
                              startBatchInstall(variant);
                            }}
                          >
                            <span>Install All {selectedTemplateForModal.sections.length} Sections</span>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                              <polyline points="7 10 12 15 17 10" />
                              <line x1="12" y1="15" x2="12" y2="3" />
                            </svg>
                          </button>
                        );
                      })()}
                    </div>
                  )}

                  {/* Secure payment subtext */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    fontSize: '13px',
                    color: '#374151',
                    fontWeight: 500,
                    marginTop: '12px'
                  }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                      <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                    <span>Secure payment through Shopify</span>
                  </div>

                  {/* Thin divider */}
                  <div style={{ borderTop: '1px solid #e5e7eb', margin: '18px 0' }} />

                  {/* 4 Feature Bullets matching screenshot */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                        <circle cx="12" cy="12" r="10" />
                        <path d="M12 6v12M15 9.5c0-1.38-1.34-2.5-3-2.5s-3 1-3 2.2c0 2.6 6 1.8 6 4.6 0 1.2-1.34 2.2-3 2.2s-3-1.12-3-2.5" />
                      </svg>
                      <span style={{ fontSize: '13.5px', color: '#374151', fontWeight: 500 }}>No recurring fees</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                        <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2" />
                      </svg>
                      <span style={{ fontSize: '13.5px', color: '#374151', fontWeight: 500 }}>Lifetime access &amp; free updates</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="8" x2="12" y2="16" />
                        <line x1="8" y1="12" x2="16" y2="12" />
                      </svg>
                      <span style={{ fontSize: '13.5px', color: '#374151', fontWeight: 500 }}>Works with any Shopify theme</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                        <path d="M12 2l1.5 4.5L18 8l-4.5 1.5L12 14l-1.5-4.5L6 8l4.5-1.5L12 2z" />
                        <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" />
                      </svg>
                      <span style={{ fontSize: '13.5px', color: '#374151', fontWeight: 500 }}>AI-powered setup to match your store</span>
                    </div>
                  </div>

                  {/* Included Sections Toggle Button */}
                  <div style={{ marginTop: '18px' }}>
                    <button
                      type="button"
                      className="ht-ref-secondary-btn"
                      style={{ width: '100%', padding: '10px 14px', justifyContent: 'center' }}
                      onClick={() => setIsSectionsExpandedInModal(!isSectionsExpandedInModal)}
                    >
                      <span>Included Sections ({selectedTemplateForModal.sections.length})</span>
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{
                          transform: isSectionsExpandedInModal ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform 0.2s ease'
                        }}
                      >
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </button>
                  </div>

                  {/* Collapsible Sections List (When toggled) */}
                  {isSectionsExpandedInModal && (
                    <div style={{
                      marginTop: '12px',
                      background: '#f9fafb',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      maxHeight: '180px',
                      overflowY: 'auto'
                    }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {selectedTemplateForModal.sections.map((sec: TemplateSectionItem, idx: number) => (
                          <div key={sec.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '3px 0', borderBottom: idx < selectedTemplateForModal.sections.length - 1 ? '1px solid #f3f4f6' : 'none' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden', minWidth: 0 }}>
                              <span style={{ fontSize: '11px', color: '#9ca3af', width: '18px', fontWeight: 600 }}>
                                {String(idx + 1).padStart(2, '0')}.
                              </span>
                              <span style={{ fontSize: '12px', fontWeight: 500, color: '#1f2937', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {translateSectionName({ id: sec.id, name: sec.name }, t)}
                              </span>
                            </div>
                            <span style={{ fontSize: '10px', color: '#6b7280', background: '#e5e7eb', padding: '1px 6px', borderRadius: '4px', textTransform: 'capitalize', flexShrink: 0, fontWeight: 500 }}>
                              {sec.category}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── BATCH INSTALLATION MODAL ── */}
      {installingVariant && (
        <Modal
          open={true}
          onClose={() => {}}
          title={`Installing ${installingVariant.name}...`}
        >
          <Modal.Section>
            <BlockStack gap="400">
              <Banner tone="info">
                Injecting Liquid sections into your active Shopify theme and setting up your homepage. Please stay on this page.
              </Banner>

              <div style={{ textAlign: "center", padding: "16px 0 8px 0" }}>
                <Spinner size="large" />
                <div style={{ marginTop: 14 }}>
                  <Text as="p" variant="headingMd" fontWeight="semibold">
                    {installProgress.currentSectionName}
                  </Text>
                  <Text as="p" variant="bodySm" tone="subdued">
                    Step {Math.min(installProgress.currentStep + 1, installProgress.totalSteps)} of {installProgress.totalSteps}
                  </Text>
                </div>
              </div>

              <div>
                {installingVariant.sections.map((sec: TemplateSectionItem, idx: number) => {
                  const isDone = installProgress.completedSections.includes(sec.id);
                  const isCurrent = idx === installProgress.currentStep;

                  return (
                    <div key={sec.id} className="ht-step-row">
                      <InlineStack gap="200" blockAlign="center">
                        <span className="ht-step-num" style={{
                          background: isDone ? "#e4f5ea" : isCurrent ? "#008060" : "#f1f2f4",
                          color: isDone ? "#108043" : isCurrent ? "#ffffff" : "#6d7175"
                        }}>
                          {isDone ? "✓" : idx + 1}
                        </span>
                        <Text as="span" fontWeight={isCurrent ? "bold" : "regular"}>
                          {translateSectionName({ id: sec.id, name: sec.name }, t)}
                        </Text>
                      </InlineStack>
                      <Text as="span" variant="bodyXs" tone={isDone ? "success" : isCurrent ? "base" : "subdued"}>
                        {isDone ? t("common.installed") : isCurrent ? t("sections.installing") : t("templates.waiting")}
                      </Text>
                    </div>
                  );
                })}
              </div>
            </BlockStack>
          </Modal.Section>
        </Modal>
      )}

      {/* ── UNINSTALLING MODAL ── */}
      {uninstallingVariant && (
        <Modal
          open={true}
          onClose={() => {}}
          title={`Uninstalling ${uninstallingVariant.name}...`}
        >
          <Modal.Section>
            <BlockStack gap="400">
              <Banner tone="warning">
                Removing template sections from your Shopify theme and cleaning up homepage layout...
              </Banner>

              <div style={{ textAlign: "center", padding: "24px 0" }}>
                <Spinner size="large" />
                <div style={{ marginTop: 16 }}>
                  <Text as="p" variant="headingMd" fontWeight="semibold">
                    Removing All {uninstallingVariant.sections.length} Sections &amp; Updating Layout
                  </Text>
                  <Text as="p" variant="bodySm" tone="subdued">
                    Please wait a moment while we clean up theme asset files.
                  </Text>
                </div>
              </div>
            </BlockStack>
          </Modal.Section>
        </Modal>
      )}

      {/* ── POST-UNINSTALL GUIDE MODAL ── */}
      <Modal
        open={isUninstallGuideOpen}
        onClose={() => setIsUninstallGuideOpen(false)}
        title="Template Uninstalled & Sections Removed"
        primaryAction={{
          content: "Open Theme Editor",
          onAction: () => {
            if (uninstallDeepLink) {
              window.open(uninstallDeepLink, "_blank");
            }
            setIsUninstallGuideOpen(false);
          },
        }}
        secondaryActions={[
          {
            content: "Close",
            onAction: () => setIsUninstallGuideOpen(false),
          },
        ]}
      >
        <Modal.Section>
          <BlockStack gap="400">
            <Banner tone="info">
              All 9 sections in <strong>{uninstalledVariantName}</strong> have been deleted from your theme and removed from your homepage layout.
            </Banner>

            <Card background="bg-surface-secondary">
              <BlockStack gap="200">
                <Text as="h4" variant="headingXs" fontWeight="bold">
                  Theme Editor Instant Refresh:
                </Text>
                <Text as="p" variant="bodySm">
                  Click <strong>Open Theme Editor</strong> below to view your clean homepage layout.
                  <br />
                  <em>Note: If you already have Shopify Theme Editor open in another tab, click the button below or press <strong>F5</strong> in the Theme Editor tab to clear Shopify&apos;s in-memory draft cache!</em>
                </Text>
              </BlockStack>
            </Card>
          </BlockStack>
        </Modal.Section>
      </Modal>

      {/* ── POST-INSTALL GUIDE MODAL ── */}
      <Modal
        open={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        title="Template Added to Homepage"
        primaryAction={{
          content: "Open Theme Editor",
          onAction: () => {
            if (installProgress.deepLink) {
              window.open(installProgress.deepLink, "_blank");
            }
            setIsGuideOpen(false);
          },
        }}
        secondaryActions={[
          {
            content: "Done",
            onAction: () => setIsGuideOpen(false),
          },
        ]}
      >
        <Modal.Section>
          <BlockStack gap="300">
            <Banner tone="success">
              All {completedVariant?.sections.length || 10} sections from <strong>{completedVariant?.name}</strong> were added to your active theme!
            </Banner>

            <Banner tone="warning">
              <strong>Avoid duplicate Header &amp; Footer:</strong> In Shopify Theme Editor, click the <strong>👁️ Eye icon</strong> next to your theme&apos;s default Header and Footer to hide them.
            </Banner>

            <div style={{
              background: '#f9fafb',
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
              padding: '12px 14px'
            }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px', color: '#374151' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ background: '#111827', color: '#ffffff', borderRadius: '50%', width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700, flexShrink: 0 }}>1</span>
                  <span>Click <strong>Open Theme Editor</strong> below.</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ background: '#111827', color: '#ffffff', borderRadius: '50%', width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700, flexShrink: 0 }}>2</span>
                  <span>Click the <strong>👁️ Eye icon</strong> to hide default theme Header/Footer.</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ background: '#111827', color: '#ffffff', borderRadius: '50%', width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700, flexShrink: 0 }}>3</span>
                  <span>All template sections are already on your page — edit text &amp; images and click <strong>Save</strong>!</span>
                </div>
              </div>
            </div>
          </BlockStack>
        </Modal.Section>
      </Modal>

      {/* ── CUSTOM REQUEST MODAL ── */}
      <Modal
        open={isRequestModalOpen}
        onClose={() => setIsRequestModalOpen(false)}
        title={`Submit Request: ${requestType}`}
        primaryAction={{
          content: "Submit Request",
          onAction: handleCustomRequestSubmit,
        }}
        secondaryActions={[
          {
            content: "Cancel",
            onAction: () => setIsRequestModalOpen(false),
          },
        ]}
      >
        <Modal.Section>
          <BlockStack gap="400">
            <TextField
              label="Request Title / Name"
              value={reqName}
              onChange={(val) => setReqName(val)}
              placeholder="e.g. Luxury Perfume Homepage Template"
              autoComplete="off"
            />
            <TextField
              label="Description & Details"
              value={reqDesc}
              onChange={(val) => setReqDesc(val)}
              placeholder="Describe what specific layout, sections, or images you need..."
              multiline={4}
              autoComplete="off"
            />
          </BlockStack>
        </Modal.Section>
      </Modal>
    </Page>
  );
}


export function ErrorBoundary() {
  const error = useRouteError();
  console.error("[app.homepage-templates.tsx ErrorBoundary] Caught error:", error);

  let type: "error" | "404" = "error";
  let message: string | undefined;

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      type = "404";
    } else {
      message = error.data?.message || error.statusText || `HTTP ${error.status} Error`;
    }
  } else if (error instanceof Error) {
    message = error.message;
  } else if (typeof error === "string") {
    message = error;
  }

  return (
    <div style={{ padding: "20px 0" }}>
      <AppErrorPage
        isInline
        type={type}
        error={error}
        message={message}
        onRetry={() => {
          if (typeof window !== "undefined") {
            window.location.reload();
          }
        }}
      />
    </div>
  );
}
