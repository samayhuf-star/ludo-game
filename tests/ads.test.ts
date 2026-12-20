import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ads = readFileSync(new URL('../src/ads.tsx', import.meta.url), 'utf8');
const cfg = readFileSync(new URL('../app.config.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');

test('Android AdMob IDs are real units under the Krosz publisher (no Google test IDs in source)', () => {
  for (const id of ['~5531021980', '/6003016467', '/2190542776', '/1457035285', '/6419532017', '/6689501469']) assert.ok(ads.includes(id), id);
  assert.ok(ads.includes('ca-app-pub-1744216572388334'));
  assert.equal(ads.includes('3940256099942544'), false);
  assert.ok(cfg.includes('ca-app-pub-1744216572388334~5531021980'));
  assert.equal(cfg.includes('3940256099942544'), false);
});

test('Android is free with ads and the paywall entry points are Android-gated, iOS keeps them', () => {
  assert.ok(ads.includes("Platform.OS === 'android'"));
  assert.ok(app.includes('ANDROID_FREE_WITH_ADS || proState'));
  assert.ok(app.includes('setPaywall(!ANDROID_FREE_WITH_ADS)'));
  assert.ok(app.includes('<Paywall'));
  assert.ok(app.includes('initPurchases(setPro)'));
});

test('AdMob plugin is skipped for iOS builds', () => {
  assert.ok(cfg.includes("EAS_BUILD_PLATFORM === 'ios'"));
});
