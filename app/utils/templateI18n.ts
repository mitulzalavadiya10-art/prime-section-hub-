import type { TFunction } from "i18next";
import type { NicheCategory, TemplateVariant } from "../data/templatesData";

export function translateTemplateCategory(
  category: Pick<NicheCategory, "id" | "name" | "description">,
  t: TFunction
) {
  return {
    ...category,
    name: t(`templates_catalog.categories.${category.id}.name`, { defaultValue: category.name }),
    description: t(`templates_catalog.categories.${category.id}.description`, {
      defaultValue: category.description,
    }),
  };
}

export function translateTemplateVariant(
  variant: Pick<TemplateVariant, "id" | "name" | "description" | "headerFooterNotice">,
  t: TFunction
) {
  return {
    ...variant,
    name: t(`templates_catalog.variants.${variant.id}.name`, { defaultValue: variant.name }),
    description: t(`templates_catalog.variants.${variant.id}.description`, {
      defaultValue: variant.description,
    }),
    headerFooterNotice: variant.headerFooterNotice
      ? t(`templates_catalog.variants.${variant.id}.headerFooterNotice`, {
          defaultValue: variant.headerFooterNotice,
        })
      : undefined,
  };
}
