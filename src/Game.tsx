import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions, Animated, Easing } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Game as G, Color, newGame, applyRoll, legalMoves, move, botPick, isOver, SAFE, START, snakesOf, type BotSkill } from './engine';
import { newSeed, commit, rollFor, verify } from './fair';
import { PATH, HOME_CELLS, YARD_ORIGIN, gridPos } from './board';
import { C, NAMES } from './theme';
import { ANDROID_FREE_WITH_ADS, BannerSlot, showRewarded } from './ads';
import { Seat, seatFor, shouldAutoRoll, canHumanThrow, shouldAutoMove, turnCue, PlayMode } from './match';

export type GameSettings = { haptics: boolean; sound: boolean };

export default function GameScreen({
  seats, mode = 'classic', snakes, skill = 'normal', onExit, onRematch, onFinished, showProof = false, tip = false, settings = { haptics: true, sound: true },
}: {
  seats: Seat[]; mode?: PlayMode; snakes?: Record<number, number>; skill?: BotSkill;
  onExit: () => void; onRematch?: () => void; onFinished?: (winner: Color) => void; showProof?: boolean; tip?: boolean; settings?: GameSettings;
}) {
  const players = seats.map((s) => s.color);
  const { width } = useWindowDimensions();
  const size = Math.min(width - 20, 500);
  const cell = size / 15;
  const [seed] = useState(() => newSeed());
  const commitment = useMemo(() => commit(seed), [seed]);
  const [g, setG] = useState<G>(() => newGame(players, snakes, mode === 'quick'));
  const [nonce, setNonce] = useState(0);
  const rolls = useRef<number[]>([]);
  const [rolling, setRolling] = useState(false);
  const [hopping, setHopping] = useState(false);
  const [bonusUsed, setBonusUsed] = useState(false);
  const [bonusBusy, setBonusBusy] = useState(false);
  const [msg, setMsg] = useState(tip ? 'Tip: roll a 6 to bring a token out. Avoid snake heads. Stars are safe.' : '');
  const [banner, setBanner] = useState('');
  const [shown, setShown] = useState(showProof);
  const [face, setFace] = useState(1);
  const diceAnim = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const finishedRef = useRef(false);

  const cur = g.players[g.turn];
  const seat = seatFor(seats, cur);
  const over = isOver(g);
  const busy = rolling || hopping;
  const humanTurn = seat.kind === 'human' && !over;
  const moves = g.roll !== null && humanTurn ? legalMoves(g, g.roll) : [];

  const buzz = (kind: 'tap' | 'hit' | 'win' = 'tap') => {
    if (!settings.haptics) return;
    if (kind === 'win') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    else if (kind === 'hit') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 650, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const spinDice = () => {
    diceAnim.setValue(0);
    Animated.timing(diceAnim, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  };

  const doRoll = () => {
    if (busy || g.roll !== null || over) return;
    const r = rollFor(seed, nonce);
    rolls.current.push(r);
    setNonce((n) => n + 1);
    setRolling(true);
    setFace(r);
    spinDice();
    buzz('tap');
    setTimeout(() => {
      setRolling(false);
      const ng = applyRoll(g, r);
      setG(ng);
      const who = seatFor(seats, ng.players[ng.turn]);
      setMsg(`${who.name} rolled ${r}`);
      if (!legalMoves(ng, r).length) setTimeout(() => setG(move(ng, -1).game), 650);
    }, 430);
  };

  const applyMove = (i: number) => {
    if (g.roll === null || hopping) return;
    const before = g;
    let result;
    try { result = move(before, i); } catch { return; }
    setHopping(true);
    const steps = Math.max(1, before.roll ?? 1);
    const delay = Math.min(900, 90 * steps);
    setTimeout(() => {
      setG(result.game);
      setHopping(false);
      if (result.captured.length) { buzz('hit'); setBanner('Captured! Bonus turn'); setTimeout(() => setBanner(''), 1400); }
      else buzz('tap');
      if (result.slid) setMsg(`Snake! ${seat.name} slid back ${result.slid.from - result.slid.to}`);
      else if (result.captured.length) setMsg(`${seat.name} captured a token`);
      else if (result.extra) setMsg(`${seat.name} gets another throw`);
      if (isOver(result.game) && !finishedRef.current) {
        finishedRef.current = true;
        buzz('win');
        onFinished?.(result.game.winners[0]);
      }
    }, delay);
  };

  // Bots roll and move. Humans never auto-roll.
  useEffect(() => {
    if (over || busy) return;
    if (!shouldAutoRoll(seat, g.roll, busy, over) && !(seat.kind === 'bot' && g.roll !== null)) return;
    const t = setTimeout(() => {
      if (g.roll === null) doRoll();
      else {
        const i = botPick(g, skill);
        if (i < 0) setG(move(g, -1).game);
        else applyMove(i);
      }
    }, g.roll === null ? 700 : 650);
    return () => clearTimeout(t);
  }, [g, busy, over, seat.kind]);

  // Single forced human move plays itself; multiple choices wait for a tap.
  useEffect(() => {
    if (!humanTurn || busy || g.roll === null) return;
    const legal = legalMoves(g, g.roll);
    if (shouldAutoMove(seat, legal)) {
      const t = setTimeout(() => applyMove(legal[0]), 380);
      return () => clearTimeout(t);
    }
  }, [g, humanTurn, busy]);

  const tokens: { c: Color; i: number; p: number }[] = [];
  g.players.forEach((c) => g.tokens[c].forEach((p, i) => tokens.push({ c, i, p })));
  const D = cell * 0.72;
  const sn = snakesOf(g);
  const throwEnabled = canHumanThrow(seat, g.roll, busy, over);
  const rotate = diceAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const scale = diceAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.18, 1] });
  const ring = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.28] });
  const cue = over ? 'Match over' : turnCue(seat, g.roll);

  return (
    <View style={{ flex: 1, backgroundColor: '#10182B', alignItems: 'center', paddingTop: 46, paddingBottom: ANDROID_FREE_WITH_ADS ? 68 : 8 }}>
      <View style={{ width: size, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <Pressable onPress={onExit}><Text style={{ color: C.dim, fontWeight: '800' }}>‹ Quit</Text></Pressable>
        <Text style={{ color: C.text, fontWeight: '900' }}>{mode === 'quick' ? 'Quick Mode' : 'Classic Mode'}</Text>
        <View style={{ width: 44 }} />
      </View>
      <View style={[s.cue, { borderColor: C.players[cur] }]}>
        <Text style={s.cueT}>{cue}</Text>
      </View>
      {!!banner && <Text style={s.banner}>{banner}</Text>}
      <Text style={s.fair}>Fair-dice commitment: {commitment.slice(0, 16)}…</Text>
      <View style={{ width: size, height: size, backgroundColor: '#FFF8EC', borderRadius: 18, overflow: 'hidden', borderWidth: 3, borderColor: '#E7C98A' }}>
        {[0, 1, 2, 3].map((c) => (
          <View key={c} style={{ position: 'absolute', left: YARD_ORIGIN[c][1] * cell - cell, top: YARD_ORIGIN[c][0] * cell - cell, width: cell * 6, height: cell * 6, backgroundColor: C.players[c] }}>
            <View style={{ margin: cell * 0.55, flex: 1, backgroundColor: '#fff', borderRadius: cell, borderWidth: 2, borderColor: '#ffffffaa' }} />
          </View>
        ))}
        {PATH.map(([r, c], idx) => {
          const own = START.indexOf(idx);
          const snake = sn[idx];
          const safe = SAFE.has(idx) && own < 0;
          return (
            <View key={idx} style={{ position: 'absolute', left: c * cell, top: r * cell, width: cell, height: cell, borderWidth: 0.6, borderColor: '#d7cbb6', backgroundColor: own >= 0 ? C.players[own] : safe ? '#FFF3C4' : '#fff', alignItems: 'center', justifyContent: 'center' }}>
              {snake ? <Text style={{ fontSize: cell * 0.58 }}>🐍</Text> : safe ? <Text style={{ fontSize: cell * 0.62, color: '#C48A00' }}>★</Text> : null}
            </View>
          );
        })}
        {HOME_CELLS.map((col, c) => col.map(([r, cc], k) => (
          <View key={`${c}${k}`} style={{ position: 'absolute', left: cc * cell, top: r * cell, width: cell, height: cell, borderWidth: 0.5, borderColor: '#d7cbb6', backgroundColor: C.light[c] }} />
        )))}
        <View style={{ position: 'absolute', left: 6 * cell, top: 6 * cell, width: cell * 3, height: cell * 3, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: cell }}>🏁</Text>
        </View>
        {tokens.map(({ c, i, p }) => {
          const [r, cc] = gridPos(c, i, p);
          const can = c === cur && humanTurn && moves.includes(i) && !hopping;
          return (
            <Pressable key={`${c}-${i}`} disabled={!can} onPress={() => applyMove(i)} style={{ position: 'absolute', left: cc * cell + (cell - D) / 2, top: r * cell + (cell - D) / 2, width: D, height: D, alignItems: 'center', justifyContent: 'center' }}>
              {can && <Animated.View style={{ position: 'absolute', width: D, height: D, borderRadius: D / 2, borderWidth: 3, borderColor: '#111', transform: [{ scale: ring }], opacity: 0.85 }} />}
              <View style={{ width: D * 0.86, height: D * 0.86, borderRadius: D, backgroundColor: C.players[c], borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#fff', fontWeight: '900', fontSize: D * 0.38 }}>{i + 1}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      <Text style={{ color: '#D5DDF5', marginTop: 8, minHeight: 20, textAlign: 'center', paddingHorizontal: 16 }}>{msg}</Text>
      {!over ? (
        <Pressable disabled={!throwEnabled} onPress={doRoll} style={[s.dice, { borderColor: C.players[cur], opacity: throwEnabled || rolling ? 1 : 0.55 }]}>
          <Animated.Text style={{ fontSize: 42, color: '#1a1200', fontWeight: '900', transform: [{ rotate }, { scale }] }}>
            {rolling ? '🎲' : g.roll ?? (humanTurn ? 'Throw' : '…')}
          </Animated.Text>
          <Text style={{ color: '#1a1200', fontWeight: '800', fontSize: 12 }}>{throwEnabled ? 'Tap to throw' : rolling ? 'Rolling' : seat.kind === 'bot' ? 'Bot turn' : g.roll ? `Rolled ${g.roll}` : ''}</Text>
        </Pressable>
      ) : (
        <View style={{ alignItems: 'center', paddingHorizontal: 16, width: '100%' }}>
          <Text style={{ color: C.text, fontWeight: '900', fontSize: 22 }}>🏆 {seatFor(seats, g.winners[0]).name} wins</Text>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 8 }}>
            {g.winners.slice(0, 3).map((w, idx) => (
              <View key={w} style={{ alignItems: 'center' }}>
                <Text style={{ fontSize: 22 }}>{['🥇', '🥈', '🥉'][idx]}</Text>
                <View style={{ width: 64, height: 28 + (3 - idx) * 12, backgroundColor: C.players[w], borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: '#fff', fontWeight: '900', fontSize: 11 }}>{seatFor(seats, w).name}</Text>
                </View>
              </View>
            ))}
          </View>
          <Pressable onPress={() => setShown((v) => !v)} style={s.btn}><Text style={s.bt}>{shown ? 'Hide proof' : 'Verify every roll'}</Text></Pressable>
          {shown && <Text style={s.proof}>{verify(seed, commitment, rolls.current) ? '✅ All ' + rolls.current.length + ' rolls match the commitment.' : '❌ Mismatch'}{'\n'}Seed: {seed}</Text>}
          <Pressable onPress={onRematch ?? onExit} style={s.btn}><Text style={s.bt}>Rematch</Text></Pressable>
          <Pressable onPress={onExit} style={[s.btn, { backgroundColor: C.card2 }]}><Text style={[s.bt, { color: C.text }]}>Back to menu</Text></Pressable>
        </View>
      )}
      {ANDROID_FREE_WITH_ADS && !over && humanTurn && g.roll !== null && !busy && !bonusUsed && moves.length > 0 && (
        <Pressable disabled={bonusBusy} onPress={async () => {
          setBonusBusy(true);
          try {
            const ok = await showRewarded();
            if (ok) {
              const r = rollFor(seed, nonce);
              rolls.current.push(r);
              setNonce((n) => n + 1);
              setFace(r);
              setG(applyRoll(g, r));
              setBonusUsed(true);
              setMsg(`Bonus reroll: ${r}`);
            }
          } catch { /* ad unavailable */ } finally { setBonusBusy(false); }
        }} style={[s.btn, { backgroundColor: '#223055' }]}>
          <Text style={[s.bt, { color: C.text }]}>{bonusBusy ? 'Loading ad…' : 'Watch ad · bonus reroll'}</Text>
        </Pressable>
      )}
      {ANDROID_FREE_WITH_ADS && <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' }}><BannerSlot /></View>}
    </View>
  );
}

const s = StyleSheet.create({
  fair: { color: '#8FA0C8', fontSize: 11, marginBottom: 6 },
  cue: { backgroundColor: '#18223A', borderWidth: 2, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 14, marginBottom: 6, minWidth: '86%' },
  cueT: { color: '#FFF6D8', fontWeight: '900', textAlign: 'center', fontSize: 16 },
  banner: { color: '#1a1200', backgroundColor: '#FFC933', fontWeight: '900', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10, overflow: 'hidden', marginBottom: 4 },
  dice: { marginTop: 6, width: 132, height: 86, borderRadius: 22, backgroundColor: '#FFC933', alignItems: 'center', justifyContent: 'center', borderWidth: 3 },
  btn: { backgroundColor: '#FFC933', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 18, marginTop: 8 },
  bt: { color: '#1a1200', fontWeight: '900' },
  proof: { color: '#8FA0C8', fontSize: 11, marginTop: 8, textAlign: 'center' },
});
