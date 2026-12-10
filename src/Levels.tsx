import React from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { C } from './theme';
import { LEVELS, STAGES, LEVELS_PER_STAGE, goalText, type Level, type Progress } from './levels';

/** Stage map: 5 stages of 10 levels. Locked levels show a lock; 3-bot stages need Pro. */
export default function Levels({ progress, pro, onPick, onPro, onBack }: {
  progress: Progress; pro: boolean; onPick: (l: Level) => void; onPro: () => void; onBack: () => void;
}) {
  const stars = Object.values(progress.stars).reduce((a, b) => a + b, 0);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 20, paddingTop: 60, paddingBottom: 40 }}>
      <Pressable onPress={onBack} hitSlop={12} testID="levels-back"><Text style={{ color: C.accent, fontWeight: '800', fontSize: 16 }}>‹ Back</Text></Pressable>
      <Text style={s.h}>Levels</Text>
      <Text style={{ color: C.dim, marginBottom: 12 }}>⭐ {stars} of {LEVELS.length * 3} stars · Level {Math.min(progress.unlocked, LEVELS.length)} of {LEVELS.length}</Text>
      {STAGES.map((st, si) => {
        const levels = LEVELS.slice(si * LEVELS_PER_STAGE, (si + 1) * LEVELS_PER_STAGE);
        const needsPro = levels[0].pro && !pro;
        return (
          <View key={st.name} style={s.stage}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={s.stageT}>{st.emoji} Stage {si + 1}: {st.name}</Text>
              <Text style={{ color: C.dim, fontSize: 12 }}>{st.bots === 1 ? '1 bot' : '3 bots'}{levels[0].pro ? ' · Pro' : ''}</Text>
            </View>
            <View style={s.grid}>
              {levels.map((l) => {
                const open = l.id <= progress.unlocked;
                const got = progress.stars[l.id] ?? 0;
                return (
                  <Pressable
                    key={l.id}
                    testID={`level-${l.id}`}
                    accessibilityLabel={`Level ${l.id}${open ? '' : ', locked'}. ${goalText(l.goal)}`}
                    onPress={() => (!open ? undefined : needsPro ? onPro() : onPick(l))}
                    style={[s.cell, !open && { opacity: 0.35 }, l.goal.kind === 'winTurns' && { borderColor: C.accent }]}
                  >
                    <Text style={s.num}>{open ? (needsPro ? '🔒' : l.id) : '🔒'}</Text>
                    <Text style={s.stars}>{'★'.repeat(got)}{'☆'.repeat(3 - got)}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}
const s = StyleSheet.create({
  h: { color: C.text, fontSize: 30, fontWeight: '900', marginTop: 12, marginBottom: 4 },
  stage: { backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: C.line },
  stageT: { color: C.text, fontSize: 17, fontWeight: '900' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  cell: { width: '18%', aspectRatio: 1, borderRadius: 12, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  num: { color: C.text, fontSize: 18, fontWeight: '900' },
  stars: { color: C.accent, fontSize: 9, marginTop: 2 },
});
