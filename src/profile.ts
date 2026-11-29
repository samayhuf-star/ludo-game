import AsyncStorage from '@react-native-async-storage/async-storage';
export type Profile = {
  name: string; playedBefore: boolean | null; color: 0 | 1 | 2 | 3; opponents: 1 | 3;
  showProof: boolean; minutes: '5' | '15' | '30+'; reminders: boolean; createdAt: string;
};
export const DEFAULT_PROFILE: Profile = { name: '', playedBefore: null, color: 0, opponents: 3, showProof: true, minutes: '15', reminders: false, createdAt: '' };
const KEY = 'profile.v1';
export async function loadProfile(): Promise<Profile | null> { try { const v = await AsyncStorage.getItem(KEY); return v ? { ...DEFAULT_PROFILE, ...JSON.parse(v) } : null; } catch { return null; } }
export async function saveProfile(p: Profile) { await AsyncStorage.setItem(KEY, JSON.stringify(p)); }
