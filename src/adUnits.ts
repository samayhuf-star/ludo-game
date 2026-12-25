// Pure (no react-native import) so it can be unit-tested under node.
// Production AdMob IDs for com.samay.ludohonest (publisher pub-1744216572388334).
// Google's sample/test units are only ever returned when `dev` is true (__DEV__).
const PUB = 'ca-app-pub-1744216572388334';
export const ADMOB_ANDROID = {
  appId: PUB + '~5531021980',
  banner: PUB + '/6003016467',
  interstitial: PUB + '/2190542776',
  rewarded: PUB + '/1457035285',
  appOpen: PUB + '/6689501469',
} as const;
export type AdKind = 'banner' | 'interstitial' | 'rewarded' | 'appOpen';
export type TestIdMap = { BANNER: string; INTERSTITIAL: string; REWARDED: string; APP_OPEN: string };
const TEST_KEY: Record<AdKind, keyof TestIdMap> = { banner: 'BANNER', interstitial: 'INTERSTITIAL', rewarded: 'REWARDED', appOpen: 'APP_OPEN' };
/** Resolve the unit id: Google test ids only when `dev` and the SDK's TestIds are available; production otherwise. */
export function adUnitFor(kind: AdKind, dev: boolean, testIds?: TestIdMap | null): string {
  if (dev && testIds) return testIds[TEST_KEY[kind]];
  return ADMOB_ANDROID[kind];
}
