import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Linking, ScrollView, TextInput, Switch } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Onboarding from './src/Onboarding';
import GameScreen from './src/Game';
import Levels from './src/Levels';
import Paywall, { PRIVACY_URL, TERMS_URL } from './src/Paywall';
import { initPurchases, restore } from './src/purchases';
import { ANDROID_FREE_WITH_ADS, initAds, maybeShowInterstitial, BannerSlot } from './src/ads';
import { initPush, tagProfile } from './src/push';
import { initAnalytics, logEvent } from './src/analytics';
import { Profile, loadProfile, saveProfile, DEFAULT_PROFILE } from './src/profile';
import { Color } from './src/engine';
import { C, NAMES } from './src/theme';
import { Seat, SeatKind, PlayMode, makeSeats, validatePassPlay } from './src/match';
import { LEVELS, loadProgress, saveProgress, recordRun, scoreRun, type Level, type Progress } from './src/levels';

type Screen = 'home' | 'setup' | 'levels' | 'game';
type SetupKind = 'bots' | 'pass';

export default function App() {
  const [seen, setSeen] = useState<boolean | null>(null);
  const [proState, setPro] = useState(false);
  const pro = ANDROID_FREE_WITH_ADS || proState;
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [paywall, setPaywall] = useState(false);
  const [screen, setScreen] = useState<Screen>('home');
  const [setupKind, setSetupKind] = useState<SetupKind>('bots');
  const [count, setCount] = useState<2 | 3 | 4>(4);
  const [kinds, setKinds] = useState<SeatKind[]>(['human', 'bot', 'bot', 'bot']);
  const [names, setNames] = useState<string[]>(['You', 'Green', 'Yellow', 'Blue']);
  const [mode, setMode] = useState<PlayMode>('classic');
  const [haptics, setHaptics] = useState(true);
  const [sound, setSound] = useState(true);
  const [seats, setSeats] = useState<Seat[] | null>(null);
  const [level, setLevel] = useState<Level | null>(null);
  const [progress, setProgress] = useState<Progress>({ unlocked: 1, stars: {} });
  const [wins, setWins] = useState<Record<string, number>>({});
  const [gameKey, setGameKey] = useState(0);
  const [lastWinner, setLastWinner] = useState<string>('');

  useEffect(() => {
    initPush(); initAnalytics();
    if (ANDROID_FREE_WITH_ADS) initAds(); else initPurchases(setPro);
    Promise.all([AsyncStorage.getItem('onboarded.v2'), loadProfile(), loadProgress(), AsyncStorage.getItem('wins.v1')]).then(([v, p, prog, w]) => {
      if (p) { setProfile(p); setNames((n) => { const next = [...n]; next[0] = p.name.trim() || 'You'; return next; }); }
      setProgress(prog);
      if (w) try { setWins(JSON.parse(w)); } catch { /* ignore */ }
      setSeen(v === '1');
    }).catch(() => setSeen(true));
  }, []);

  if (seen === null) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  if (!seen) return <><StatusBar style="light" /><Onboarding onDone={async (p) => { await saveProfile(p); await AsyncStorage.setItem('onboarded.v2', '1'); setProfile(p);
    tagProfile({ played_before: String(p.playedBefore), opponents: String(p.opponents), minutes: p.minutes, reminders: String(p.reminders) }); setSeen(true); setPaywall(!ANDROID_FREE_WITH_ADS); }} /></>;
  if (paywall && !pro && !ANDROID_FREE_WITH_ADS) return <><StatusBar style="light" /><Paywall name={profile.name.trim()} onClose={() => setPaywall(false)} /></>;

  const start = (next: Seat[], lvl: Level | null = null) => {
    setSeats(next); setLevel(lvl); setLastWinner(''); setGameKey((k) => k + 1); setScreen('game');
    logEvent('match_start', { mode, seats: next.length });
  };

  if (screen === 'levels') return <><StatusBar style="light" /><Levels progress={progress} pro={true} onPro={() => {}} onBack={() => setScreen('home')} onPick={(l) => {
    const bots = l.bots;
    const next = makeSeats(bots === 1 ? 2 : 4, ['human', 'bot', 'bot', 'bot'], [profile.name.trim() || 'You', 'Bot', 'Bot', 'Bot']);
    start(next, l);
  }} /></>;

  if (screen === 'game' && seats) return <><StatusBar style="light" /><GameScreen key={gameKey} seats={seats} mode={level ? 'classic' : mode} snakes={level?.snakes} skill={level?.skill ?? 'normal'} showProof={profile.showProof} tip={profile.playedBefore === false} settings={{ haptics, sound }} onRematch={() => { setLastWinner(''); setGameKey((k) => k + 1); }} onFinished={(winner) => {
    const seat = seats.find((s) => s.color === winner);
    const name = seat?.name ?? NAMES[winner];
    setLastWinner(name);
    setWins((prev) => {
      const next = { ...prev, [name]: (prev[name] ?? 0) + 1 };
      AsyncStorage.setItem('wins.v1', JSON.stringify(next)).catch(() => {});
      return next;
    });
    if (level) {
      const stars = scoreRun(level, { won: seat?.kind === 'human', turns: 20, captures: 0 });
      const np = recordRun(progress, level, seat?.kind === 'human' ? Math.max(1, stars) : 0);
      setProgress(np); saveProgress(np);
    }
  }} onExit={() => { setScreen(level ? 'levels' : 'home'); setSeats(null); setLevel(null); maybeShowInterstitial(); logEvent('match_exit'); }} /></>;

  if (screen === 'setup') {
    const err = setupKind === 'pass' ? validatePassPlay(count, kinds) : null;
    return (<ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 22, paddingTop: 56, paddingBottom: 100 }}><StatusBar style="light" />
      <Pressable onPress={() => setScreen('home')}><Text style={{ color: C.accent, fontWeight: '800' }}>‹ Back</Text></Pressable>
      <Text style={{ color: C.text, fontSize: 28, fontWeight: '900', marginVertical: 10 }}>{setupKind === 'pass' ? 'Pass & Play' : 'Play vs Bots'}</Text>
      <Text style={{ color: C.dim, marginBottom: 10 }}>Players</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        {([2, 3, 4] as const).map((n) => <Pressable key={n} onPress={() => setCount(n)} style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: count === n ? C.accent : C.card }}><Text style={{ textAlign: 'center', fontWeight: '900', color: count === n ? '#1a1200' : C.text }}>{n}</Text></Pressable>)}
      </View>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={{ backgroundColor: C.card, borderRadius: 14, padding: 12, marginBottom: 10 }}>
          <Text style={{ color: C.players[count === 2 ? [0, 2][i] : i], fontWeight: '900', marginBottom: 6 }}>{NAMES[count === 2 ? [0, 2][i] : i]}</Text>
          <TextInput value={names[i]} onChangeText={(t) => setNames((prev) => { const n = [...prev]; n[i] = t.slice(0, 16); return n; })} placeholder="Name" placeholderTextColor={C.dim} style={{ backgroundColor: C.card2, color: C.text, borderRadius: 10, padding: 10, marginBottom: 8 }} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['human', 'bot'] as SeatKind[]).map((k) => <Pressable key={k} onPress={() => setKinds((prev) => { const n = [...prev]; n[i] = k; return n; })} style={{ flex: 1, padding: 10, borderRadius: 10, backgroundColor: kinds[i] === k ? C.accent : C.card2 }}><Text style={{ textAlign: 'center', fontWeight: '800', color: kinds[i] === k ? '#1a1200' : C.text }}>{k === 'human' ? 'Human' : 'Bot'}</Text></Pressable>)}
          </View>
        </View>
      ))}
      <Text style={{ color: C.dim, marginBottom: 8 }}>Rules</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
        {(['classic', 'quick'] as PlayMode[]).map((m) => <Pressable key={m} onPress={() => setMode(m)} style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: mode === m ? C.accent : C.card }}><Text style={{ textAlign: 'center', fontWeight: '900', color: mode === m ? '#1a1200' : C.text }}>{m === 'classic' ? 'Classic' : 'Quick'}</Text></Pressable>)}
      </View>
      <Text style={{ color: C.dim, marginBottom: 12 }}>{mode === 'quick' ? 'Quick: leave the yard on any roll. First to get 2 tokens home wins.' : 'Classic: need a 6 to leave the yard. Snakes send you back.'}</Text>
      {!!err && <Text style={{ color: '#FF8A8A', marginBottom: 8 }}>{err}</Text>}
      <Pressable disabled={!!err} onPress={() => start(makeSeats(count, kinds, names))} style={{ backgroundColor: C.accent, borderRadius: 16, padding: 16, opacity: err ? 0.5 : 1 }}><Text style={{ textAlign: 'center', fontWeight: '900', color: '#1a1200', fontSize: 18 }}>Start match</Text></Pressable>
      {ANDROID_FREE_WITH_ADS && <View style={{ position: 'absolute', left: 0, right: 0, bottom: 8 }}><BannerSlot /></View>}
    </ScrollView>);
  }

  const winLines = Object.entries(wins).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return (<ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 24, paddingTop: 64, paddingBottom: 110 }}><StatusBar style="light" />
    <Text style={{ fontSize: 42, textAlign: 'center' }}>🎲🐍</Text>
    <Text style={{ color: C.text, fontSize: 32, fontWeight: '900', textAlign: 'center' }}>Ludo Meets Snake</Text>
    <Text style={{ color: C.accent, textAlign: 'center', fontWeight: '700', marginBottom: 18 }}>{profile.name ? `Hi ${profile.name.trim()}` : 'Throw the dice yourself. Beware the snakes.'}</Text>
    <Pressable onPress={() => { setSetupKind('bots'); setKinds(['human', 'bot', 'bot', 'bot']); setScreen('setup'); }} style={btn}><Text style={btnT}>Play vs Bots</Text></Pressable>
    <Pressable onPress={() => { setSetupKind('pass'); setKinds(['human', 'human', 'human', 'human']); setScreen('setup'); }} style={btn}><Text style={btnT}>Pass & Play · 2–4 players</Text></Pressable>
    <Pressable onPress={() => setScreen('levels')} style={btn}><Text style={btnT}>50 Levels · 5 stages</Text></Pressable>
    <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 14, marginTop: 6, marginBottom: 10 }}>
      <Text style={{ color: C.text, fontWeight: '900', marginBottom: 6 }}>Online rooms</Text>
      <Text style={{ color: C.dim, lineHeight: 20 }}>Room-code multiplayer is not available yet. Firestore and Realtime Database are disabled on krosz-apps, and this Android package is not registered in Firebase. Pass & Play and vs Bots work offline.</Text>
    </View>
    <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}><Text style={{ color: C.text, fontWeight: '800' }}>Haptics</Text><Switch value={haptics} onValueChange={setHaptics} /></View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Text style={{ color: C.text, fontWeight: '800' }}>Sound</Text><Switch value={sound} onValueChange={setSound} /></View>
    </View>
    <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 10 }}>
      <Text style={{ color: C.text, fontWeight: '900', marginBottom: 6 }}>Win counter</Text>
      {winLines.length === 0 ? <Text style={{ color: C.dim }}>No finished matches yet.</Text> : winLines.map(([n, c]) => <Text key={n} style={{ color: C.dim }}>{n}: {c} win{c === 1 ? '' : 's'}</Text>)}
      {!!lastWinner && <Text style={{ color: C.accent, marginTop: 6 }}>Last winner: {lastWinner}</Text>}
    </View>
    {!ANDROID_FREE_WITH_ADS && !pro && <Pressable onPress={() => setPaywall(true)} style={{ padding: 14 }}><Text style={{ color: C.dim, textAlign: 'center', fontWeight: '700' }}>Go Pro · 7-day free trial</Text></Pressable>}
    {!ANDROID_FREE_WITH_ADS && <Pressable onPress={() => restore().then(setPro).catch(() => {})} style={{ padding: 6 }}><Text style={{ color: C.dim, textAlign: 'center', fontSize: 12 }}>Restore purchases</Text></Pressable>}
    <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 8 }}>
      <Pressable onPress={() => Linking.openURL(TERMS_URL)} hitSlop={8}><Text style={{ color: C.accent, fontSize: 12, fontWeight: '700' }}>Terms of Use</Text></Pressable>
      <Text style={{ color: C.dim, fontSize: 12 }}>  ·  </Text>
      <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={8}><Text style={{ color: C.accent, fontSize: 12, fontWeight: '700' }}>Privacy Policy</Text></Pressable>
    </View>
    {ANDROID_FREE_WITH_ADS && <View style={{ position: 'absolute', left: 0, right: 0, bottom: 8, alignItems: 'center' }}><BannerSlot /></View>}
  </ScrollView>);
}

const btn = { backgroundColor: C.accent, borderRadius: 18, paddingVertical: 16, marginBottom: 12 } as const;
const btnT = { color: '#1a1200', fontWeight: '900', fontSize: 18, textAlign: 'center' } as const;
