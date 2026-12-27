// The rival's model (bots and online rivals share it): the arms hold the gun, in every gun and against a wall (no browser).
import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { makeBotModel } from '../src/render/botmodel.js';
const CLOTH = 0x8a3b30, GUNS = ['rifle', 'smg', 'shotgun', 'sniper', 'burst', 'marksman', 'lmg', 'pistol'];
const pose = (id, free) => { // settle into the pose, then list every visible part with its box
  const m = makeBotModel(), bot = { hp: 100, hit: 0, flash: 0, cur: id === 'pistol' ? 'pistol' : 'primary', wid: id }, parts = [];
  for (let i = 0; i < 90; i++) m.update(bot, 0, 1 / 60, free);
  m.group.updateMatrixWorld(true);
  m.group.traverseVisible(o => { if (o.isMesh) parts.push({ box: new Box3().setFromObject(o, true), cloth: o.material.color.getHex() === CLOTH }); });
  return { muzzle: m.gunPos().clone(), parts, arms: parts.filter(p => p.cloth && p.box.getSize(new Vector3()).y < 0.4) };
};
for (const id of GUNS) {
  const s = pose(id, 9), w = pose(id, 0.3);
  assert.equal(s.arms.length, 2, id + ': two arms');
  assert.equal(s.parts.filter(p => p.box.max.y < 0.9).length, 4, id + ': only the legs and shoes are down low');
  for (const { box } of s.arms) {
    assert.ok(box.min.y > 1 && box.max.y < 1.3, id + ': arms at gun height');
    assert.ok(box.max.x > 0.25 && box.max.x < s.muzzle.x + 0.03, id + ': arms reach out of the chest but not past the muzzle');
    assert.ok(box.min.z > -0.3 && box.max.z < 0.3, id + ': arms inside the hit width');
  }
  assert.ok(w.muzzle.y > s.muzzle.y + 0.1, id + ': the gun tips up at a wall');
  w.arms.forEach((a, i) => assert.ok(a.box.max.y > s.arms[i].box.max.y + 0.03, id + ': arms tip up with the gun'));
}
console.log('botmodel ok');
