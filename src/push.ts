import { Platform } from 'react-native';
// OneSignal push. App id comes from EXPO_PUBLIC_ONESIGNAL_APP_ID at build time.
// Guarded: if the id is missing or still "PENDING", push is skipped and the app works normally.
let started = false;
function appId(): string | null {
  const id = process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID;
  return id && id !== 'PENDING' && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}
export function initPush() {
  const id = appId(); if (!id || started || Platform.OS === 'web') return;
  try { const { OneSignal } = require('react-native-onesignal'); OneSignal.initialize(id); started = true; } catch { /* native module missing */ }
}
export async function askPushPermission(): Promise<boolean> {
  initPush(); if (!started) return false;
  try { const { OneSignal } = require('react-native-onesignal'); return await OneSignal.Notifications.requestPermission(true); } catch { return false; }
}
export function tagProfile(tags: Record<string, string>) {
  if (!started) return;
  try { const { OneSignal } = require('react-native-onesignal'); OneSignal.User.addTags(tags); } catch { /* ignore */ }
}
