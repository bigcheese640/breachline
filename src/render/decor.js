// Set dressing outside / above the playable grid, per theme.decor. Pure visuals: nothing here is collidable.
import * as THREE from 'three';
import { windowTex } from './textures.js';

const mat = o => new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.85, metalness: 0.05, ...o });
const box = (w, h, d, m, x, y, z, parent) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); parent.add(b); return b; };
const rngOf = seed => { let r = seed; return () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296; };

const ceiling = (world, group, y, color, emissive) => { // flat ceiling (invisible from above) + a grid of light panels
  const W = world.W, H = world.H, c = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat({ color, emissive, flatShading: false }));
  c.rotation.x = Math.PI / 2; c.position.set(W / 2, y, H / 2); group.add(c);
  const panel = new THREE.MeshBasicMaterial({ color: 0xeafcff });
  for (let y0 = 1; y0 < H - 1; y0++) for (let x = 1; x < W - 1; x++) if (world.solid[y0 * W + x] === 0 && x % 3 === 1 && y0 % 3 === 1) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.9), panel); b.position.set(x + 0.5, y - 0.03, y0 + 0.5); group.add(b); }
};
// n instanced boxes/cones scattered by f(i) -> [x, y, z, sx, sy, sz]; one draw call per shape
const scatter = (geo, m, n, f, group) => { const im = new THREE.InstancedMesh(geo, m, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const [x, y, z, sx, sy, sz] = f(i); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } group.add(im); return im; };

