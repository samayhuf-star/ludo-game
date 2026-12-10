import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Linking } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Onboarding from './src/Onboarding'; import GameScreen from './src/Game'; import { PRIVACY_URL, TERMS_URL } from './src/Paywall'; import Settings from './src/Settings'; import { PaywallHost } from './src/PaywallHost';
import { initPurchases, restore, showPaywall } from './src/purchases'; import { initPush, tagProfile } from './src/push';
import { Profile, loadProfile, saveProfile, DEFAULT_PROFILE } from './src/profile';
import { Color } from './src/engine'; import { C, NAMES } from './src/theme';

export default function App() {
  const [seen, setSeen] = useState<boolean | null>(null); const [pro, setPro] = useState(false); const [play, setPlay] = useState<Color[] | null>(null);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE); const [settings, setSettings] = useState(false);
  const openPaywall = async () => setPro(await showPaywall());
  useEffect(() => { initPush(); initPurchases(setPro);
    Promise.all([AsyncStorage.getItem('onboarded.v2'), loadProfile()]).then(([v, p]) => { if (p) setProfile(p); setSeen(v === '1'); }).catch(() => setSeen(true)); }, []);
  const app = renderBody();
  return <>{app}<PaywallHost /></>;
  function renderBody(): React.ReactNode {
  if (seen === null) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  if (!seen) return <><StatusBar style="light" /><Onboarding onDone={async (p) => { await saveProfile(p); await AsyncStorage.setItem('onboarded.v2', '1'); setProfile(p);
    tagProfile({ played_before: String(p.playedBefore), opponents: String(p.opponents), minutes: p.minutes, reminders: String(p.reminders) }); setSeen(true); openPaywall(); }} /></>;
  if (settings) return <><StatusBar style="light" /><Settings pro={pro} onPro={setPro} onBack={() => setSettings(false)} /></>;
  const me = profile.color as Color; const game = (n: 1 | 3): Color[] => (n === 1 ? [me, ((me + 2) % 4) as Color] : [0, 1, 2, 3]);
  if (play) return <><StatusBar style="light" /><GameScreen players={play} human={me} showProof={profile.showProof} tip={profile.playedBefore === false} onExit={() => setPlay(null)} /></>;
  return (<View style={{ flex: 1, backgroundColor: C.bg, padding: 24, justifyContent: 'center' }}><StatusBar style="light" />
    <Pressable onPress={() => setSettings(true)} hitSlop={12} accessibilityLabel="Settings" testID="open-settings" style={{ position: 'absolute', top: 60, right: 24 }}><Text style={{ fontSize: 24 }}>⚙️</Text></Pressable>
    <Text style={{ fontSize: 46, textAlign: 'center' }}>🎲</Text><Text style={{ color: C.text, fontSize: 34, fontWeight: '900', textAlign: 'center' }}>Ludo Meets Snake</Text>
    <Text style={{ color: C.accent, textAlign: 'center', fontWeight: '700', marginBottom: 32 }}>{profile.name ? `Hi ${profile.name.trim()} · ${NAMES[me]} tokens` : 'Dice you can verify. Beware the snakes.'}{pro ? ' · Pro' : ''}</Text>
    {([[`Quick Play · ${profile.opponents === 1 ? '1 bot' : '3 bots'}${profile.opponents === 3 && !pro ? ' · Pro' : ''}`, game(profile.opponents)], [profile.opponents === 1 ? `Play vs 3 bots${pro ? '' : ' · Pro'}` : 'Play vs 1 bot', game(profile.opponents === 1 ? 3 : 1)]] as [string, Color[]][]).map(([t, p]) => <Pressable key={t} onPress={() => (p.length > 2 && !pro ? openPaywall() : setPlay(p))} style={{ backgroundColor: C.accent, borderRadius: 18, paddingVertical: 18, marginBottom: 12 }}><Text style={{ color: '#1a1200', fontWeight: '900', fontSize: 18, textAlign: 'center' }}>{t}</Text></Pressable>)}
    {!pro && <Pressable onPress={() => openPaywall()} style={{ padding: 14 }}><Text style={{ color: C.dim, textAlign: 'center', fontWeight: '700' }}>Go Pro · 7-day free trial</Text></Pressable>}
    <Pressable onPress={() => restore().then(setPro).catch(() => {})} style={{ padding: 6 }}><Text style={{ color: C.dim, textAlign: 'center', fontSize: 12 }}>Restore purchases</Text></Pressable>
    <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 8 }}>
      <Pressable onPress={() => Linking.openURL(TERMS_URL)} hitSlop={8}><Text style={{ color: C.accent, fontSize: 12, fontWeight: '700' }}>Terms of Use</Text></Pressable>
      <Text style={{ color: C.dim, fontSize: 12 }}>  ·  </Text>
      <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={8}><Text style={{ color: C.accent, fontSize: 12, fontWeight: '700' }}>Privacy Policy</Text></Pressable></View></View>);
}
}
