import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Linking, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Onboarding from './src/Onboarding'; import GameScreen from './src/Game'; import Paywall, { PRIVACY_URL, TERMS_URL } from './src/Paywall';
import { initPurchases, restore } from './src/purchases'; import { initAnalytics, logEvent } from './src/analytics'; import { shouldShowPaywall, isUnlocked, purchaseUiEnabled } from './src/freeMode'; import { ANDROID_FREE_WITH_ADS, initAds, maybeShowInterstitial, BannerSlot } from './src/ads'; import { initPush, tagProfile } from './src/push';
import { Profile, loadProfile, saveProfile, DEFAULT_PROFILE } from './src/profile';
import { Color } from './src/engine'; import { C, NAMES } from './src/theme';

export default function App() {
  const [seen, setSeen] = useState<boolean | null>(null); const [proState, setPro] = useState(false); const pro = isUnlocked(Platform.OS, proState); const [play, setPlay] = useState<Color[] | null>(null);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE); const [paywall, setPaywall] = useState(false);
  useEffect(() => { initPush(); if (ANDROID_FREE_WITH_ADS) { initAnalytics(); logEvent('app_launch'); initAds().catch(() => {}); } else initPurchases(setPro);
    Promise.all([AsyncStorage.getItem('onboarded.v2'), loadProfile()]).then(([v, p]) => { if (p) setProfile(p); setSeen(v === '1'); }).catch(() => setSeen(true)); }, []);
  if (seen === null) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  if (!seen) return <><StatusBar style="light" /><Onboarding onDone={async (p) => { await saveProfile(p); await AsyncStorage.setItem('onboarded.v2', '1'); setProfile(p);
    tagProfile({ played_before: String(p.playedBefore), opponents: String(p.opponents), minutes: p.minutes, reminders: String(p.reminders) }); setSeen(true); setPaywall(purchaseUiEnabled(Platform.OS)); }} /></>;
  if (shouldShowPaywall(Platform.OS, paywall, pro)) return <><StatusBar style="light" /><Paywall name={profile.name.trim()} onClose={() => setPaywall(false)} /></>;
  const me = profile.color as Color; const game = (n: 1 | 3): Color[] => (n === 1 ? [me, ((me + 2) % 4) as Color] : [0, 1, 2, 3]);
  if (play) return <><StatusBar style="light" /><GameScreen players={play} human={me} showProof={profile.showProof} tip={profile.playedBefore === false} onExit={() => { setPlay(null); maybeShowInterstitial(); }} /></>;
  return (<View style={{ flex: 1, backgroundColor: C.bg, padding: 24, justifyContent: 'center' }}><StatusBar style="light" />
    <Text style={{ fontSize: 46, textAlign: 'center' }}>🎲</Text><Text style={{ color: C.text, fontSize: 34, fontWeight: '900', textAlign: 'center' }}>Ludo Meets Snake</Text>
    <Text style={{ color: C.accent, textAlign: 'center', fontWeight: '700', marginBottom: 32 }}>{profile.name ? `Hi ${profile.name.trim()} · ${NAMES[me]} tokens` : 'Dice you can verify. Beware the snakes.'}{pro && purchaseUiEnabled(Platform.OS) ? ' · Pro' : ''}</Text>
    {([[`Quick Play · ${profile.opponents === 1 ? '1 bot' : '3 bots'}${profile.opponents === 3 && !pro ? ' · Pro' : ''}`, game(profile.opponents)], [profile.opponents === 1 ? `Play vs 3 bots${pro ? '' : ' · Pro'}` : 'Play vs 1 bot', game(profile.opponents === 1 ? 3 : 1)]] as [string, Color[]][]).map(([t, p]) => <Pressable key={t} onPress={() => { if (p.length > 2 && !pro) { setPaywall(true); return; } logEvent('game_start', { bots: p.length - 1 }); setPlay(p); }} style={{ backgroundColor: C.accent, borderRadius: 18, paddingVertical: 18, marginBottom: 12 }}><Text style={{ color: '#1a1200', fontWeight: '900', fontSize: 18, textAlign: 'center' }}>{t}</Text></Pressable>)}
    {purchaseUiEnabled(Platform.OS) && !pro && <Pressable onPress={() => setPaywall(true)} style={{ padding: 14 }}><Text style={{ color: C.dim, textAlign: 'center', fontWeight: '700' }}>Go Pro · 7-day free trial</Text></Pressable>}
    {purchaseUiEnabled(Platform.OS) && <Pressable onPress={() => restore().then(setPro).catch(() => {})} style={{ padding: 6 }}><Text style={{ color: C.dim, textAlign: 'center', fontSize: 12 }}>Restore purchases</Text></Pressable>}
    <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 8 }}>
      <Pressable onPress={() => Linking.openURL(TERMS_URL)} hitSlop={8}><Text style={{ color: C.accent, fontSize: 12, fontWeight: '700' }}>Terms of Use</Text></Pressable>
      <Text style={{ color: C.dim, fontSize: 12 }}>  ·  </Text>
      <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={8}><Text style={{ color: C.accent, fontSize: 12, fontWeight: '700' }}>Privacy Policy</Text></Pressable></View>
    <View style={{ marginTop: 16 }}><BannerSlot /></View></View>);
}
