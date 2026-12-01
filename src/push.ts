import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { bundledOneSignalAppId, resolveOneSignalAppId } from './onesignalAppId';
// OneSignal push. Public App ID (not a secret).
// EAS sets EXPO_PUBLIC_ONESIGNAL_APP_ID. If that is missing or still "PENDING",
// fall back to the Expo manifest extra, then app.json, so initialize still runs at startup.
let started = false;
function appId(): string | null {
  const extra = Constants.expoConfig?.extra?.oneSignalAppId;
  return resolveOneSignalAppId(
    process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID,
    typeof extra === 'string' ? extra : undefined,
    bundledOneSignalAppId(),
  );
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
