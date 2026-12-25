import { Platform } from 'react-native';
// Firebase Analytics (Android only). Never throws: if google-services.json was not bundled, or Firebase is not ready,
// every call silently no-ops. Native Firebase modules are only linked when google-services.json exists at build time.
let A: any = null;
function mod() {
  if (Platform.OS !== 'android') return null;
  if (A === null) { try { A = require('@react-native-firebase/analytics').default; } catch { A = false; } }
  return A || null;
}
export function initAnalytics(): void {
  try { const a = mod(); if (a) Promise.resolve(a().setAnalyticsCollectionEnabled(true)).catch(() => {}); } catch { /* firebase not ready */ }
}
export function logEvent(name: string, params?: Record<string, string | number | boolean>): void {
  try { const a = mod(); if (a) Promise.resolve(a().logEvent(name, params)).catch(() => {}); } catch { /* ignore */ }
}
