import test from 'node:test'; import assert from 'node:assert/strict';
import { LEVELS, TOTAL_LEVELS, scoreRun, recordRun } from '../src/levels';
import { SAFE, START, newGame, applyRoll, move, botPick, isOver } from '../src/engine';
import { newSeed, rollFor } from '../src/fair';

test('there are 50 levels in 5 stages of 10', () => {
  assert.equal(TOTAL_LEVELS, 50); assert.equal(LEVELS.length, 50);
  for (let s = 1; s <= 5; s++) assert.equal(LEVELS.filter((l) => l.stage === s).length, 10);
  assert.deepEqual(LEVELS.map((l) => l.id), Array.from({ length: 50 }, (_, i) => i + 1));
});
test('snakes never sit on safe or start squares and get harder', () => {
  for (const l of LEVELS) for (const h of Object.keys(l.snakes).map(Number)) { assert.ok(!SAFE.has(h), `L${l.id} head ${h}`); assert.ok(!START.includes(h)); }
  const count = (id: number) => Object.keys(LEVELS[id - 1].snakes).length;
  assert.ok(count(50) > count(1));
});
test('1-bot stages are free, 3-bot stages are Pro', () => {
  assert.ok(LEVELS.filter((l) => l.bots === 1).every((l) => !l.pro));
  assert.ok(LEVELS.filter((l) => l.bots === 3).every((l) => l.pro));
});
test('scoring and unlocking', () => {
  const l = LEVELS[0];
  assert.equal(scoreRun(l, { won: false, turns: 10, captures: 0 }), 0);
  assert.equal(scoreRun(l, { won: true, turns: l.par, captures: 0 }), 3);
  const boss = LEVELS[9]; assert.equal(boss.goal.kind, 'winTurns');
  assert.equal(scoreRun(boss, { won: true, turns: 999, captures: 0 }), 0);
  const p = recordRun({ unlocked: 1, stars: {} }, l, 2); assert.equal(p.unlocked, 2); assert.equal(p.stars[1], 2);
  assert.equal(recordRun(p, l, 0).unlocked, 2);
});
test('every level is playable to the end by bots', () => {
  for (const l of [LEVELS[0], LEVELS[24], LEVELS[49]]) {
    const players = l.bots === 1 ? [0, 2] as const : [0, 1, 2, 3] as const;
    let g = newGame([...players], l.snakes); const seed = newSeed(); let n = 0;
    while (!isOver(g) && n < 40000) { g = applyRoll(g, rollFor(seed, n++)); g = move(g, botPick(g, l.skill)).game; }
    assert.ok(isOver(g), `level ${l.id} should finish`);
  }
});
