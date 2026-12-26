// Match length (first to 3 / 5 / 10), the "next bot level" offer and the saved setting (pure logic, no browser).
import assert from 'node:assert/strict';
import { Game, MATCH_LENGTHS } from '../src/logic/game.js';
import { MAPS } from '../src/logic/maps/index.js';
import { NetSync } from '../src/logic/netsync.js';
const mk = (firstTo, difficulty = 'standard') => Object.assign(new Game({ mapDef: MAPS.industrial, difficulty, seed: 1 }), { firstTo });
const play = (g, results) => { for (const won of results) { g.pick('rifle'); g.finishRound(won); g.update(5); } return g; }; // 5 s: past the round-end banner
const alternate = n => Array.from({ length: n }, (_, i) => i % 2 === 0); // W L W L ...

for (const n of MATCH_LENGTHS) {
  const g = play(mk(n), alternate(2 * n - 2)); // n-1 all: the longest match there is
  assert.deepEqual([g.phase, g.wins, g.losses, g.matchPoint, g.matchOver], ['pick', n - 1, n - 1, true, false]);
  play(g, [true]); assert.deepEqual([g.phase, g.won, g.stats.rounds.length], ['matchEnd', true, 2 * n - 1]);
  const l = play(mk(n), [...alternate(2 * n - 2), false]); // n-1 wins is still a loss (3-5 must not count as a win)
  assert.deepEqual([l.phase, l.won, l.nextDifficulty], ['matchEnd', false, undefined]);
  assert.equal(play(mk(n), Array(n - 2).fill(true)).matchPoint, false); // two wins short: no match point yet
}
// next bot level: one up after a win, nothing at Elite, before the end, in practice or online
const win = d => play(mk(3, d), [true, true, true]).nextDifficulty;
assert.deepEqual(['rookie', 'standard', 'veteran', 'elite'].map(win), ['standard', 'veteran', 'elite', undefined]);
assert.equal(play(mk(3), [true, true]).nextDifficulty, undefined);
const p = mk(3, 'rookie'); p.practice = true; play(p, [true, true, true, true]); assert.deepEqual([p.phase, p.nextDifficulty], ['pick', undefined]);
const o = mk(10); new NetSync(o, true, () => {}); assert.equal(o.firstTo, 3); // online ignores the setting
for (let i = 0; i < 3; i++) { o.pick('rifle', 'smg'); o.finishRound(true); o.update(5); }
assert.deepEqual([o.phase, o.won, o.nextDifficulty], ['matchEnd', true, undefined]);

// saved setting: default 5, kept across a reload, junk falls back
let store = null; Object.assign(globalThis, { localStorage: { getItem: () => store, setItem: (_, v) => { store = v; } }, matchMedia: () => ({ matches: false }), devicePixelRatio: 1 });
const { loadSettings, saveSettings } = await import('../src/settings.js');
const S = loadSettings(); assert.equal(S.firstTo, 5);
S.firstTo = 10; saveSettings(S); assert.equal(loadSettings().firstTo, 10);
for (const bad of [0, 4, '10', null, 1e9]) { store = JSON.stringify({ firstTo: bad }); assert.equal(loadSettings().firstTo, 5); }
console.log('match length + next bot ok');
