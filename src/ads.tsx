import React, { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { ADMOB_ANDROID, AdKind, adUnitFor } from './adUnits';
import { isFreeWithAds } from './freeMode';
import { logEvent } from './analytics';

export { ADMOB_ANDROID };
/** Android is free with ads: every feature is unlocked and no purchase UI is shown. iOS is unchanged. */
export const ANDROID_FREE_WITH_ADS = isFreeWithAds(Platform.OS);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let M: any = null;
function mod() {
  if (!ANDROID_FREE_WITH_ADS) return null;
  if (M === null) { try { M = require('react-native-google-mobile-ads'); } catch { M = false; } }
  return M || null;
}
const unit = (k: AdKind): string => adUnitFor(k, __DEV__, mod()?.TestIds);
const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> => new Promise<T>((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });

let ready = false; const listeners = new Set<() => void>();
let inter: any = null; let interLoaded = false; let appOpen: any = null; let appOpenLoaded = false; let rewarded: any = null; let rewardedLoaded = false;
/** Last time ANY full-screen ad closed (or app start). Interstitial cooldown 75s; app-open cooldown 3 min. */
let lastFullscreen = Date.now(); let busy = false; let busyUntil = 0; let bgAt = 0;
const INTERSTITIAL_GAP_MS = 75_000; const APP_OPEN_GAP_MS = 180_000; const MIN_BACKGROUND_MS = 15_000;
const markBusy = () => { busy = true; busyUntil = Date.now() + 90_000; };            // watchdog: never stay "busy" forever if CLOSED is missed
const markClosed = () => { busy = false; lastFullscreen = Date.now(); };
const isBusy = () => busy && Date.now() < busyUntil;

function safe(fn: () => void) { try { fn(); } catch { /* ads must never crash the app */ } }
function loadInterstitial() { safe(() => {
  const m = mod(); if (!m) return;
  inter = m.InterstitialAd.createForAdRequest(unit('interstitial')); interLoaded = false;
  inter.addAdEventListener(m.AdEventType.LOADED, () => { interLoaded = true; });
  inter.addAdEventListener(m.AdEventType.CLOSED, () => { markClosed(); setTimeout(loadInterstitial, 1000); });
  inter.addAdEventListener(m.AdEventType.ERROR, () => { interLoaded = false; busy = false; setTimeout(loadInterstitial, 60_000); });
  inter.load();
}); }
function loadAppOpen() { safe(() => {
  const m = mod(); if (!m) return;
  appOpen = m.AppOpenAd.createForAdRequest(unit('appOpen')); appOpenLoaded = false;
  appOpen.addAdEventListener(m.AdEventType.LOADED, () => { appOpenLoaded = true; });
  appOpen.addAdEventListener(m.AdEventType.CLOSED, () => { markClosed(); setTimeout(loadAppOpen, 1000); });
  appOpen.addAdEventListener(m.AdEventType.ERROR, () => { appOpenLoaded = false; busy = false; setTimeout(loadAppOpen, 60_000); });
  appOpen.load();
}); }
function loadRewarded() { safe(() => {
  const m = mod(); if (!m) return;
  rewarded = m.RewardedAd.createForAdRequest(unit('rewarded')); rewardedLoaded = false;
  rewarded.addAdEventListener(m.RewardedAdEventType.LOADED, () => { rewardedLoaded = true; });
  rewarded.addAdEventListener(m.AdEventType.ERROR, () => { rewardedLoaded = false; setTimeout(loadRewarded, 60_000); });
  rewarded.load();
}); }

/** Non-blocking: call without awaiting. Consent + SDK init are time-boxed so a slow network never stalls anything. */
export async function initAds(): Promise<void> {
  const m = mod(); if (!m || ready) return;
  try {
    try {
      const { AdsConsent, AdsConsentStatus } = m;
      const info: any = await withTimeout<any>(AdsConsent.requestInfoUpdate(), 8000);
      if (info.isConsentFormAvailable && info.status === AdsConsentStatus.REQUIRED) await withTimeout(AdsConsent.showForm(), 120_000);
    } catch { /* consent unavailable/slow: continue; SDK serves non-personalised/limited ads as required */ }
    await withTimeout(m.default().initialize(), 10_000);
    ready = true; loadInterstitial(); loadAppOpen(); loadRewarded(); listeners.forEach((l) => l());
    AppState.addEventListener('change', (next) => {
      if (/inactive|background/.test(next)) { if (!bgAt) bgAt = Date.now(); return; }
      if (next !== 'active') return;
      const away = bgAt ? Date.now() - bgAt : 0; bgAt = 0;
      // App Open on resume only: never on cold start, never right after another full-screen ad, never when away < 15s.
      if (!appOpenLoaded || isBusy() || away < MIN_BACKGROUND_MS || Date.now() - lastFullscreen < APP_OPEN_GAP_MS) return;
      markBusy(); safe(() => appOpen.show().catch(() => { busy = false; }));
    });
  } catch { /* ads stay off until next launch */ }
}

/** Natural pause (finished game left / new game). 75s cooldown across all full-screen ads. */
export function maybeShowInterstitial(): void {
  if (!ready || !interLoaded || isBusy() || Date.now() - lastFullscreen < INTERSTITIAL_GAP_MS) return;
  markBusy(); interLoaded = false; logEvent('interstitial_show');
  safe(() => inter.show().catch(() => { busy = false; }));
}

export const rewardedReady = (): boolean => ready && rewardedLoaded;
/** Optional rewarded ad. Resolves true only if the user earned the reward; false on no-fill, error, dismissal, or 45s timeout. */
export function showRewarded(): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const m = mod(); if (!m || !ready || !rewardedLoaded || isBusy()) { resolve(false); return; }
    let earned = false; let done = false; const r = rewarded;
    const finish = (v: boolean) => { if (done) return; done = true; clearTimeout(guard); unsubs.forEach((u) => safe(u)); markClosed(); rewardedLoaded = false; setTimeout(loadRewarded, 500); resolve(v); };
    const unsubs: (() => void)[] = [];
    const guard = setTimeout(() => finish(earned), 45_000);   // unfreeze UI even if the SDK never reports back
    try {
      unsubs.push(r.addAdEventListener(m.RewardedAdEventType.EARNED_REWARD, () => { earned = true; }));
      unsubs.push(r.addAdEventListener(m.AdEventType.CLOSED, () => finish(earned)));
      unsubs.push(r.addAdEventListener(m.AdEventType.ERROR, () => finish(false)));
      markBusy(); logEvent('rewarded_show'); Promise.resolve(r.show()).catch(() => finish(false));
    } catch { finish(false); }
  });
}

export function BannerSlot() {
  const [ok, setOk] = useState(ready);
  useEffect(() => { const l = () => setOk(true); listeners.add(l); if (ready) setOk(true); return () => { listeners.delete(l); }; }, []);
  const m = mod(); if (!m || !ok) return null;
  const { BannerAd, BannerAdSize } = m;
  return <View style={{ alignItems: 'center', minHeight: 50 }}><BannerAd unitId={unit('banner')} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} onAdFailedToLoad={() => {}} /></View>;
}
