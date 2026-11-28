import db from "../db.server";
import { SECTIONS } from "../data/sections";

// Ensure table exists and query settings using raw SQL
async function getRawSetting(key: string, defaultValue: string): Promise<string> {
  try {
    const result = await db.systemSetting.findUnique({
      where: { key },
      select: { value: true },
    });
    return result?.value ?? defaultValue;
  } catch (e) {
    console.error(`[SystemSetting] getRawSetting failed for key ${key}:`, e);
    return defaultValue;
  }
}

async function setRawSetting(key: string, value: string): Promise<void> {
  try {
    await db.systemSetting.upsert({
      where: { key },
      create: { key, value },
      update: { value },
    });
  } catch (e) {
    console.error(`[SystemSetting] setRawSetting failed for key ${key}:`, e);
  }
}


const CURATED_MONTHLY_ROTATION = [
  "expandable-marquee-hero-banner",
  "telescope-brand-zoom",
  "editorial-story-stepper",
  "helix-showcase-carousel",
  "collection-arch-slider",
  "theory-hero-banner",
  "liquid-product-showcase",
  "cinematic-brand-reel",
];

export interface FreeSectionConfig {
  currentSectionId: string;
  startTime: string; // ISO String
  nextSectionId: string; // empty string if not set
  timeLeftSeconds: number;
}

export async function getFreeSectionConfig(): Promise<FreeSectionConfig> {
  let currentSectionId = "expandable-marquee-hero-banner";
  let startTimeStr = "";
  let nextSectionId = "";

  try {
    const settings = await db.systemSetting.findMany({
      where: {
        key: {
          in: ["current_free_section_id", "free_section_start_time", "next_free_section_id"],
        },
      },
      select: { key: true, value: true },
    });
    const map = new Map(settings.map((s) => [s.key, s.value]));
    if (map.has("current_free_section_id") && map.get("current_free_section_id")!.trim()) {
      currentSectionId = map.get("current_free_section_id")!.trim();
    }
    if (map.has("free_section_start_time")) {
      startTimeStr = map.get("free_section_start_time")!;
    }
    if (map.has("next_free_section_id")) {
      nextSectionId = map.get("next_free_section_id")!.trim();
    }
  } catch (e) {
    console.error(`[FreeSectionHelper] getFreeSectionConfig failed:`, e);
  }

  const now = new Date();
  
  if (!startTimeStr) {
    // If no start time is recorded, initialize it as now
    startTimeStr = now.toISOString();
    await setRawSetting("free_section_start_time", startTimeStr);
    await setRawSetting("current_free_section_id", currentSectionId);
  }

  let startTime = new Date(startTimeStr);
  const cycleDurationMs = 30 * 24 * 60 * 60 * 1000; // 30 days
  let expirationTime = new Date(startTime.getTime() + cycleDurationMs);

  // Check if expired
  if (now.getTime() >= expirationTime.getTime()) {
    let resolvedSectionId = nextSectionId;
    if (!resolvedSectionId) {
      // Auto-rotate to next curated section if admin didn't specify one
      const curIdx = CURATED_MONTHLY_ROTATION.indexOf(currentSectionId);
      resolvedSectionId = CURATED_MONTHLY_ROTATION[(curIdx + 1) % CURATED_MONTHLY_ROTATION.length];
    }

    await setRawSetting("current_free_section_id", resolvedSectionId);
    await setRawSetting("free_section_start_time", now.toISOString());
    await setRawSetting("next_free_section_id", "");
    
    return {
      currentSectionId: resolvedSectionId,
      startTime: now.toISOString(),
      nextSectionId: "",
      timeLeftSeconds: 30 * 24 * 60 * 60,
    };
  }

  const timeLeftSeconds = Math.max(0, Math.floor((expirationTime.getTime() - now.getTime()) / 1000));
  
  return {
    currentSectionId,
    startTime: startTimeStr,
    nextSectionId,
    timeLeftSeconds,
  };
}

export async function updateFreeSectionSettings({
  currentSectionId,
  nextSectionId,
  resetCycle = false,
}: {
  currentSectionId?: string;
  nextSectionId?: string;
  resetCycle?: boolean;
}): Promise<void> {
  if (currentSectionId && currentSectionId.trim() !== "") {
    await setRawSetting("current_free_section_id", currentSectionId.trim());
  }
  if (nextSectionId !== undefined) {
    await setRawSetting("next_free_section_id", nextSectionId.trim());
  }
  if (resetCycle) {
    if (nextSectionId && nextSectionId.trim() !== "" && !currentSectionId) {
      await setRawSetting("current_free_section_id", nextSectionId.trim());
      await setRawSetting("next_free_section_id", "");
    }
    await setRawSetting("free_section_start_time", new Date().toISOString());
  }
}

export function getSectionDetails(sectionId: string) {
  const sec = SECTIONS.find((s) => s.id === sectionId);
  if (sec) return sec;
  
  // Fallback monthly section details
  return {
    id: sectionId,
    name: sectionId.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" "),
    description: "Elegant premium template section built dynamically.",
    price: 18,
    category: "gallery" as const,
    tier: "growth" as const,
  };
}
