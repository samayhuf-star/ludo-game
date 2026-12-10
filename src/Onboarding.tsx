import React, { useState } from 'react';
import { View, Text, Pressable, TextInput, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, NAMES } from './theme';
import { Profile, DEFAULT_PROFILE } from './profile';
import { askPushPermission } from './push';

type Step = { key: string; e: string; t: string; b: string };
const STEPS: Step[] = [
  { key: 'welcome', e: '🎲', t: 'Ludo, with snakes', b: 'Classic Ludo on a track with six snakes, and dice you can check yourself after every game. A few quick questions to set things up.' },
  { key: 'name', e: '👋', t: 'What should we call you?', b: 'Your name shows on the board and on your wins.' },
  { key: 'played', e: '🧩', t: 'Have you played Ludo before?', b: 'If not, we will show a short tip at the start of your games.' },
  { key: 'color', e: '🎨', t: 'Pick your token colour', b: 'You will always play this colour. You can change it later.' },
  { key: 'opponents', e: '🤖', t: 'How many opponents?', b: 'Choose your usual game. Quick Play starts this one.' },
  { key: 'snakes', e: '🐍', t: 'Watch out for snakes', b: 'Land on a snake head and you slide back 7 or 8 steps. Stars are safe squares where nobody can capture you.' },
  { key: 'proof', e: '🔒', t: 'Show the dice proof after each game?', b: 'Every game locks a secret seed before the first roll. At the end you can confirm that every roll matched it.' },
  { key: 'minutes', e: '⏱️', t: 'How long do you usually play?', b: 'We use this to suggest the right game size.' },
  { key: 'reminders', e: '🔔', t: 'Want a daily game reminder?', b: 'One friendly nudge a day. You can turn it off any time in Settings.' },
  { key: 'done', e: '🏆', t: 'You are all set', b: '' },
];

