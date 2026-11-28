import db from "../db.server";
import { DEVELOPER_SHOPS } from "../subscription.server";

export type TrialState = "NOT_STARTED" | "ACTIVE" | "EXPIRED";

export interface ShopTrialStatus {
  trialState: TrialState;
  trialStarted: boolean;
  isInTrial: boolean;
  isTrialExpired: boolean;
  daysRemaining: number;
  timeLabel: string;
  trialEndsAt: string | null;
  trialStartsAt: string | null;
  isLifetimeAdmin: boolean;
  isTestMode?: boolean;
}

// ─── TESTING MODE TOGGLE ────────────────────────────────────────────────────────
// When true: Sets trial duration to 2 MINUTES so you can verify the expiration live!
// When false: Runs production 7-day trial.
export const IS_TEST_MODE = false;
export const TEST_DURATION_MINUTES = 2; // 2 Minutes for instant testing
const TEST_DURATION_MS = TEST_DURATION_MINUTES * 60 * 1000;

declare global {
  var __testTrialStartTimes: Map<string, number> | undefined;
}

if (!globalThis.__testTrialStartTimes) {
  globalThis.__testTrialStartTimes = new Map<string, number>();
}
const testTrialStartTimes = globalThis.__testTrialStartTimes;

export function resetTestTrial(shop: string) {
  testTrialStartTimes.set(shop, Date.now());
}

export const TRIAL_DAYS = 7;
export const TRIAL_DURATION_MS = TRIAL_DAYS * 24 * 60 * 60 * 1000;

/**
 * Formats total seconds remaining into a clean human-readable countdown string:
 * e.g. "6d 23h 48m 15s Left" or "08h 14m 03s Left" or "00:00:00 (Expired)"
 */
