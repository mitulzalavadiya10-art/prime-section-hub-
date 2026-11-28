import type { TFunction } from "i18next";
import type { Section, SectionCategory } from "../data/sections";

export function translateSectionName(section: Pick<Section, "id" | "name">, t: TFunction): string {
  return t(`sections_catalog.${section.id}.name`, { defaultValue: section.name });
}

export function translateSectionDescription(section: Pick<Section, "id" | "description">, t: TFunction): string {
  return t(`sections_catalog.${section.id}.description`, { defaultValue: section.description });
}

export function translateSectionCategory(category: SectionCategory, t: TFunction): string {
  return t(`categories.${category}`, { defaultValue: category });
}

export function withTranslatedSection<T extends Section>(section: T, t: TFunction): T {
  return {
    ...section,
    name: translateSectionName(section, t),
    description: translateSectionDescription(section, t),
  };
}
