import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, Alert, Linking, ScrollView, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C } from './theme';
import { Plan, FALLBACK, loadPlans, buy, restore } from './purchases';
export const PRIVACY_URL = 'https://samayhuf-star.github.io/app-legal/ludo-game/privacy.html';
export const TERMS_URL = 'https://samayhuf-star.github.io/app-legal/ludo-game/terms.html';
const GET = [['🗺️', 'All 50 levels: Jungle, Temple and Volcano stages'], ['🤖', 'Full 4-player board vs 3 bots'], ['🎲', 'Unlimited games, every mode'], ['🔒', 'Dice proof on every game'], ['🚫', 'No ads, ever']];
export default function Paywall({ name, onClose }: { name?: string; onClose: (pro: boolean) => void }) {
  const [plans, setPlans] = useState<Plan[]>(FALLBACK); const [sel, setSel] = useState<Plan['id']>('annual'); const [busy, setBusy] = useState(false);
  useEffect(() => { loadPlans().then((r) => setPlans(r.plans)); }, []);
  const plan = plans.find((p) => p.id === sel) ?? plans[0];
  const go = async () => { setBusy(true); try { if (await buy(plan)) onClose(true); } catch (e: any) { Alert.alert('Purchase', e?.message ?? 'Something went wrong.'); } finally { setBusy(false); } };
  const rest = async () => { setBusy(true); try { const ok = await restore(); Alert.alert('Restore', ok ? 'Pro restored.' : 'No previous purchase found.'); if (ok) onClose(true); } catch { Alert.alert('Restore', 'Could not restore right now.'); } finally { setBusy(false); } };
  return (<LinearGradient colors={['#33280A', C.bg]} style={{ flex: 1 }}>
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 64, paddingBottom: 40 }}>
      <Pressable testID="paywall-close" onPress={() => onClose(false)} hitSlop={12} style={s.x}><Text style={{ color: C.dim, fontSize: 22, fontWeight: '900' }}>✕</Text></Pressable>
      <Text style={{ fontSize: 56, textAlign: 'center' }}>🏆</Text>
      <Text style={s.h}>{name ? `${name}, go Pro` : 'Go Pro'}</Text>
      <Text style={s.sub}>Start with a 7-day free trial. Cancel any time.</Text>
      {GET.map(([e, t]) => <View key={t} style={s.feat}><Text style={{ fontSize: 20, marginRight: 12 }}>{e}</Text><Text style={s.featT}>{t}</Text></View>)}
      <View style={{ marginTop: 14 }}>{plans.map((p) => <Pressable key={p.id} testID={`plan-${p.id}`} onPress={() => setSel(p.id)} style={[s.plan, sel === p.id && s.planOn]}>
        <View style={{ flex: 1 }}><Text style={s.pt}>{p.title}{p.id === 'annual' ? '  · best value' : ''}</Text>
          <Text style={s.pd}>{p.trial ? '7-day free trial, then ' : ''}{p.price} {p.per}</Text></View>
        <View style={[s.radio, sel === p.id && { backgroundColor: C.accent, borderColor: C.accent }]} /></Pressable>)}</View>
      <Pressable testID="paywall-buy" disabled={busy} onPress={go} style={s.btn}>{busy ? <ActivityIndicator color="#1a1200" /> : <Text style={s.bt}>{plan.trial ? 'Start 7-day free trial' : `Buy lifetime · ${plan.price}`}</Text>}</Pressable>
      <Text style={s.fine}>{plan.trial ? `Free for 7 days, then ${plan.price} ${plan.per}, renewing automatically until you cancel. Payment is charged to your Apple ID when the trial ends. Cancel at least 24 hours before the period ends in your Apple ID subscription settings.` : `One-time payment of ${plan.price}. No subscription.`}</Text>
      <View style={s.links}>
        <Pressable onPress={rest} hitSlop={8}><Text style={s.link}>Restore purchases</Text></Pressable><Text style={s.dot}>·</Text>
        <Pressable onPress={() => Linking.openURL(TERMS_URL)} hitSlop={8}><Text style={s.link}>Terms of Use</Text></Pressable><Text style={s.dot}>·</Text>
        <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={8}><Text style={s.link}>Privacy Policy</Text></Pressable></View>
    </ScrollView></LinearGradient>);
}
const s = StyleSheet.create({ x: { position: 'absolute', right: 20, top: 20, zIndex: 2 }, h: { color: C.text, fontSize: 32, fontWeight: '900', textAlign: 'center', marginTop: 6 },
  sub: { color: C.dim, fontSize: 16, textAlign: 'center', marginBottom: 18, marginTop: 6 }, feat: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 }, featT: { color: C.text, fontSize: 16, fontWeight: '700' },
  plan: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, padding: 16, marginBottom: 10, borderWidth: 2, borderColor: C.line }, planOn: { borderColor: C.accent },
  pt: { color: C.text, fontSize: 17, fontWeight: '900' }, pd: { color: C.dim, fontSize: 14, marginTop: 3 }, radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.dim },
  btn: { backgroundColor: C.accent, borderRadius: 18, paddingVertical: 18, alignItems: 'center', marginTop: 8 }, bt: { color: '#1a1200', fontSize: 18, fontWeight: '900' },
  fine: { color: C.dim, fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 12 }, links: { flexDirection: 'row', justifyContent: 'center', marginTop: 12 }, link: { color: C.accent, fontSize: 12, fontWeight: '700' }, dot: { color: C.dim, marginHorizontal: 8 } });