export function formatTrialCountdown(totalSeconds: number): string {
  if (totalSeconds <= 0) return "00:00:00 (Expired)";
  const d = Math.floor(totalSeconds / 86400);
  const h = Math.floor((totalSeconds % 86400) / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");

  if (d > 0) {
    return `${d}d ${pad(h)}h ${pad(m)}m ${pad(s)}s Left`;
  }
  return `${pad(h)}h ${pad(m)}m ${pad(s)}s Left`;
}

/**
 * Activates the 7-day all-access free trial on-demand when the merchant clicks "Start Trial".
 * Records the exact start timestamp in SystemSetting permanently.
 */
export async function activateShopTrial(shop: string): Promise<string> {
  const settingKey = `trial_start_${shop}`;
  const nowIso = new Date().toISOString();
  await db.systemSetting.upsert({
    where: { key: settingKey },
    create: { key: settingKey, value: nowIso },
    update: { value: nowIso },
  });
  return nowIso;
}

/**
 * Resets the 7-day trial timestamp to right now for a given shop.
 */
export async function reset7DayTrial(shop: string): Promise<string> {
  return activateShopTrial(shop);
}

export const reset14DayTrial = reset7DayTrial;

/**
 * Resets the trial state back to NOT_STARTED for testing.
 */
export async function resetTrialToNotStarted(shop: string): Promise<void> {
  const settingKey = `trial_start_${shop}`;
  await db.systemSetting.deleteMany({ where: { key: settingKey } });
}

export async function getShopTrialStatus(shop: string): Promise<ShopTrialStatus> {
  const adminShopsEnv = process.env.ADMIN_SHOPS ? process.env.ADMIN_SHOPS.split(",") : [];
  const isAdmin = DEVELOPER_SHOPS.includes(shop) || adminShopsEnv.includes(shop);

  // In TEST MODE: run a 2-minute trial for testing (even for dev stores)
  if (IS_TEST_MODE) {
    let startTime = testTrialStartTimes.get(shop);
    if (!startTime) {
      startTime = Date.now();
      testTrialStartTimes.set(shop, startTime);
    }
    const trialEndsAt = new Date(startTime + TEST_DURATION_MS);
    const now = Date.now();
    const diffMs = trialEndsAt.getTime() - now;
    const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));
    const isInTrial = diffMs > 0;
    const isTrialExpired = diffMs <= 0;

    return {
      trialState: isInTrial ? "ACTIVE" : "EXPIRED",
      trialStarted: true,
      isInTrial,
      isTrialExpired,
      daysRemaining: 0,
      timeLabel: formatTrialCountdown(totalSeconds),
      trialEndsAt: trialEndsAt.toISOString(),
      trialStartsAt: new Date(startTime).toISOString(),
      isLifetimeAdmin: false,
      isTestMode: true,
    };
  }

  // 1. Look up persistent trial start time in SystemSetting
  const settingKey = `trial_start_${shop}`;
  const startSetting = await db.systemSetting.findUnique({ where: { key: settingKey } }).catch(() => null);

  // If the merchant has NOT yet clicked "Start 7-Day Free Trial":
  if (!startSetting || !startSetting.value) {
    return {
      trialState: "NOT_STARTED",
      trialStarted: false,
      isInTrial: false,
      isTrialExpired: false,
      daysRemaining: TRIAL_DAYS,
      timeLabel: `${TRIAL_DAYS} Days Available`,
      trialEndsAt: null,
      trialStartsAt: null,
      isLifetimeAdmin: isAdmin,
      isTestMode: false,
    };
  }

  // Trial was activated by the merchant:
  let startTime = new Date(startSetting.value).getTime();
  if (isNaN(startTime)) {
    startTime = Date.now();
  }

  const trialEndsAt = new Date(startTime + TRIAL_DURATION_MS);
  const now = Date.now();
  const diffMs = trialEndsAt.getTime() - now;
  const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));
  const daysRemaining = Math.max(0, Math.floor(totalSeconds / 86400));
  const isInTrial = diffMs > 0;
  const isTrialExpired = diffMs <= 0;

  const timeLabel = formatTrialCountdown(totalSeconds);

  return {
    trialState: isInTrial ? "ACTIVE" : "EXPIRED",
    trialStarted: true,
    isInTrial: isAdmin ? true : isInTrial,
    isTrialExpired: isAdmin ? false : isTrialExpired,
    daysRemaining,
    timeLabel,
    trialEndsAt: trialEndsAt.toISOString(),
    trialStartsAt: new Date(startTime).toISOString(),
    isLifetimeAdmin: isAdmin,
    isTestMode: false,
  };
}

export async function syncShopTrialMetafield(admin: any, shop: string, isTrialActive?: boolean): Promise<boolean> {
  try {
    let active = isTrialActive;
    if (active === undefined) {
      const status = await getShopTrialStatus(shop);
      active = status.isInTrial;
    }

    const appInstallRes = await admin.graphql(`query { currentAppInstallation { id } }`);
    const appInstallJson = await appInstallRes.json() as any;
    const appInstallId = appInstallJson?.data?.currentAppInstallation?.id;

    if (!appInstallId) {
      console.error(`[syncShopTrialMetafield] No appInstallId found for shop ${shop}`);
      return false;
    }

    const res = await admin.graphql(`
      mutation setTrialMetafield($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields { id key value }
          userErrors { field message }
        }
      }
    `, {
      variables: {
        metafields: [{
          ownerId: appInstallId,
          namespace: "prime_section_hub",
          key: "trial_active",
          type: "boolean",
          value: active ? "true" : "false",
        }],
      },
    });

    const resJson = await res.json() as any;
    const userErrors = resJson?.data?.metafieldsSet?.userErrors;
    if (userErrors && userErrors.length > 0) {
      console.error(`[syncShopTrialMetafield] MetafieldsSet userErrors:`, userErrors);
      return false;
    }

    return true;
  } catch (err) {
    console.error(`[syncShopTrialMetafield] Exception for shop ${shop}:`, err);
    return false;
  }
}
