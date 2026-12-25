import { Platform } from 'react-native';

/** Firebase Analytics. Never throws: missing native module or config must not crash startup. */
let started = false;

function analytics(): any {
  if (Platform.OS !== 'android') return null;
  try {
    // Optional dependency. If the native module or google-services.json is absent, stay silent.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('@react-native-firebase/analytics');
    return mod?.default ?? mod;
  } catch {
    return null;
  }
}

export function initAnalytics(): void {
  if (started || Platform.OS !== 'android') return;
  started = true;
  try {
    const a = analytics();
    if (!a) return;
    const inst = typeof a === 'function' ? a() : a;
    Promise.resolve(inst?.setAnalyticsCollectionEnabled?.(true)).catch(() => {});
    Promise.resolve(inst?.logAppOpen?.()).catch(() => {});
  } catch {
    /* analytics unavailable */
  }
}

export function logEvent(name: string, params?: Record<string, string | number | boolean>): void {
  if (Platform.OS !== 'android') return;
  try {
    const a = analytics();
    if (!a) return;
    const inst = typeof a === 'function' ? a() : a;
    Promise.resolve(inst?.logEvent?.(name, params)).catch(() => {});
  } catch {
    /* ignore */
  }
}
