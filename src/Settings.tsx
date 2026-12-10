import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Linking, Alert, ScrollView, StyleSheet } from 'react-native';
import { C } from './theme';
import { hasLifetime, restore, showPaywall } from './purchases';
import { PRIVACY_URL, TERMS_URL } from './Paywall';

const SUPPORT = 'mailto:samayhuf@gmail.com?subject=Ludo%20Meets%20Snake%20support';

export default function Settings({ pro, onPro, onBack }: { pro: boolean; onPro: (pro: boolean) => void; onBack: () => void }) {
  const [lifetime, setLifetime] = useState(false);
  useEffect(() => { if (pro) hasLifetime().then(setLifetime); }, [pro]);
  const rows: [string, string | undefined, () => void][] = [
    ...(pro
      ? lifetime
        ? []
        : ([
            ['Change plan or get Lifetime', 'Switch plans or pay once for life', async () => onPro(await showPaywall(true))],
            ['Manage subscription', undefined, () => Linking.openURL('https://apps.apple.com/account/subscriptions')],
          ] as [string, string | undefined, () => void][])
      : ([['Go Pro', '7-day free trial, then weekly, monthly or yearly', async () => onPro(await showPaywall())]] as [string, string | undefined, () => void][])),
    ['Restore purchases', undefined, async () => { try { const ok = await restore(); onPro(ok); Alert.alert('Restore', ok ? 'Pro restored.' : 'No previous purchase found.'); } catch { Alert.alert('Restore', 'Could not restore right now.'); } }],
    ['Terms of Use', undefined, () => Linking.openURL(TERMS_URL)],
    ['Privacy Policy', undefined, () => Linking.openURL(PRIVACY_URL)],
    ['Contact support', undefined, () => Linking.openURL(SUPPORT)],
  ];
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 24, paddingTop: 64 }}>
      <Pressable onPress={onBack} hitSlop={12} testID="settings-back"><Text style={{ color: C.accent, fontWeight: '800', fontSize: 16 }}>‹ Back</Text></Pressable>
      <Text style={s.h}>Settings</Text>
      <View style={s.card}>
        <Text style={{ color: C.accent, fontWeight: '900' }}>{pro ? (lifetime ? 'Pro · Lifetime' : 'Pro') : 'Free'}</Text>
        <Text style={{ color: C.dim, marginTop: 4 }}>{pro ? 'Every mode is unlocked.' : 'Play against 1 bot and levels 1 to 20 for free. 3-bot games and levels 21 to 50 need Pro.'}</Text>
      </View>
      <View style={[s.card, { padding: 0 }]}>
        {rows.map(([label, sub, fn], i) => (
          <Pressable key={label} onPress={fn} style={[s.row, i > 0 && { borderTopWidth: 1, borderTopColor: C.line }]} testID={`settings-${i}`}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowT}>{label}</Text>
              {sub ? <Text style={{ color: C.dim, fontSize: 13, marginTop: 2 }}>{sub}</Text> : null}
            </View>
            <Text style={{ color: C.dim, fontSize: 18 }}>›</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}
const s = StyleSheet.create({
  h: { color: C.text, fontSize: 30, fontWeight: '900', marginTop: 12, marginBottom: 16 },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: C.line },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  rowT: { color: C.text, fontSize: 16, fontWeight: '700' },
});
