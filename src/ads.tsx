import React, { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';

/** Android is free with ads: every feature is unlocked and no purchase UI is shown. iOS is unchanged. */
export const ANDROID_FREE_WITH_ADS = Platform.OS === 'android';

const PUB = 'ca-app-pub-1744216572388334';
/** Production AdMob IDs for com.samay.ludohonest. Google test IDs are used only in __DEV__. */
export const ADMOB_ANDROID = {
  appId: PUB + '~5531021980',
  banner: PUB + '/6003016467',
  interstitial: PUB + '/2190542776',
  rewarded: PUB + '/1457035285',
  appOpen: PUB + '/6689501469',
} as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let M: any = null;
function mod() {
  if (!ANDROID_FREE_WITH_ADS) return null;
  if (M === null) { try { M = require('react-native-google-mobile-ads'); } catch { M = false; } }
  return M || null;
}

function unit(k: 'banner' | 'interstitial' | 'rewarded' | 'appOpen'): string {
  const m = mod();
  if (__DEV__ && m) {
    return {
      banner: m.TestIds.BANNER,
      interstitial: m.TestIds.INTERSTITIAL,
      rewarded: m.TestIds.REWARDED,
      appOpen: m.TestIds.APP_OPEN,
    }[k];
  }
  return ADMOB_ANDROID[k];
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }).catch(() => { clearTimeout(t); resolve(null); });
  });
}

let ready = false;
const listeners = new Set<() => void>();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let inter: any = null; let interLoaded = false;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let appOpen: any = null; let appOpenLoaded = false;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let rewarded: any = null; let rewardedLoaded = false;
let lastFullscreen = 0;
const INTERSTITIAL_GAP_MS = 75_000;
const APP_OPEN_GAP_MS = 4 * 60_000;
let coldStartDone = false;
let sawBackground = false;

function loadInterstitial() {
  const m = mod(); if (!m) return;
  try {
    inter = m.InterstitialAd.createForAdRequest(unit('interstitial')); interLoaded = false;
    inter.addAdEventListener(m.AdEventType.LOADED, () => { interLoaded = true; });
    inter.addAdEventListener(m.AdEventType.CLOSED, () => { lastFullscreen = Date.now(); loadInterstitial(); });
    inter.addAdEventListener(m.AdEventType.ERROR, () => { interLoaded = false; });
    inter.load();
  } catch { interLoaded = false; }
}
function loadAppOpen() {
  const m = mod(); if (!m) return;
  try {
    appOpen = m.AppOpenAd.createForAdRequest(unit('appOpen')); appOpenLoaded = false;
    appOpen.addAdEventListener(m.AdEventType.LOADED, () => { appOpenLoaded = true; });
    appOpen.addAdEventListener(m.AdEventType.CLOSED, () => { lastFullscreen = Date.now(); loadAppOpen(); });
    appOpen.addAdEventListener(m.AdEventType.ERROR, () => { appOpenLoaded = false; });
    appOpen.load();
  } catch { appOpenLoaded = false; }
}
function loadRewarded() {
  const m = mod(); if (!m) return;
  try {
    rewarded = m.RewardedAd.createForAdRequest(unit('rewarded')); rewardedLoaded = false;
    rewarded.addAdEventListener(m.RewardedAdEventType.LOADED, () => { rewardedLoaded = true; });
    rewarded.addAdEventListener(m.AdEventType.CLOSED, () => { lastFullscreen = Date.now(); loadRewarded(); });
    rewarded.addAdEventListener(m.AdEventType.ERROR, () => { rewardedLoaded = false; });
    rewarded.load();
  } catch { rewardedLoaded = false; }
}

export async function initAds(): Promise<void> {
  const m = mod(); if (!m || ready) return;
  try {
    const { AdsConsent, AdsConsentStatus } = m;
    const info: any = await withTimeout(AdsConsent.requestInfoUpdate(), 4000);
    if (info?.isConsentFormAvailable && info.status === AdsConsentStatus.REQUIRED) {
      await withTimeout(AdsConsent.showForm(), 8000);
    }
    await withTimeout(m.default().initialize(), 8000);
    ready = true; loadInterstitial(); loadAppOpen(); loadRewarded(); listeners.forEach((l) => l());
    // Mark cold start complete after the first screen has had time to render, so App Open never blocks launch.
    setTimeout(() => { coldStartDone = true; }, 4000);
    let prev: string = AppState.currentState ?? 'active';
    AppState.addEventListener('change', (next) => {
      if (next === 'background' || next === 'inactive') sawBackground = true;
      const resumed = /inactive|background/.test(prev) && next === 'active';
      prev = next;
      if (!resumed || !coldStartDone || !sawBackground) return;
      if (!appOpenLoaded || Date.now() - lastFullscreen < APP_OPEN_GAP_MS) return;
      lastFullscreen = Date.now();
      try { appOpen.show(); } catch { /* never block resume */ }
    });
  } catch { /* ads stay off; gameplay continues */ }
}

/** Natural pause: leaving a match or game-over. 75s cooldown so ads monetize without interrupting play. */
export function maybeShowInterstitial(): void {
  if (!ready || !interLoaded) return;
  if (Date.now() - lastFullscreen < INTERSTITIAL_GAP_MS) return;
  lastFullscreen = Date.now();
  try { inter.show(); } catch { /* ignore */ }
}

/** Optional rewarded ad. Resolves true only if the user earned the reward. Never throws. */
export function showRewarded(): Promise<boolean> {
  return new Promise((resolve) => {
    const m = mod();
    if (!m || !ready || !rewarded || !rewardedLoaded) { resolve(false); return; }
    let earned = false; let settled = false;
    const done = (v: boolean) => { if (!settled) { settled = true; resolve(v); } };
    const timer = setTimeout(() => done(earned), 60_000);
    try {
      rewarded.addAdEventListener(m.RewardedAdEventType.EARNED_REWARD, () => { earned = true; });
      rewarded.addAdEventListener(m.AdEventType.CLOSED, () => { clearTimeout(timer); done(earned); });
      rewarded.addAdEventListener(m.AdEventType.ERROR, () => { clearTimeout(timer); done(false); });
      rewarded.show();
    } catch { clearTimeout(timer); done(false); }
  });
}

export function BannerSlot() {
  const [ok, setOk] = useState(ready);
  useEffect(() => { const l = () => setOk(true); listeners.add(l); return () => { listeners.delete(l); }; }, []);
  const m = mod(); if (!ANDROID_FREE_WITH_ADS || !m || !ok) return null;
  try {
    const { BannerAd, BannerAdSize } = m;
    return (
      <View style={{ alignItems: 'center', width: '100%', paddingBottom: 4 }}>
        <BannerAd unitId={unit('banner')} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} />
      </View>
    );
  } catch { return null; }
}
