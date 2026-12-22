// Gun skin materials: camo painted on canvases (render/textures.js), one cached material per skin.
import * as THREE from 'three';
import { canvasTex } from './textures.js';
import { mulberry32 } from '../logic/rng.js';

const blobs = (pal, seed) => (g, s) => {
  const r = mulberry32(seed); g.fillStyle = pal[0]; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 30; i++) { g.fillStyle = pal[1 + i % (pal.length - 1)]; g.beginPath(); g.ellipse(r() * s, r() * s, s * (0.07 + r() * 0.13), s * (0.04 + r() * 0.1), r() * 3, 0, 7); g.fill(); }
};
const DRAW = {
  desert: blobs(['#c7ab7a', '#a88b5a', '#8c7246', '#dcc79a'], 11),
  woodland: blobs(['#4d5c32', '#2f3b20', '#6d5a34', '#1e2616'], 22),
  urban(g, s) { const r = mulberry32(33); g.fillStyle = '#7d8286'; g.fillRect(0, 0, s, s); for (let i = 0; i < 40; i++) { g.fillStyle = ['#565b60', '#a3a8ab', '#3a3e42'][i % 3]; g.fillRect(r() * s, r() * s, s * (0.06 + r() * 0.16), s * (0.06 + r() * 0.16)); } },
  tiger(g, s) {
    g.fillStyle = '#c9761c'; g.fillRect(0, 0, s, s); g.strokeStyle = '#17120c'; g.lineCap = 'round'; const r = mulberry32(44);
    for (let i = -2; i < 14; i++) { g.lineWidth = s * (0.03 + r() * 0.04); g.beginPath(); const x = i * s / 9; g.moveTo(x, 0); g.bezierCurveTo(x + s * 0.2, s * 0.3, x - s * 0.15, s * 0.6, x + s * 0.25, s); g.stroke(); }
  },
};
const cache = {};
export function skinMaterial(id) {
  if (cache[id]) return cache[id];
  const opt = { flatShading: true };
  const m = DRAW[id] ? new THREE.MeshStandardMaterial({ ...opt, map: canvasTex(128, DRAW[id]), roughness: 0.75, metalness: 0.1 })
    : id === 'gold' ? new THREE.MeshStandardMaterial({ ...opt, color: 0xd9a41c, emissive: 0x3a2704, roughness: 0.3, metalness: 0.75 })
    : new THREE.MeshStandardMaterial({ ...opt, color: 0x16242a, emissive: 0x19e0d0, emissiveIntensity: 0.3, roughness: 0.5, metalness: 0.3 }); // glow
  return (cache[id] = m);
}
// Swap the skinnable parts (group.userData.body, set in viewmodel.js) to a skin; 'default' puts the original materials back.
export function applySkin(group, id) { for (const o of group.userData.body || []) o.material = id && id !== 'default' ? skinMaterial(id) : o.userData.base; }
export function tickSkins(t) { if (cache.glow) cache.glow.emissiveIntensity = 0.28 + 0.15 * Math.sin(t * 3); } // the glow pulse: one number per frame
export function disposeSkins() { for (const k in cache) { cache[k].map?.dispose(); cache[k].dispose(); delete cache[k]; } }
