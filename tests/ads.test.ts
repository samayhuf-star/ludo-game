import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ADMOB_ANDROID, adUnitFor, AdKind } from '../src/adUnits';
import { isFreeWithAds, purchaseUiEnabled, shouldShowPaywall, isUnlocked } from '../src/freeMode';

const read = (p: string) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const TEST_IDS = { BANNER: 'ca-app-pub-3940256099942544/9214589741', INTERSTITIAL: 'ca-app-pub-3940256099942544/1033173712', REWARDED: 'ca-app-pub-3940256099942544/5224354917', APP_OPEN: 'ca-app-pub-3940256099942544/9257395921' };
const PROD: Record<AdKind, string> = { banner: 'ca-app-pub-1744216572388334/6003016467', interstitial: 'ca-app-pub-1744216572388334/2190542776', rewarded: 'ca-app-pub-1744216572388334/1457035285', appOpen: 'ca-app-pub-1744216572388334/6689501469' };

test('production AdMob ids resolve in non-dev (even when test ids are available)', () => {
  for (const k of Object.keys(PROD) as AdKind[]) { assert.equal(adUnitFor(k, false, TEST_IDS), PROD[k]); assert.equal(adUnitFor(k, false), PROD[k]); }
  assert.equal(ADMOB_ANDROID.appId, 'ca-app-pub-1744216572388334~5531021980');
});
test('Google test ids only under dev', () => {
  assert.equal(adUnitFor('banner', true, TEST_IDS), TEST_IDS.BANNER);
  assert.equal(adUnitFor('rewarded', true, TEST_IDS), TEST_IDS.REWARDED);
  assert.equal(adUnitFor('interstitial', true, null), PROD.interstitial); // no SDK test ids => never invent one
});
test('no Google test publisher id (3940256099942544) in shipped source or config', () => {
  for (const f of ['src/ads.tsx', 'src/adUnits.ts', 'app.config.js', 'app.json', 'App.tsx']) assert.equal(read(f).includes('3940256099942544'), false, f);
});
test('AdMob app id + AD_ID permission wired in app.config for Android', () => {
  const cfg = read('app.config.js');
  assert.ok(cfg.includes('ca-app-pub-1744216572388334~5531021980'));
  assert.ok(cfg.includes('com.google.android.gms.permission.AD_ID'));
  assert.ok(cfg.includes('ANDROID_VERSION_CODE = 9'));
  assert.ok(cfg.includes("googleServicesFile"));
});
test('Android is 100% free: no paywall, no purchase UI, everything unlocked', () => {
  assert.ok(isFreeWithAds('android')); assert.equal(purchaseUiEnabled('android'), false);
  for (const requested of [true, false]) for (const pro of [true, false]) assert.equal(shouldShowPaywall('android', requested, pro), false);
  assert.equal(isUnlocked('android', false), true);
});
test('iOS paywall and gating are intact', () => {
  assert.equal(isFreeWithAds('ios'), false); assert.equal(purchaseUiEnabled('ios'), true);
  assert.equal(shouldShowPaywall('ios', true, false), true); assert.equal(shouldShowPaywall('ios', true, true), false);
  assert.equal(isUnlocked('ios', false), false); assert.equal(isUnlocked('ios', true), true);
});
test('every purchase surface in App/Onboarding goes through the free-mode gate', () => {
  const app = read('App.tsx'), onb = read('src/Onboarding.tsx');
  assert.ok(app.includes('shouldShowPaywall(Platform.OS'));
  assert.ok(app.includes('isUnlocked(Platform.OS'));
  assert.ok(/purchaseUiEnabled\(Platform\.OS\) && !pro && <Pressable[^>]*>.{0,200}Go Pro/s.test(app));
  assert.ok(/purchaseUiEnabled\(Platform\.OS\) && <Pressable onPress=\{\(\) => restore\(\)/.test(app));
  assert.ok(app.includes('else initPurchases(setPro)') && app.includes('if (ANDROID_FREE_WITH_ADS) {')); // RevenueCat never configured on Android
  assert.ok(onb.includes("purchaseUiEnabled(Platform.OS) ? ' (Pro)'"));
  assert.ok(app.includes('<Paywall')); // iOS still renders it
});
test('ad placements: banner on home + game, interstitial on exit, rewarded reroll, app open on resume, all guarded', () => {
  const app = read('App.tsx'), game = read('src/Game.tsx'), ads = read('src/ads.tsx');
  assert.ok(app.includes('<BannerSlot />') && game.includes('<BannerSlot />'));
  assert.ok(app.includes('maybeShowInterstitial()'));
  assert.ok(game.includes('showRewarded()'));
  assert.ok(ads.includes('AppOpenAd') && ads.includes('MIN_BACKGROUND_MS'));
  assert.ok(ads.includes('withTimeout') && ads.includes('safe(')); // timeouts + try/catch
});
test('AdMob plugin and Firebase are skipped for iOS builds', () => {
  assert.ok(read('app.config.js').includes("EAS_BUILD_PLATFORM === 'ios'"));
  const rn = read('react-native.config.js'); assert.ok(rn.includes('ios: null'));
});
test('analytics never throws without Firebase', async () => {
  // analytics.ts imports react-native; only check its guard structure here
  const a = read('src/analytics.ts'); assert.ok(a.includes('try {') && a.includes('.catch(() => {})'));
  assert.ok(readdirSync(new URL('../src', import.meta.url)).includes('analytics.ts'));
});
