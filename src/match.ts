import type { Color } from './engine';

export type SeatKind = 'human' | 'bot';
export type Seat = { color: Color; name: string; kind: SeatKind };
export type PlayMode = 'classic' | 'quick';

export const COLOR_NAMES = ['Red', 'Green', 'Yellow', 'Blue'];

export function makeSeats(count: 2 | 3 | 4, kinds: SeatKind[], names: string[]): Seat[] {
  const colors: Color[] = count === 2 ? [0, 2] : count === 3 ? [0, 1, 2] : [0, 1, 2, 3];
  return colors.map((color, i) => ({
    color,
    kind: kinds[i] ?? (i === 0 ? 'human' : 'bot'),
    name: (names[i] || '').trim() || ((kinds[i] ?? (i === 0 ? 'human' : 'bot')) === 'bot' ? COLOR_NAMES[color] + ' Bot' : COLOR_NAMES[color]),
  }));
}

export function seatFor(seats: Seat[], color: Color): Seat {
  return seats.find((s) => s.color === color) ?? { color, name: COLOR_NAMES[color], kind: 'bot' };
}

/** Humans must throw themselves. Bots may roll automatically, and only on a bot turn. */
export function shouldAutoRoll(seat: Seat, roll: number | null, busy: boolean, over: boolean): boolean {
  return !over && !busy && roll === null && seat.kind === 'bot';
}

export function canHumanThrow(seat: Seat, roll: number | null, busy: boolean, over: boolean): boolean {
  return !over && !busy && roll === null && seat.kind === 'human';
}

/** Auto-move only when exactly one token can move. Multiple choices stay manual. */
export function shouldAutoMove(seat: Seat, legal: number[]): boolean {
  return seat.kind === 'human' && legal.length === 1;
}

export function turnCue(seat: Seat, roll: number | null): string {
  if (seat.kind === 'bot') return seat.name + ' is thinking…';
  if (roll === null) return seat.name + "'s Turn — Tap Dice to Throw!";
  return seat.name + ', tap a glowing token';
}

export function validatePassPlay(count: number, kinds: SeatKind[]): string | null {
  if (count < 2 || count > 4) return 'Choose 2, 3, or 4 players';
  if (kinds.slice(0, count).filter((k) => k === 'human').length < 1) return 'At least one seat must be a human';
  return null;
}
