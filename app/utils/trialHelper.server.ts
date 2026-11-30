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

export const IS_TEST_MODE = false;
export const TEST_DURATION_MINUTES = 0;
export const TRIAL_DAYS = 0;
export const TRIAL_DURATION_MS = 0;

export function resetTestTrial(_shop: string) {}

export function formatTrialCountdown(_totalSeconds: number): string {
  return "Free Forever";
}

export async function activateShopTrial(_shop: string): Promise<string> {
  return new Date().toISOString();
}

export async function reset7DayTrial(shop: string): Promise<string> {
  return activateShopTrial(shop);
}

export const reset14DayTrial = reset7DayTrial;

export async function resetTrialToNotStarted(_shop: string): Promise<void> {}

/** Prime Section Hub is 100% Free Forever — every shop always has permanent unlocked access. */
export async function getShopTrialStatus(_shop: string): Promise<ShopTrialStatus> {
  return {
    trialState: "ACTIVE",
    trialStarted: false,
    isInTrial: true,
    isTrialExpired: false,
    daysRemaining: 0,
    timeLabel: "Free Forever",
    trialEndsAt: null,
    trialStartsAt: null,
    isLifetimeAdmin: true,
    isTestMode: false,
  };
}

export async function syncShopTrialMetafield(admin: any, shop: string, _isTrialActive?: boolean): Promise<boolean> {
  try {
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
          value: "true",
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
