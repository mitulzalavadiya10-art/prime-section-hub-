import db from "../db.server";
import { SECTIONS } from "../data/sections";
import { setPaidSectionMetafield } from "../subscription.server";
import { invalidateShopCache } from "../utils/cache.server";
import { apiVersion } from "../shopify.server";

interface UninstallSectionParams {
  shop: string;
  admin: any;
  accessToken?: string;
  sectionId: string;
}

export interface UninstallSectionResult {
  success: boolean;
  sectionId: string;
  sectionName: string;
  isExtensionBlock: boolean;
  error?: string;
}
function cleanJsonTemplate(
  jsonObj: any,
  sectionType: string,
  sectionId: string
): boolean {
  if (!jsonObj || typeof jsonObj !== "object") return false;
  let changed = false;

  const baseKey = `sec_app_${sectionType.replace(/-/g, "_")}`;
  const blockKey = sectionId.replace(/-/g, "_");

  const matchesSection = (key: string, type?: string) => {
    if (
      key === baseKey ||
      key === blockKey ||
      key.includes(sectionType) ||
      key.includes(blockKey)
    ) {
      return true;
    }
    if (type) {
      if (
        type === sectionType ||
        type.includes(sectionType) ||
        type.includes(sectionId)
      ) {
        return true;
      }
    }
    return false;
  };

  const cleanBlocks = (container: any) => {
    if (!container || typeof container !== "object") return;
    if (container.blocks && typeof container.blocks === "object") {
      Object.keys(container.blocks).forEach((bKey) => {
        const bObj = container.blocks[bKey];
        if (matchesSection(bKey, bObj?.type)) {
          delete container.blocks[bKey];
          changed = true;
          if (Array.isArray(container.block_order)) {
            container.block_order = container.block_order.filter(
              (k: string) => k !== bKey
            );
          }
        } else {
          cleanBlocks(bObj);
        }
      });
    }
  };

  if (jsonObj.sections && typeof jsonObj.sections === "object") {
    Object.keys(jsonObj.sections).forEach((sKey) => {
      const secObj = jsonObj.sections[sKey];
      if (matchesSection(sKey, secObj?.type)) {
        delete jsonObj.sections[sKey];
        changed = true;
        if (Array.isArray(jsonObj.order)) {
          jsonObj.order = jsonObj.order.filter((k: string) => k !== sKey);
        }
      } else {
        cleanBlocks(secObj);
      }
    });
  }

  return changed;
}

/**
 * Centralized service to completely uninstall and remove a section from a merchant's store:
 * 1. Marks the section as inactive in Prisma DB
 * 2. Synchronizes the AppInstallation metafield (purchases.<section_key> -> false)
 * 3. Deletes the Liquid file from all active store themes via Shopify REST Asset API
 * 4. Cleans any stored references from template & group JSON files (index, product, header/footer groups)
 * 5. Invalidates the server-side shop cache so all app views immediately reflect the change
 */
export async function uninstallSectionFromTheme({
  shop,
  admin,
  accessToken,
  sectionId,
}: UninstallSectionParams): Promise<UninstallSectionResult> {
  const section = SECTIONS.find((s) => s.id === sectionId);
  const sectionName = section?.name || sectionId;
  const isExtensionBlock = !!section?.extensionBlock;

  try {
    // 1. Remove from InstalledSection in Database
    await db.installedSection.deleteMany({
      where: { shop, sectionId },
    });

    // 2. Synchronize Shopify AppInstallation metafield to false
    if (admin) {
      try {
        await setPaidSectionMetafield(admin, sectionId, false);
      } catch (metaErr: any) {
        console.error(
          `[uninstallSectionFromTheme] Metafield sync failed for ${sectionId}:`,
          metaErr?.message || metaErr
        );
      }
    }

    // 3. Delete Liquid file from theme assets and clean template JSONs
    if (accessToken && (section?.liquidFile || isExtensionBlock)) {
      try {
        const themeRes = await fetch(
          `https://${shop}/admin/api/${apiVersion}/themes.json`,
          {
            headers: {
              "X-Shopify-Access-Token": accessToken,
              "Content-Type": "application/json",
            },
          }
        );

        if (themeRes.ok) {
          const themeJson = (await themeRes.json()) as any;
          const allThemes: any[] = themeJson?.themes || [];

          await Promise.all(
            allThemes.map(async (t: any) => {
              if (t.role === "demo") return;

              // A. Delete the section's Liquid file if present
              if (section?.liquidFile) {
                await fetch(
                  `https://${shop}/admin/api/${apiVersion}/themes/${t.id}/assets.json?asset[key]=sections/${section.liquidFile}`,
                  {
                    method: "DELETE",
                    headers: {
                      "X-Shopify-Access-Token": accessToken,
                    } as Record<string, string>,
                  }
                ).catch((err) => {
                  console.error(
                    `[uninstallSectionFromTheme] Delete asset failed on theme ${t.id}:`,
                    err?.message || err
                  );
                  return null;
                });
              }

              // B. Clean up template JSONs (index, product, collection, cart, groups)
              const sectionType =
                section?.liquidFile?.replace(/\.liquid$/, "") || sectionId;
              const templateKeys = [
                "templates/index.json",
                "templates/product.json",
                "templates/collection.json",
                "templates/cart.json",
                "sections/header-group.json",
                "sections/footer-group.json",
              ];

              await Promise.all(
                templateKeys.map(async (templateKey) => {
                  try {
                    const gRes = await fetch(
                      `https://${shop}/admin/api/${apiVersion}/themes/${t.id}/assets.json?asset[key]=${templateKey}`,
                      {
                        headers: {
                          "X-Shopify-Access-Token": accessToken,
                        },
                      }
                    );

                    if (gRes.ok) {
                      const gData = (await gRes.json()) as any;
                      if (gData?.asset?.value) {
                        const gJson = JSON.parse(gData.asset.value);
                        const changed = cleanJsonTemplate(
                          gJson,
                          sectionType,
                          sectionId
                        );

                        if (changed) {
                          await fetch(
                            `https://${shop}/admin/api/${apiVersion}/themes/${t.id}/assets.json`,
                            {
                              method: "PUT",
                              headers: {
                                "Content-Type": "application/json",
                                "X-Shopify-Access-Token": accessToken,
                              },
                              body: JSON.stringify({
                                asset: {
                                  key: templateKey,
                                  value: JSON.stringify(gJson, null, 2),
                                },
                              }),
                            }
                          );
                        }
                      }
                    }
                  } catch (_) {
                    // Non-fatal if specific template is absent or non-standard
                  }
                })
              );
            })
          );
        }
      } catch (themeErr: any) {
        console.error(
          `[uninstallSectionFromTheme] Themes API error during uninstall of ${sectionId}:`,
          themeErr?.message || themeErr
        );
      }
    }

    // 4. Invalidate server cache
    invalidateShopCache(shop);

    return {
      success: true,
      sectionId,
      sectionName,
      isExtensionBlock,
    };
  } catch (err: any) {
    console.error(
      `[uninstallSectionFromTheme] Error uninstalling section ${sectionId}:`,
      err
    );
    invalidateShopCache(shop);
    return {
      success: false,
      sectionId,
      sectionName,
      isExtensionBlock,
      error: err?.message || "Failed to uninstall section",
    };
  }
}
