// Builds the 3D scene for a World + theme, and keeps cover blocks in sync with their hit points.
import * as THREE from 'three';
import { panelTex, floorTex, stripeTex, crateTex, containerTex, sandTex, ventTex, glassTex, gradientTex } from './textures.js';
import { buildDecor } from './decor.js';

const mat = (o) => new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.85, metalness: 0.05, ...o });

// A cell as a column: top surface follows the 4 corner heights (ramps slope), sides drop to y=-0.3.
function columnGeo(h00, h10, h11, h01) {
  const B = Math.min(-0.3, Math.min(h00, h10, h11, h01) - 0.3), p = [[0, h00, 0], [1, h10, 0], [1, h11, 1], [0, h01, 1]], q = [[0, B, 0], [1, B, 0], [1, B, 1], [0, B, 1]], v = [];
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
  const tileGeo = new THREE.BoxGeometry(1, 1.6, 1); tileGeo.translate(0.5, -0.8, 0.5); // deep enough to form the side of a trench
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
  const inst = (geo, m, ids, yOf, shadow = true) => {
    const im = new THREE.InstancedMesh(geo, m, ids.length);
    ids.forEach((i, k) => im.setMatrixAt(k, new THREE.Matrix4().makeTranslation((i % W) + 0.5, yOf(i), ((i / W) | 0) + 0.5)));
    im.castShadow = shadow; im.receiveShadow = true; group.add(im); return im;
  };
  for (const [c, ids] of Object.entries(byChar)) {
    const l = world.legend[c], look = l.look || (l.kind === 'drum' || l.round ? 'round' : 'panel'), color = T[l.kind] ?? T.wall;
    if (look === 'container') { // one box per stacked container, each its own colour
      const cols = l.colors || [color], h = l.solid / cols.length;
      cols.forEach((col, k) => inst(new THREE.BoxGeometry(0.97, h - 0.02, 0.97), mat({ map: containerTex(col), roughness: 0.55, metalness: 0.3 }), ids, i => world.base[i] + h * k + h / 2));
    } else if (look === 'ac') {
      inst(new THREE.BoxGeometry(0.94, l.solid, 0.94), mat({ map: ventTex(T.ac ?? color, T.wallTrim) }), ids, i => world.base[i] + l.solid / 2);
      inst(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 12), mat({ color: 0x23272b }), ids, i => world.base[i] + l.solid + 0.03);
    } else if (look === 'glass') {
      const m = mat({ map: glassTex(T.glass ?? 0x9fdce8), transparent: true, opacity: 0.78, roughness: 0.2, metalness: 0.1, emissive: T.glass ?? 0x9fdce8, emissiveIntensity: 0.12 });
      inst(new THREE.BoxGeometry(1, l.solid, 1), m, ids, i => world.base[i] + l.solid / 2, false);
    } else {
      const round = look === 'round', geo = round ? new THREE.CylinderGeometry(0.46, 0.46, l.solid, 10) : new THREE.BoxGeometry(1, l.solid, 1);
      inst(geo, mat({ map: round ? null : panelTex(color, T.wallTrim), color: round ? color : 0xffffff }), ids, i => world.base[i] + l.solid / 2);
      if (round) for (const i of ids) { // drum bands
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 10), mat({ color: T.wallTrim }));
        for (const f of [0.25, 0.75]) { const b = band.clone(); b.position.set((i % W) + 0.5, world.base[i] + l.solid * f, ((i / W) | 0) + 0.5); group.add(b); }
      }
    }
  }
  for (const l of T.lamps || []) { // lamp fixtures (the light itself is added by themeScene)
    const fx = new THREE.Group(); fx.position.set(l.x, l.z, l.y);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.2, 10), mat({ color: 0x1b1f24 })); shade.position.y = 0.1; fx.add(shade);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 10), new THREE.MeshBasicMaterial({ color: l.color })); bulb.position.y = -0.02; fx.add(bulb); group.add(fx);
  }
  const decor = buildDecor(T.decor, world, T); group.add(decor.group);
  // Cover blocks
  const covers = new Map(), cg = new THREE.Group(); group.add(cg);
  const baseCrate = mat({ map: T.coverStyle === 'sand' ? sandTex(T.crate, T.crateBand) : T.coverStyle === 'vent' ? ventTex(T.crate, T.crateBand) : crateTex(T.crate, T.crateBand) }), crateM = () => baseCrate.clone(), crackM = new THREE.MeshBasicMaterial({ color: 0x1a1410 });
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
      decor.update(dt);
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

// Sky, fog and lights for a theme. Returns the lights (so the caller can remove them later). `far` stretches the fog (map previews).
export function themeScene(scene, world, T, far = 1) {
  scene.background = T.skyGrad ? gradientTex(...T.skyGrad) : new THREE.Color(T.sky); scene.fog = new THREE.Fog(T.fog[0], T.fog[1] * far, T.fog[2] * far);
  const W = world.W, H = world.H, hemi = new THREE.HemisphereLight(T.ambient[0], T.ambient[1], T.ambient[2]);
  const key = new THREE.DirectionalLight(T.key.color, T.key.intensity), c = new THREE.Vector3(W / 2, 0, H / 2), d = new THREE.Vector3(...T.key.dir).normalize();
  key.position.copy(c).addScaledVector(d, 30); key.target.position.copy(c); key.castShadow = true;
  const s = Math.max(W, H) * 0.75; Object.assign(key.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 70 }); key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 3;
  const lights = [hemi, key, key.target];
  for (const l of T.lamps || []) { const p = new THREE.PointLight(l.color, l.intensity, l.distance || 12); p.position.set(l.x, l.z, l.y); lights.push(p); }
  lights.forEach(l => scene.add(l));
  return lights;
}
