import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSeats, shouldAutoRoll, canHumanThrow, shouldAutoMove, turnCue, validatePassPlay, seatFor } from '../src/match';
import { newGame, legalMoves, applyRoll } from '../src/engine';

test('human turns never auto-roll and require a tap to throw', () => {
  const seats = makeSeats(2, ['human', 'bot'], ['Samay', 'Bot']);
  const human = seatFor(seats, 0);
  const bot = seatFor(seats, 2);
  assert.equal(shouldAutoRoll(human, null, false, false), false);
  assert.equal(canHumanThrow(human, null, false, false), true);
  assert.equal(shouldAutoRoll(bot, null, false, false), true);
  assert.equal(canHumanThrow(bot, null, false, false), false);
  assert.match(turnCue(human, null), /Tap Dice to Throw/);
});

test('pass and play supports 2, 3 and 4 seats with mixed human and bot', () => {
  for (const n of [2, 3, 4] as const) {
    const kinds = Array.from({ length: n }, (_, i) => (i === 0 ? 'human' : 'bot')) as ('human' | 'bot')[];
    const seats = makeSeats(n, kinds, ['A', 'B', 'C', 'D']);
    assert.equal(seats.length, n);
    assert.equal(validatePassPlay(n, kinds), null);
    assert.equal(seats[0].kind, 'human');
  }
  const fourHumans = makeSeats(4, ['human', 'human', 'human', 'human'], ['Ann', 'Ben', 'Cho', 'Dev']);
  assert.deepEqual(fourHumans.map((s) => s.name), ['Ann', 'Ben', 'Cho', 'Dev']);
  assert.equal(fourHumans.every((s) => s.kind === 'human'), true);
  assert.equal(validatePassPlay(4, ['bot', 'bot', 'bot', 'bot']), 'At least one seat must be a human');
});

test('a single legal token may auto-move, multiple choices stay manual', () => {
  const human = { color: 0 as const, name: 'Ann', kind: 'human' as const };
  assert.equal(shouldAutoMove(human, [1]), true);
  assert.equal(shouldAutoMove(human, [0, 2]), false);
  assert.equal(shouldAutoMove({ ...human, kind: 'bot' }, [1]), false);
});

test('quick mode lets a token leave the yard without a six', () => {
  const classic = applyRoll(newGame([0, 2], undefined, false), 3);
  const quick = applyRoll(newGame([0, 2], undefined, true), 3);
  assert.equal(legalMoves(classic, 3).length, 0);
  assert.ok(legalMoves(quick, 3).length > 0);
});
