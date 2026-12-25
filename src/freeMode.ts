// Android is 100% free (monetised by ads). iOS keeps its subscription paywall untouched.
export const isFreeWithAds = (os: string): boolean => os === 'android';
/** Single gate for every purchase UI surface: paywall screen, "Go Pro", "Restore purchases", "(Pro)" labels, RevenueCat init. */
export const purchaseUiEnabled = (os: string): boolean => !isFreeWithAds(os);
/** Whether the paywall screen may be shown. Never on Android. */
export const shouldShowPaywall = (os: string, requested: boolean, pro: boolean): boolean => purchaseUiEnabled(os) && requested && !pro;
/** Whether a feature gated behind Pro (e.g. 3-bot board) is unlocked. Always on Android. */
export const isUnlocked = (os: string, pro: boolean): boolean => isFreeWithAds(os) || pro;