const BUILDERS = {
  docks(world, T, group) {
    const W = world.W, H = world.H, rnd = rngOf(7), yellow = mat({ color: 0xd9a441 }), dk = mat({ color: 0x2a2f36 });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), mat({ color: 0x07131f, roughness: 0.25, metalness: 0.4 })); water.rotation.x = -Math.PI / 2; water.position.set(W / 2, -0.6, H / 2); group.add(water);
    const crane = (x, z, rot) => {
      const c = new THREE.Group(); c.position.set(x, -0.6, z); c.rotation.y = rot;
      for (const sx of [-6, 6]) for (const sz of [-1.5, 1.5]) box(0.7, 17, 0.7, yellow, sx, 8.5, sz, c);
      box(14, 1, 4.2, yellow, 0, 17.3, 0, c); box(30, 0.8, 1.6, yellow, 8, 17.9, 0, c); box(3, 2.2, 3, dk, -4, 15.8, 0, c);
      for (const sx of [-6, 6]) box(0.3, 0.3, 4.6, dk, sx, 3, 0, c);
      box(0.12, 10, 0.12, dk, 18, 13, 0, c); box(1.4, 1.2, 1.4, mat({ color: 0xa3392f }), 18, 7.6, 0, c);
      group.add(c);
    };
    crane(W / 2 - 4, -11, 0); crane(W / 2 + 6, H + 12, 0); crane(-12, H / 2, Math.PI / 2);
    const cols = [0xa3392f, 0x2f5f8f, 0x4c6b4e, 0xc2922e, 0x6d4a8a];
    for (let i = 0; i < 16; i++) { // far container stacks
      const side = i % 2 ? 1 : -1, x = W / 2 + side * (W / 2 + 10 + rnd() * 12), z = -4 + rnd() * (H + 8);
      for (let k = 0, n = 1 + Math.floor(rnd() * 3); k < n; k++) box(6, 2.6, 2.5, mat({ color: cols[Math.floor(rnd() * cols.length)] }), x, 1.3 + k * 2.6 - 0.6, z, group);
    }
    box(70, 7, 14, mat({ color: 0x3b2a2c }), W / 2 + 10, 2.9, H + 30, group); box(8, 9, 8, mat({ color: 0xcfd4d8 }), W / 2 - 14, 10.5, H + 30, group);
    const star = []; for (let i = 0; i < 260; i++) { const a = rnd() * 6.28, e = 0.15 + rnd() * 1.2, r = 110; star.push(W / 2 + Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, H / 2 + Math.sin(a) * Math.cos(e) * r); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(star, 3));
    group.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })));
  },
  snow(world, T, group) {
    const W = world.W, H = world.H, rnd = rngOf(11), cx = W / 2, cz = H / 2;
    const white = mat({ color: 0xf2f6f8 }), green = mat({ color: 0x2f4a3e }), trunk = mat({ color: 0x4a3a2c });
    for (let i = 0; i < 70; i++) { // pine trees in a ring outside the walls
      const a = rnd() * 6.283, r = Math.max(W, H) * 0.62 + 3 + rnd() * 16, x = cx + Math.cos(a) * r * 1.1, z = cz + Math.sin(a) * r, h = 4 + rnd() * 4, t = new THREE.Group();
      t.position.set(x, -1, z); box(0.4, 1.6, 0.4, trunk, 0, 0.8, 0, t);
      for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.9 - k * 0.45, h * 0.45, 7), k === 2 ? white : green); c.position.y = 1.6 + k * h * 0.28 + h * 0.2; t.add(c); }
      group.add(t);
    }
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, h = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), white); h.scale.set(14 + rnd() * 8, 4 + rnd() * 4, 14 + rnd() * 8); h.position.set(cx + Math.cos(a) * 52, -1, cz + Math.sin(a) * 52); group.add(h); }
    const N = 800, pos = new Float32Array(N * 3), spd = new Float32Array(N), ph = new Float32Array(N);
    const spread = () => { for (let i = 0; i < N; i++) { pos[i * 3] = -8 + rnd() * (W + 16); pos[i * 3 + 1] = rnd() * 16; pos[i * 3 + 2] = -8 + rnd() * (H + 16); spd[i] = 1 + rnd() * 1.2; ph[i] = rnd() * 6.28; } }; spread();
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 14, 0, 7); g.fill();
    const snow = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.13, map: new THREE.CanvasTexture(c), transparent: true, alphaTest: 0.4, depthWrite: false })); snow.frustumCulled = false; group.add(snow);
    let t = 0;
    return { update(dt) { t += dt; for (let i = 0; i < N; i++) { pos[i * 3 + 1] -= spd[i] * dt; pos[i * 3] += Math.sin(t * 0.7 + ph[i]) * 0.25 * dt; if (pos[i * 3 + 1] < -1) pos[i * 3 + 1] = 16; } geo.attributes.position.needsUpdate = true; } };
  },
  roof(world, T, group) {
    const W = world.W, H = world.H, rnd = rngOf(23), cx = W / 2, cz = H / 2, tex = [1, 2, 3, 4].map(s => windowTex(0x1d2236, s * 17));
    for (let i = 0, n = 0; n < 46 && i < 400; i++) {
      const a = rnd() * 6.283, r = Math.max(W, H) * 0.55 + 6 + rnd() * 34, w = 5 + rnd() * 6, d = 5 + rnd() * 6, h = 10 + rnd() * rnd() * 55, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (Math.abs(x - cx) < W / 2 + w / 2 + 4 && Math.abs(z - cz) < H / 2 + d / 2 + 4) continue;
      const t = tex[n % 4].clone(); t.needsUpdate = true; t.repeat.set(w / 4, h / 4); t.wrapS = t.wrapT = THREE.RepeatWrapping;
      const m = mat({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.32, color: 0xffffff });
      box(w, h, d, m, x, h / 2 - 1, z, group); n++;
    }
  },
  lab(world, T, group) {
    const W = world.W, H = world.H;
    ceiling(world, group, 3.0, 0xf2f6f8, 0x405058);
    const strip = mat({ color: T.accent, emissive: T.accent, emissiveIntensity: 0.6 }); // accent skirting along the floor of every wall
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (world.solid[y * W + x] > 0 && world.legend[world.ch[y * W + x]].kind === 'wall') for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (world.isOpen(x + dx, y + dy)) { const s = new THREE.Mesh(new THREE.BoxGeometry(dx ? 0.03 : 0.94, 0.07, dy ? 0.03 : 0.94), strip); s.position.set(x + 0.5 + dx * 0.5, 0.25, y + 0.5 + dy * 0.5); group.add(s); }
  },
  desert(world, T, group) {
    const W = world.W, H = world.H, rnd = rngOf(31), cx = W / 2, cz = H / 2, ring = () => { const a = rnd() * 6.283, r = Math.max(W, H) * 0.6 + 4 + rnd() * 30; return [cx + Math.cos(a) * r * 1.15, cz + Math.sin(a) * r]; };
    scatter(new THREE.SphereGeometry(1, 12, 6), mat({ color: 0xe0c692 }), 22, () => { const [x, z] = ring(); return [x, -1, z, 10 + rnd() * 12, 2 + rnd() * 4, 10 + rnd() * 12]; }, group); // dunes
    scatter(new THREE.BoxGeometry(1, 1, 1), mat({ color: 0xc89a68 }), 26, () => { const [x, z] = ring(), h = 4 + rnd() * 6; return [x, h / 2 - 1, z, 4 + rnd() * 4, h, 4 + rnd() * 4]; }, group); // adobe houses
    const palms = Array.from({ length: 14 }, ring);
    scatter(new THREE.BoxGeometry(1, 1, 1), mat({ color: 0x6a4a2e }), 14, i => [palms[i][0], 2, palms[i][1], 0.35, 6, 0.35], group); // palm trunks
    scatter(new THREE.ConeGeometry(1, 1, 6), mat({ color: 0x4a7a3a }), 14, i => [palms[i][0], 5.5, palms[i][1], 3, 1.4, 3], group); // palm crowns
    const sun = new THREE.Mesh(new THREE.SphereGeometry(7, 16, 10), new THREE.MeshBasicMaterial({ color: 0xfff6d0, fog: false })); sun.position.set(cx + 90, 95, cz - 130); group.add(sun);
  },
  yard(world, T, group) {
    const W = world.W, H = world.H, rnd = rngOf(41), cx = W / 2, cz = H / 2, steel = mat({ color: 0x8a8f94, metalness: 0.4 });
    for (let y = 1; y < H - 1; y++) if ([...world.def.rows[y]].some(c => world.legend[c]?.kind === 'carriage')) for (const dz of [0.28, 0.72]) box(W - 2, 0.05, 0.06, steel, cx, 0.03, y + dz, group); // rails under every carriage row
    for (let i = 0; i < 18; i++) { const x = 4 + i * 6, side = i % 2 ? 1 : -1, z = side > 0 ? H + 10 : -10; box(0.3, 9, 0.3, steel, x - 20, 3.5, z, group); box(0.3, 0.3, 6, steel, x - 20, 8, z - side * 3, group); } // overhead line masts
    scatter(new THREE.BoxGeometry(1, 1, 1), mat({ color: 0x5a6068 }), 20, () => { const a = rnd() * 6.283, r = Math.max(W, H) * 0.65 + 8 + rnd() * 30, h = 5 + rnd() * 12; return [cx + Math.cos(a) * r * 1.2, h / 2 - 1, cz + Math.sin(a) * r, 8 + rnd() * 8, h, 6 + rnd() * 6]; }, group); // warehouses and silos
    scatter(new THREE.SphereGeometry(1, 10, 6), mat({ color: 0x6e7c6a }), 12, () => { const a = rnd() * 6.283; return [cx + Math.cos(a) * 85, -2, cz + Math.sin(a) * 75, 22 + rnd() * 10, 8 + rnd() * 6, 22 + rnd() * 10]; }, group); // hills
  },
  office(world, T, group) {
    ceiling(world, group, 3.6, 0xf2f6f8, 0x405058);
  },
  jungle(world, T, group) {
    const W = world.W, H = world.H, rnd = rngOf(53), cx = W / 2, cz = H / 2, n = 90, spots = Array.from({ length: n }, () => { const a = rnd() * 6.283, r = Math.max(W, H) * 0.58 + 2 + rnd() * 26, h = 5 + rnd() * 6; return [cx + Math.cos(a) * r * 1.15, cz + Math.sin(a) * r, h]; });
    scatter(new THREE.BoxGeometry(1, 1, 1), mat({ color: 0x5a4330 }), n, i => [spots[i][0], spots[i][2] / 2 - 1, spots[i][1], 0.6, spots[i][2], 0.6], group); // trunks
    scatter(new THREE.IcosahedronGeometry(1, 0), mat({ color: 0x2f6b34 }), n, i => [spots[i][0], spots[i][2] - 0.5, spots[i][1], 2.6, 1.9, 2.6], group); // canopies
    scatter(new THREE.IcosahedronGeometry(1, 0), mat({ color: 0x3f8a3c }), n, i => [spots[i][0] + 0.8, spots[i][2] + 0.6, spots[i][1] - 0.4, 1.9, 1.5, 1.9], group);
    const stone = mat({ color: 0x8a8f80 }), moss = mat({ color: 0x5f8a4a }); // a stepped pyramid beyond the north wall
    for (let k = 0; k < 5; k++) { box(26 - k * 5, 2.4, 22 - k * 4, k % 2 ? moss : stone, cx, -1 + k * 2.4 + 1.2, -34, group); }
    scatter(new THREE.BoxGeometry(1, 1, 1), stone, 10, i => [cx - 40 + i * 9 + rnd() * 3, 1.5, H + 14 + rnd() * 10, 1.6, 5, 1.6], group); // broken pillars
  },
};
export function buildDecor(id, world, theme) {
  const group = new THREE.Group(), r = BUILDERS[id]?.(world, theme, group);
  return { group, update: r?.update || (() => {}) };
}