export default function Onboarding({ onDone }: { onDone: (p: Profile) => void }) {
  const [i, setI] = useState(0); const [p, setP] = useState<Profile>(DEFAULT_PROFILE);
  const [nameErr, setNameErr] = useState<string | null>(null);
  const st = STEPS[i]; const set = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));
  const next = (patch: Partial<Profile> = {}) => { const np = { ...p, ...patch }; setP(np); if (i < STEPS.length - 1) setI(i + 1); else onDone({ ...np, createdAt: new Date().toISOString() }); };
  const yesNo = (field: 'playedBefore' | 'showProof') => (<View style={s.row2}>
    <Opt label="Yes" on={p[field] === true} onPress={() => next({ [field]: true } as Partial<Profile>)} />
    <Opt label="No" on={p[field] === false} onPress={() => next({ [field]: false } as Partial<Profile>)} /></View>);
  let body: React.ReactNode = null; let canContinue = true;
  const nameProblem = (n: string) => (!n.trim() ? 'Please enter your name.' : !/^[\p{L}][\p{L} '\-]{1,}$/u.test(n.trim()) ? 'Use at least 2 letters, no numbers or symbols.' : null);
  const nextFromName = () => { const e = nameProblem(p.name); setNameErr(e); if (!e) next(); };
  if (st.key === 'name') {
    body = <View><TextInput testID="name-input" value={p.name} onChangeText={(name) => { set({ name: name.slice(0, 20) }); setNameErr(null); }} placeholder="Your name" placeholderTextColor={C.dim} style={[s.input, nameErr ? { borderColor: '#FF5A5F', borderWidth: 2 } : null]} autoFocus returnKeyType="next" onSubmitEditing={nextFromName} />
      {nameErr ? <Text testID="name-error" accessibilityRole="alert" style={{ color: '#FF5A5F', fontSize: 15, fontWeight: '700', marginTop: 10 }}>{nameErr}</Text> : null}</View>; }
  if (st.key === 'played') { canContinue = false; body = yesNo('playedBefore'); }
  if (st.key === 'proof') { canContinue = false; body = yesNo('showProof'); }
  if (st.key === 'color') body = <View style={s.row2}>{[0, 1, 2, 3].map((c) => <Pressable key={c} onPress={() => set({ color: c as Profile['color'] })} style={[s.swatch, { backgroundColor: C.players[c] }, p.color === c && s.swOn]}><Text style={s.swT}>{NAMES[c]}</Text></Pressable>)}</View>;
  if (st.key === 'opponents') body = <View>{([[1, '1 bot · quick 2-player game'], [3, '3 bots · full 4-player board (Pro)']] as [1 | 3, string][]).map(([n, t]) => <Opt key={n} label={t} on={p.opponents === n} onPress={() => set({ opponents: n })} />)}</View>;
  if (st.key === 'minutes') body = <View>{(['5', '15', '30+'] as Profile['minutes'][]).map((m) => <Opt key={m} label={`${m} minutes`} on={p.minutes === m} onPress={() => set({ minutes: m, opponents: m === '5' ? 1 : p.opponents })} />)}</View>;
  if (st.key === 'reminders') { canContinue = false; body = <View style={s.row2}>
    <Opt label="Yes, remind me" on={p.reminders} onPress={async () => { await askPushPermission(); next({ reminders: true }); }} />
    <Opt label="No thanks" on={false} onPress={() => next({ reminders: false })} /></View>; }
  if (st.key === 'done') body = <View>{[['Name', p.name || '—'], ['Colour', NAMES[p.color]], ['Usual game', `${p.opponents} bot${p.opponents > 1 ? 's' : ''}`], ['Dice proof', p.showProof ? 'Shown after each game' : 'On request'], ['Reminders', p.reminders ? 'On' : 'Off']].map(([k, v]) => <View key={k} style={s.sum}><Text style={s.sumK}>{k}</Text><Text style={s.sumV}>{v}</Text></View>)}</View>;
  return (<KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <LinearGradient colors={['#2A1F0A', C.bg]} style={{ flex: 1, paddingHorizontal: 28, paddingTop: 90 }}>
      <View style={s.bar}><View style={[s.fill, { width: `${((i + 1) / STEPS.length) * 100}%` }]} /></View>
      <Text style={s.step}>{i + 1} of {STEPS.length}</Text>
      <Text style={{ fontSize: 72, marginBottom: 18 }}>{st.e}</Text>
      <Text style={s.h}>{st.key === 'done' ? `You are all set${p.name ? ', ' + p.name.trim() : ''}` : st.t}</Text>
      {!!st.b && <Text style={s.b}>{st.b}</Text>}
      <View style={{ marginTop: 22 }}>{body}</View>
    </LinearGradient>
    <View style={s.foot}>
      {canContinue && <Pressable testID="continue" onPress={() => (st.key === 'name' ? nextFromName() : next())} style={s.btn}><Text style={s.bt}>{i === STEPS.length - 1 ? 'Continue' : i === 0 ? 'Get started' : 'Continue'}</Text></Pressable>}
      {i > 0 && <Pressable onPress={() => setI(i - 1)} style={{ padding: 14 }}><Text style={{ color: C.dim, textAlign: 'center', fontWeight: '700' }}>Back</Text></Pressable>}
    </View></KeyboardAvoidingView>);
}
function Opt({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[s.opt, on && s.optOn]}><Text style={[s.optT, on && { color: '#1a1200' }]}>{label}</Text></Pressable>;
}
const s = StyleSheet.create({ h: { color: C.text, fontSize: 30, fontWeight: '900', marginBottom: 12 }, b: { color: C.dim, fontSize: 17, lineHeight: 25 },
  bar: { height: 6, borderRadius: 3, backgroundColor: C.line, overflow: 'hidden' }, fill: { height: 6, backgroundColor: C.accent }, step: { color: C.dim, fontSize: 12, marginTop: 8, marginBottom: 18, fontWeight: '700' },
  input: { backgroundColor: C.card, color: C.text, fontSize: 20, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 16, borderWidth: 1, borderColor: C.line },
  row2: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, opt: { backgroundColor: C.card, borderRadius: 16, paddingVertical: 16, paddingHorizontal: 18, marginBottom: 10, borderWidth: 1, borderColor: C.line, flexGrow: 1 },
  optOn: { backgroundColor: C.accent, borderColor: C.accent }, optT: { color: C.text, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  swatch: { width: '47%', height: 74, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'transparent' }, swOn: { borderColor: '#fff' }, swT: { color: '#fff', fontWeight: '900', fontSize: 17 },
  sum: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: C.card, borderRadius: 14, padding: 14, marginBottom: 8 }, sumK: { color: C.dim, fontWeight: '700' }, sumV: { color: C.text, fontWeight: '800' },
  foot: { position: 'absolute', bottom: 34, left: 24, right: 24 }, btn: { backgroundColor: C.accent, borderRadius: 18, paddingVertical: 18, alignItems: 'center' }, bt: { color: '#1a1200', fontSize: 18, fontWeight: '900' } });
