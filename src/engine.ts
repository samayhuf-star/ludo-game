// Pure Ludo rules. Progress p per token: -1 yard, 0..50 shared track, 51..55 home column, 56 finished.
export type Color = 0 | 1 | 2 | 3;
export const TRACK = 52, START = [0, 13, 26, 39], FINISH = 56;
export const SAFE = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]); // starts + stars
/** Snakes: landing on a head cell (absolute track cell) slides the token back this many steps (never below its start square). Heads are never on safe cells. */
export const SNAKES: Record<number, number> = { 11: 7, 18: 8, 30: 7, 37: 8, 44: 7, 50: 8 };
export type Game = { players: Color[]; tokens: Record<number, number[]>; turn: number; sixes: number; roll: number | null; winners: Color[]; snakes?: Record<number, number> };
export const newGame = (players: Color[] = [0, 1, 2, 3], snakes?: Record<number, number>): Game => ({ players, tokens: Object.fromEntries(players.map((c) => [c, [-1, -1, -1, -1]])), turn: 0, sixes: 0, roll: null, winners: [], ...(snakes ? { snakes } : {}) });
/** Snakes in play for this game (a level can set its own). */
export const snakesOf = (g: Game): Record<number, number> => g.snakes ?? SNAKES;
export const cellOf = (c: Color, p: number): number | null => (p >= 0 && p <= 50 ? (START[c] + p) % TRACK : null);
export function legalMoves(g: Game, roll: number): number[] {
  const c = g.players[g.turn], t = g.tokens[c]; const out: number[] = [];
  t.forEach((p, i) => { if (p === FINISH) return; if (p === -1) { if (roll === 6) out.push(i); } else if (p + roll <= FINISH) out.push(i); });
  return out;
}
const nextTurn = (g: Game): Game => { let turn = g.turn; for (let i = 0; i < g.players.length; i++) { turn = (turn + 1) % g.players.length; if (!g.winners.includes(g.players[turn])) break; } return { ...g, turn, sixes: 0, roll: null }; };
export type Result = { game: Game; captured: { color: Color; token: number }[]; extra: boolean; slid: { token: number; from: number; to: number } | null };
export function applyRoll(g: Game, roll: number): Game { return { ...g, roll }; }
/** Move token `i` using g.roll. If no legal move exists pass `i = -1` to end the turn. */
export function move(g: Game, i: number): Result {
  const roll = g.roll!; const c = g.players[g.turn];
  if (i < 0) return { game: roll === 6 && g.sixes < 2 ? { ...g, sixes: g.sixes + 1, roll: null } : nextTurn(g), captured: [], extra: false, slid: null };
  if (!legalMoves(g, roll).includes(i)) throw new Error('illegal move');
  const tokens: Record<number, number[]> = Object.fromEntries(Object.entries(g.tokens).map(([k, v]) => [k, [...v]]));
  const from = tokens[c][i]; let to = from === -1 ? 0 : from + roll; let slid: Result['slid'] = null;
  const sn = snakesOf(g); const landed = cellOf(c, to); if (landed !== null && sn[landed]) { const back = Math.min(sn[landed], to); slid = { token: i, from: to, to: to - back }; to -= back; }
  tokens[c][i] = to;
  const captured: Result['captured'] = []; const cell = cellOf(c, to);
  if (cell !== null && !SAFE.has(cell)) for (const o of g.players) if (o !== c) tokens[o].forEach((p, j) => { if (cellOf(o as Color, p) === cell) { tokens[o][j] = -1; captured.push({ color: o as Color, token: j }); } });
  const winners = tokens[c].every((p) => p === FINISH) && !g.winners.includes(c) ? [...g.winners, c] : g.winners;
  const extra = roll === 6 || captured.length > 0 || to === FINISH;
  let ng: Game = { ...g, tokens, winners, roll: null };
  if (roll === 6 && g.sixes + 1 >= 3) return { game: nextTurn({ ...ng }), captured, extra: false, slid }; // third six: still keep this move, then pass
  if (extra && !winners.includes(c)) ng = { ...ng, sixes: roll === 6 ? g.sixes + 1 : 0 }; else ng = nextTurn(ng);
  return { game: ng, captured, extra, slid };
}
export const isOver = (g: Game) => g.winners.length >= g.players.length - 1;
export type BotSkill = 'easy' | 'normal' | 'smart' | 'expert';
/** Cells an opponent could reach with one roll (1..6) from where its tokens stand. */
function threatened(g: Game, me: Color, cell: number): boolean {
  if (SAFE.has(cell)) return false;
  return g.players.some((o) => o !== me && g.tokens[o].some((q) => { const oc = cellOf(o as Color, q); if (oc === null) return false; const d = (cell - oc + TRACK) % TRACK; return d >= 1 && d <= 6; }));
}
/**
 * Bot move. normal: finish > capture > leave yard > furthest token.
 * easy: sometimes plays a random legal move. smart: also avoids squares an opponent can hit next roll
 * and likes safe squares. expert: smart, plus weighs captures and escaping danger more.
 * `rand` is only used by the easy bot (tests pass a fixed value).
 */
export function botPick(g: Game, skill: BotSkill = 'normal', rand: () => number = Math.random): number {
  const roll = g.roll!, c = g.players[g.turn]; const m = legalMoves(g, roll); if (!m.length) return -1;
  if (skill === 'easy' && rand() < 0.4) return m[Math.floor(rand() * m.length) % m.length];
  const sn = snakesOf(g); const careful = skill === 'smart' || skill === 'expert'; const sharp = skill === 'expert';
  const score = (i: number) => { const p = g.tokens[c][i], to = p === -1 ? 0 : p + roll; let s = p; if (to === FINISH) s += 1000; const cell = cellOf(c, to);
    if (cell !== null && !SAFE.has(cell) && g.players.some((o) => o !== c && g.tokens[o].some((q) => cellOf(o as Color, q) === cell))) s += sharp ? 800 : 500; if (p === -1) s += 200; if (cell !== null && sn[cell]) s -= 300;
    if (careful && cell !== null) { if (threatened(g, c, cell)) s -= sharp ? 260 : 180; if (SAFE.has(cell)) s += 80; const from = cellOf(c, p); if (sharp && from !== null && threatened(g, c, from)) s += 150; }
    if (careful && to > 50) s += 60; return s; };
  return m.sort((a, b) => score(b) - score(a))[0];
}