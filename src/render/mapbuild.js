// Builds the 3D scene for a World + theme, and keeps cover blocks in sync with their hit points.
import * as THREE from 'three';
import { panelTex, floorTex, stripeTex, crateTex } from './textures.js';

const mat = (o) => new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.85, metalness: 0.05, ...o });

// A cell as a column: top surface follows the 4 corner heights (ramps slope), sides drop to y=-0.3.
function columnGeo(h00, h10, h11, h01) {
  const B = -0.3, p = [[0, h00, 0], [1, h10, 0], [1, h11, 1], [0, h01, 1]], q = [[0, B, 0], [1, B, 0], [1, B, 1], [0, B, 1]], v = [];
  const tri = (a, b, c) => v.push(...a, ...b, ...c);
  tri(p[0], p[3], p[2]); tri(p[0], p[2], p[1]);
  for (let k = 0; k < 4; k++) { const a = p[k], b = p[(k + 1) % 4], c = q[(k + 1) % 4], d = q[k]; tri(a, b, c); tri(a, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  // uv: world-ish planar mapping per triangle (x,z for tops; y for sides) good enough for tiles/stripes
  const uv = []; for (let i = 0; i < v.length; i += 3) uv.push(v[i] + v[i + 2] * 0.5, v[i + 1] + v[i + 2] * 0.5);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return g;
}

export function buildMap(world, theme) {
  const group = new THREE.Group(), T = theme, W = world.W, H = world.H;
  const floorM = mat({ map: floorTex(T.floor, T.floorAlt) }), floorM2 = mat({ map: floorTex(T.floorAlt, T.floor) });
  const platM = mat({ map: stripeTex(T.platform, T.accent), side: THREE.DoubleSide }), rampM = mat({ color: T.platform, side: THREE.DoubleSide });
  // Flat ground tiles (instanced, two tints in a checker)
  const tileGeo = new THREE.BoxGeometry(1, 0.3, 1); tileGeo.translate(0.5, -0.15, 0.5);
  const flat = [];
  for (let i = 0; i < W * H; i++) if (!world.ramp[i] && world.base[i] === 0) flat.push(i);
  for (const [m, parity] of [[floorM, 0], [floorM2, 1]]) {
    const ids = flat.filter(i => (((i % W) + ((i / W) | 0)) & 1) === parity), im = new THREE.InstancedMesh(tileGeo, m, Math.max(1, ids.length));
    ids.forEach((i, k) => im.setMatrixAt(k, new THREE.Matrix4().makeTranslation(i % W, 0, (i / W) | 0)));
    im.count = ids.length; im.receiveShadow = true; group.add(im);
  }
  // Raised floors, ramps, trenches: one column mesh each
  for (let i = 0; i < W * H; i++) {
    if (flat.includes(i)) continue;
    const x = i % W, y = (i / W) | 0, f = (cx, cy) => world.floorCell(i, cx, cy);
    const m = new THREE.Mesh(columnGeo(f(x, y), f(x + 1, y), f(x + 1, y + 1), f(x, y + 1)), world.ramp[i] ? rampM : platM);
    m.position.set(x, 0, y); m.castShadow = m.receiveShadow = true; group.add(m);
  }
  // Solid blocks (walls, sheets, drums): instanced per legend char. Cover is separate (it changes).
  const byChar = {};
  for (let i = 0; i < W * H; i++) { const c = world.def.rows[(i / W) | 0][i % W], l = world.legend[c]; if (l && l.solid > 0 && l.kind !== 'cover') (byChar[c] ||= []).push(i); }
  for (const [c, ids] of Object.entries(byChar)) {
    const l = world.legend[c], color = T[l.kind] ?? T.wall, round = l.kind === 'drum' || l.round;
    const geo = round ? new THREE.CylinderGeometry(0.46, 0.46, l.solid, 10) : new THREE.BoxGeometry(1, l.solid, 1);
    const m = mat({ map: round ? null : panelTex(color, T.wallTrim), color: round ? color : 0xffffff });
    const im = new THREE.InstancedMesh(geo, m, ids.length);
    ids.forEach((i, k) => im.setMatrixAt(k, new THREE.Matrix4().makeTranslation((i % W) + 0.5, world.base[i] + l.solid / 2, ((i / W) | 0) + 0.5)));
    im.castShadow = im.receiveShadow = true; group.add(im);
    if (round) for (const i of ids) { // drum bands
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 10), mat({ color: T.wallTrim }));
      for (const f of [0.25, 0.75]) { const b = band.clone(); b.position.set((i % W) + 0.5, world.base[i] + l.solid * f, ((i / W) | 0) + 0.5); group.add(b); }
    }
  }
  // Cover blocks
  const covers = new Map(), cg = new THREE.Group(); group.add(cg);
  const baseCrate = mat({ map: crateTex(T.crate, T.crateBand) }), crateM = () => baseCrate.clone(), crackM = new THREE.MeshBasicMaterial({ color: 0x1a1410 });
  const debris = [];
  function setCover(i) {
    const x = i % W, y = (i / W) | 0, kind = world.legend[world.ch[i]].kind, have = covers.get(i);
    if (kind !== 'cover') {
      if (have) { cg.remove(have.mesh); covers.delete(i); }
      return;
    }
    let c = have;
    if (!c) {
      const h = world.solid[i], mesh = new THREE.Mesh(new THREE.BoxGeometry(0.94, h, 0.94), crateM());
      mesh.position.set(x + 0.5, world.base[i] + h / 2, y + 0.5); mesh.castShadow = mesh.receiveShadow = true; cg.add(mesh);
      c = { mesh, cracks: 0, maxHp: world.hp[i], jitter: 0 }; covers.set(i, c);
    }
    c.maxHp = Math.max(c.maxHp, world.hp[i]);
    const frac = Math.max(0.05, world.hp[i] / c.maxHp), want = Math.floor((1 - frac) * 6);
    c.mesh.material.color.setScalar(0.45 + 0.55 * frac);
    while (c.cracks < want) { // visible damage: dark splinter slabs stuck to the faces
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.05 + Math.random() * 0.25, 0.04, 0.02), crackM), face = c.cracks % 4, a = face * Math.PI / 2;
      s.position.set(Math.sin(a) * 0.48, (Math.random() - 0.5) * world.solid[i] * 0.8, Math.cos(a) * 0.48); s.rotation.set(0, a, Math.random() * 3); c.mesh.add(s); c.cracks++;
    }
  }
  function breakAt(i) { // chunks fly off
    const c = covers.get(i); if (!c) return;
    const { x, y, z } = c.mesh.position; setCover(i);
    for (let k = 0; k < 9; k++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.25), mat({ color: T.crate }));
      m.position.set(x + (Math.random() - 0.5) * 0.6, z + (Math.random() - 0.5) * 1.2, y + (Math.random() - 0.5) * 0.6);
      m.castShadow = true; group.add(m); debris.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4), life: 1.1 });
    }
  }
  const api = {
    group, covers,
    rebuildCover() { for (const [i, c] of covers) { cg.remove(c.mesh); } covers.clear(); for (let i = 0; i < W * H; i++) setCover(i); },
    coverChanged(i, broke) { if (broke) breakAt(i); else { setCover(i); const c = covers.get(i); if (c) c.jitter = 0.12; } },
    updateDebris(dt) {
      for (const c of covers.values()) if (c.jitter > 0) { c.jitter -= dt; c.mesh.rotation.z = Math.sin(c.jitter * 90) * 0.04 * (c.jitter / 0.12); if (c.jitter <= 0) c.mesh.rotation.z = 0; }
      for (let k = debris.length - 1; k >= 0; k--) {
        const d = debris[k]; d.life -= dt; d.v.y -= 12 * dt; d.m.position.addScaledVector(d.v, dt); d.m.rotation.x += dt * 6; d.m.rotation.y += dt * 5;
        if (d.m.position.y < 0.12) { d.m.position.y = 0.12; d.v.multiplyScalar(0.3); }
        if (d.life <= 0) { group.remove(d.m); d.m.geometry.dispose(); d.m.material.dispose(); debris.splice(k, 1); }
      }
    },
  };
  api.rebuildCover();
  return api;
}
