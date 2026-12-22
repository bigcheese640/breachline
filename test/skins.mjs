// Skin rules: unlock ladder, win crediting and localStorage validation (pure logic, no browser).
import assert from 'node:assert/strict';
import { SKINS, cleanProgress, recordWin, nextLock, unlockedSkins } from '../src/logic/skins.js';
const P = cleanProgress({}, {});
assert.equal(unlockedSkins(P, 'rifle').length, 1);
for (let i = 0; i < 2; i++) assert.deepEqual(recordWin(P, 'rifle', 'rifle'), []);
const u = recordWin(P, 'rifle', 'pistol'); // 3rd rifle win unlocks Desert; pistol only has 1 win
assert.deepEqual(u.map(x => [x.gun, x.skin.id]), [['rifle', 'desert']]);
assert.equal(P.wins.rifle, 3); assert.equal(P.wins.pistol, 1);
assert.deepEqual(nextLock(P, 'rifle').skin.id, 'woodland'); assert.equal(nextLock(P, 'rifle').more, 5);
assert.equal(recordWin(P, 'nope', 'rifle').length, 0); assert.equal(P.wins.nope, undefined); // unknown gun ids are ignored
P.wins.smg = 60; assert.equal(nextLock(P, 'smg'), undefined); assert.equal(unlockedSkins(P, 'smg').length, SKINS.length);
// junk / edited storage
const J = cleanProgress({ rifle: -5, smg: 'x', sniper: 1e9, ghost: 4, lmg: 2.9 }, { rifle: 'gold', sniper: 'default', smg: {}, ghost: 'gold' });
assert.deepEqual(J.wins, { sniper: 9999, lmg: 2 }); assert.deepEqual(J.skin, { sniper: 'default' }); // gold on a 0-win gun is dropped
for (const bad of [null, 5, 'str', [], undefined]) assert.deepEqual(cleanProgress(bad, bad), { wins: {}, skin: {} });
console.log('skins ok');
