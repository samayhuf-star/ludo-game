import React, { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';

/** Android is free with ads: every feature is unlocked and no purchase UI is shown. iOS is unchanged. */
export const ANDROID_FREE_WITH_ADS = Platform.OS === 'android';

const PUB = 'ca-app-pub-1744216572388334';
/** Production AdMob IDs for com.samay.ludohonest (publisher ${PUB}). Google test IDs are used only in __DEV__. */
export const ADMOB_ANDROID = {
  appId: PUB + '~5531021980',
  banner: PUB + '/6003016467',
  interstitial: PUB + '/2190542776',
  rewarded: PUB + '/1457035285',
  native: PUB + '/6419532017',
  appOpen: PUB + '/6689501469',
} as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let M: any = null;
function mod() {
  if (!ANDROID_FREE_WITH_ADS) return null;
  if (M === null) { try { M = require('react-native-google-mobile-ads'); } catch { M = false; } }
  return M || null;
}
function unit(k: 'banner' | 'interstitial' | 'appOpen'): string {
  const m = mod();
  if (__DEV__ && m) return { banner: m.TestIds.BANNER, interstitial: m.TestIds.INTERSTITIAL, appOpen: m.TestIds.APP_OPEN }[k];
  return ADMOB_ANDROID[k];
}

let ready = false; const listeners = new Set<() => void>();
let inter: any = null; let interLoaded = false; let appOpen: any = null; let appOpenLoaded = false;
let lastFullscreen = Date.now(); const GAP_MS = 120000; let games = 0;

function loadInterstitial() {
  const m = mod(); if (!m) return;
  inter = m.InterstitialAd.createForAdRequest(unit('interstitial')); interLoaded = false;
  inter.addAdEventListener(m.AdEventType.LOADED, () => { interLoaded = true; });
  inter.addAdEventListener(m.AdEventType.CLOSED, () => { lastFullscreen = Date.now(); loadInterstitial(); });
  inter.addAdEventListener(m.AdEventType.ERROR, () => { interLoaded = false; });
  inter.load();
}
function loadAppOpen() {
  const m = mod(); if (!m) return;
  appOpen = m.AppOpenAd.createForAdRequest(unit('appOpen')); appOpenLoaded = false;
  appOpen.addAdEventListener(m.AdEventType.LOADED, () => { appOpenLoaded = true; });
  appOpen.addAdEventListener(m.AdEventType.CLOSED, () => { lastFullscreen = Date.now(); loadAppOpen(); });
  appOpen.addAdEventListener(m.AdEventType.ERROR, () => { appOpenLoaded = false; });
  appOpen.load();
}

export async function initAds(): Promise<void> {
  const m = mod(); if (!m || ready) return;
  try {
    const { AdsConsent, AdsConsentStatus } = m;
    const info = await AdsConsent.requestInfoUpdate();
    if (info.isConsentFormAvailable && info.status === AdsConsentStatus.REQUIRED) await AdsConsent.showForm();
    await m.default().initialize();
    ready = true; loadInterstitial(); loadAppOpen(); listeners.forEach((l) => l());
    let prev: string = AppState.currentState ?? 'active';
    AppState.addEventListener('change', (next) => {
      if (/inactive|background/.test(prev) && next === 'active' && appOpenLoaded && Date.now() - lastFullscreen > GAP_MS * 2) { lastFullscreen = Date.now(); try { appOpen.show(); } catch { /* ignore */ } }
      prev = next;
    });
  } catch { /* ads stay off until next launch */ }
}

/** Natural pause: call when a finished game is left. Skips the first game and respects a 2 minute gap. */
export function maybeShowInterstitial(): void {
  if (!ready) return; games += 1;
  if (games < 2 || !interLoaded || Date.now() - lastFullscreen < GAP_MS) return;
  lastFullscreen = Date.now(); try { inter.show(); } catch { /* ignore */ }
}

export function BannerSlot() {
  const [ok, setOk] = useState(ready);
  useEffect(() => { const l = () => setOk(true); listeners.add(l); return () => { listeners.delete(l); }; }, []);
  const m = mod(); if (!m || !ok) return null;
  const { BannerAd, BannerAdSize } = m;
  return <View style={{ alignItems: 'center' }}><BannerAd unitId={unit('banner')} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} /></View>;
}
