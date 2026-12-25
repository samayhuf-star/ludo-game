// 50 levels in 5 stages. Each stage adds bots, snakes and smarter play.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SAFE, TRACK, type BotSkill } from './engine';

export type Goal = { kind: 'win' } | { kind: 'winCapture'; captures: number } | { kind: 'winTurns'; turns: number };
export type Level = {
  id: number; // 1..50
  stage: number; // 1..5
  stageName: string;
  bots: 1 | 3;
  skill: BotSkill;
  snakes: Record<number, number>; // head cell -> steps back
  goal: Goal;
  par: number; // your turns for 3 stars
  pro: boolean; // 3-bot stages need Pro
};

export const STAGES = [
  { name: 'Garden', emoji: '🌱', bots: 1 as const, skills: ['easy', 'easy', 'normal'] as BotSkill[], snakes: [2, 4], len: [4, 6] },
  { name: 'River', emoji: '🌊', bots: 1 as const, skills: ['normal', 'normal', 'smart'] as BotSkill[], snakes: [4, 6], len: [5, 8] },
  { name: 'Jungle', emoji: '🌴', bots: 3 as const, skills: ['easy', 'normal', 'normal'] as BotSkill[], snakes: [5, 7], len: [6, 9] },
  { name: 'Temple', emoji: '🛕', bots: 3 as const, skills: ['normal', 'smart', 'smart'] as BotSkill[], snakes: [6, 8], len: [7, 10] },
  { name: 'Volcano', emoji: '🌋', bots: 3 as const, skills: ['smart', 'expert', 'expert'] as BotSkill[], snakes: [8, 10], len: [9, 12] },
];
export const LEVELS_PER_STAGE = 10;
export const TOTAL_LEVELS = STAGES.length * LEVELS_PER_STAGE;

// Small deterministic generator so every player gets the same boards.
function rng(seed: number) {
  let x = seed * 2654435761 >>> 0 || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}
// Start squares and the cell just after each are kept clear so tokens can always leave the yard.
const BLOCKED = new Set<number>([...SAFE, 1, 14, 27, 40]);

function snakesFor(id: number, count: number, len: [number, number]): Record<number, number> {
  const r = rng(id * 97 + 13); const out: Record<number, number> = {}; let guard = 0;
  while (Object.keys(out).length < count && guard++ < 500) {
    const head = Math.floor(r() * TRACK);
    if (BLOCKED.has(head) || out[head] !== undefined || out[head - 1] !== undefined || out[head + 1] !== undefined) continue;
    out[head] = len[0] + Math.floor(r() * (len[1] - len[0] + 1));
  }
  return out;
}

function goalFor(stageIdx: number, k: number, bots: 1 | 3): Goal {
  if (k === 9) return { kind: 'winTurns', turns: (bots === 1 ? 34 : 44) - stageIdx * 2 }; // boss level
  if (k % 4 === 3) return { kind: 'winCapture', captures: 1 + Math.floor(stageIdx / 2) };
  return { kind: 'win' };
}

export const LEVELS: Level[] = STAGES.flatMap((st, si) =>
  Array.from({ length: LEVELS_PER_STAGE }, (_, k) => {
    const id = si * LEVELS_PER_STAGE + k + 1;
    const count = st.snakes[0] + Math.round(((st.snakes[1] - st.snakes[0]) * k) / (LEVELS_PER_STAGE - 1));
    return {
      id, stage: si + 1, stageName: st.name, bots: st.bots,
      skill: st.skills[Math.min(2, Math.floor(k / 4))],
      snakes: snakesFor(id, count, st.len as [number, number]),
      goal: goalFor(si, k, st.bots),
      par: (st.bots === 1 ? 30 : 40) - si,
      pro: st.bots === 3,
    };
  }),
);

export function goalText(g: Goal): string {
  if (g.kind === 'winCapture') return `Win and capture ${g.captures} token${g.captures > 1 ? 's' : ''}`;
  if (g.kind === 'winTurns') return `Boss: win within ${g.turns} of your turns`;
  return 'Get all 4 tokens home first';
}

export type RunStats = { won: boolean; turns: number; captures: number };
/** Did the run clear the level, and how many stars (0 = not cleared). */
export function scoreRun(l: Level, s: RunStats): number {
  if (!s.won) return 0;
  if (l.goal.kind === 'winCapture' && s.captures < l.goal.captures) return 0;
  if (l.goal.kind === 'winTurns' && s.turns > l.goal.turns) return 0;
  if (s.turns <= l.par) return 3;
  if (s.turns <= Math.round(l.par * 1.3)) return 2;
  return 1;
}

export type Progress = { unlocked: number; stars: Record<number, number> };
const KEY = 'levels.v1';
export async function loadProgress(): Promise<Progress> {
  try { const v = await AsyncStorage.getItem(KEY); if (v) return { unlocked: 1, stars: {}, ...JSON.parse(v) }; } catch { /* first run */ }
  return { unlocked: 1, stars: {} };
}
export function recordRun(p: Progress, l: Level, stars: number): Progress {
  if (!stars) return p;
  return { unlocked: Math.max(p.unlocked, Math.min(TOTAL_LEVELS, l.id + 1)), stars: { ...p.stars, [l.id]: Math.max(p.stars[l.id] ?? 0, stars) } };
}
export async function saveProgress(p: Progress) { try { await AsyncStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ } }
