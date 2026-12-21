// Builds the 3D scene for a World + theme, and keeps cover blocks in sync with their hit points.
import * as THREE from 'three';
import { canvasTex, panelTex, floorTex, stripeTex, crateTex, containerTex, sandTex, ventTex, glassTex, gradientTex } from './textures.js';
import { buildDecor } from './decor.js';

const lampShade = new THREE.ConeGeometry(0.28, 0.2, 10), lampBulb = new THREE.CylinderGeometry(0.2, 0.2, 0.04, 10), lampShadeM = new THREE.MeshStandardMaterial({ color: 0x1b1f24, flatShading: true, roughness: 0.85, metalness: 0.05 });
let glow = null; const glowTex = () => glow ||= canvasTex(64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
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

// Free the GPU side of everything under `root`: geometry, instance buffers, materials and their textures.
export function disposeTree(root) {
  root.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [].concat(o.material || [])) { m.dispose(); for (const k in m) if (m[k]?.isTexture) m[k].dispose(); } }); // material first: its shadow depth-material copy is released before the texture goes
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
    } else if (look === 'stall') { // counter body + striped awning roof (two alternating colours, a hair apart in height so overlaps don't z-fight)
      inst(new THREE.BoxGeometry(0.96, l.solid, 0.96), mat({ map: panelTex(color, T.wallTrim) }), ids, i => world.base[i] + l.solid / 2);
      (T.awning || [0xc4452f, 0xf0e2c0]).forEach((c, p) => { const sub = ids.filter(i => (((i % W) + ((i / W) | 0)) & 1) === p); if (sub.length) inst(new THREE.BoxGeometry(1.3, 0.1, 1.3), mat({ color: c }), sub, i => world.base[i] + l.solid + 0.08 + p * 0.01, false); });
    } else if (look === 'desk') { // desk + a monitor on top (monitor tops out at 1.5, below eye height)
      inst(new THREE.BoxGeometry(0.96, l.solid, 0.96), mat({ map: panelTex(color, T.wallTrim) }), ids, i => world.base[i] + l.solid / 2);
      inst(new THREE.BoxGeometry(0.5, 0.32, 0.05), mat({ color: 0x151c24, emissive: 0x2a6f8f, emissiveIntensity: 0.6 }), ids, i => world.base[i] + l.solid + 0.18, false);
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
  for (const l of T.lamps || []) { // lamp fixtures + fake glow (no real PointLight: they made every material slower, see themeScene)
    const fx = new THREE.Group(); fx.position.set(l.x, l.z, l.y);
    const shade = new THREE.Mesh(lampShade, lampShadeM); shade.position.y = 0.1; fx.add(shade);
    const bulb = new THREE.Mesh(lampBulb, new THREE.MeshBasicMaterial({ color: l.color })); bulb.position.y = -0.02; fx.add(bulb);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: l.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55, fog: false })); halo.scale.setScalar(1.8); halo.position.y = -0.1; fx.add(halo);
    group.add(fx);
    const r = Math.min(5, (l.distance || 12) * 0.4), pool = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ map: glowTex(), color: l.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: Math.min(0.5, 0.08 + l.intensity * 0.02), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(l.x, world.floorAt(l.x, l.y) + 0.03, l.y); pool.renderOrder = 1; group.add(pool); // light pool on the floor below
  }
  const decor = buildDecor(T.decor, world, T); group.add(decor.group);
  // Cover blocks
  const covers = new Map(), cg = new THREE.Group(); group.add(cg);
  const baseCrate = mat({ map: T.coverStyle === 'sand' ? sandTex(T.crate, T.crateBand) : T.coverStyle === 'vent' ? ventTex(T.crate, T.crateBand) : crateTex(T.crate, T.crateBand) });
  const TINTS = 7, tints = Array.from({ length: TINTS }, (_, k) => { const m = baseCrate.clone(); m.color.setScalar(0.45 + 0.55 * k / (TINTS - 1)); return m; }); // damage tint: 7 shared materials, not one per crate
  const crackM = new THREE.MeshBasicMaterial({ color: 0x1a1410 }), crackGeo = new THREE.BoxGeometry(1, 0.04, 0.02), crateGeo = new Map();
  const chunkGeo = new THREE.BoxGeometry(0.25, 0.25, 0.25), chunkM = mat({ color: T.crate });
  const debris = [], freeDebris = [];
  for (let k = 0; k < 54; k++) { const m = new THREE.Mesh(chunkGeo, chunkM); m.visible = false; group.add(m); freeDebris.push({ m, v: new THREE.Vector3(), life: 0 }); } // pooled: 6 breaks' worth
  function setCover(i) {
    const x = i % W, y = (i / W) | 0, kind = world.legend[world.ch[i]].kind, have = covers.get(i);
    if (kind !== 'cover') {
      if (have) { cg.remove(have.mesh); covers.delete(i); }
      return;
    }
    let c = have;
    if (!c) {
      const h = world.solid[i]; let geo = crateGeo.get(h); if (!geo) crateGeo.set(h, geo = new THREE.BoxGeometry(0.94, h, 0.94));
      const mesh = new THREE.Mesh(geo, tints[TINTS - 1]);
      mesh.position.set(x + 0.5, world.base[i] + h / 2, y + 0.5); mesh.castShadow = mesh.receiveShadow = true; cg.add(mesh);
      c = { mesh, cracks: 0, maxHp: world.hp[i], jitter: 0 }; covers.set(i, c);
    }
    c.maxHp = Math.max(c.maxHp, world.hp[i]);
    const frac = Math.max(0.05, world.hp[i] / c.maxHp), want = Math.floor((1 - frac) * 6);
    c.mesh.material = tints[Math.round(frac * (TINTS - 1))];
    while (c.cracks < want) { // visible damage: dark splinter slabs stuck just proud of the faces (0.485 vs the face at 0.47: not coplanar)
      const s = new THREE.Mesh(crackGeo, crackM), face = c.cracks % 4, a = face * Math.PI / 2;
      s.scale.x = 0.05 + Math.random() * 0.25; s.position.set(Math.sin(a) * 0.485, (Math.random() - 0.5) * world.solid[i] * 0.8, Math.cos(a) * 0.485); s.rotation.set(0, a, Math.random() * 3); c.mesh.add(s); c.cracks++;
    }
  }
  function breakAt(i) { // chunks fly off (from the pool)
    const c = covers.get(i); if (!c) return;
    const { x, y, z } = c.mesh.position; setCover(i);
    for (let k = 0; k < 9; k++) {
      const d = freeDebris.pop(); if (!d) break;
      d.m.position.set(x + (Math.random() - 0.5) * 0.6, z + (Math.random() - 0.5) * 1.2, y + (Math.random() - 0.5) * 0.6); d.m.visible = true;
      d.v.set((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4); d.life = 1.1; debris.push(d);
    }
  }
  const api = {
    group, covers, setCover, debris, freeDebris,
    dispose() { // the tree covers everything attached; broken/removed covers, the damage tints and cached crate geometry are not attached any more
      disposeTree(group); for (const m of [baseCrate, ...tints]) { m.map?.dispose(); m.dispose(); } for (const g of crateGeo.values()) g.dispose(); crackGeo.dispose(); crackM.dispose();
    },
    rebuildCover() { for (const c of covers.values()) cg.remove(c.mesh); covers.clear(); for (const d of debris) { d.m.visible = false; freeDebris.push(d); } debris.length = 0; for (let i = 0; i < W * H; i++) setCover(i); },
    coverChanged(i, broke) { if (broke) breakAt(i); else { setCover(i); const c = covers.get(i); if (c) c.jitter = 0.12; } },
    updateDebris(dt) {
      decor.update(dt);
      for (const c of covers.values()) if (c.jitter > 0) { c.jitter -= dt; c.mesh.rotation.z = Math.sin(c.jitter * 90) * 0.04 * (c.jitter / 0.12); if (c.jitter <= 0) c.mesh.rotation.z = 0; }
      for (let k = debris.length - 1; k >= 0; k--) {
        const d = debris[k]; d.life -= dt; d.v.y -= 12 * dt; d.m.position.addScaledVector(d.v, dt); d.m.rotation.x += dt * 6; d.m.rotation.y += dt * 5;
        if (d.m.position.y < 0.12) { d.m.position.y = 0.12; d.v.multiplyScalar(0.3); }
        if (d.life <= 0) { d.m.visible = false; freeDebris.push(d); debris[k] = debris[debris.length - 1]; debris.pop(); }
      }
    },
  };
  api.rebuildCover();
  return api;
}

// Sky, fog and lights for a theme. Returns the lights (so the caller can remove them later). `far` stretches the fog (map previews).
export function themeScene(scene, world, T, far = 1, shadowSize = 2048) { // shadowSize 0 = no shadows. Real point lights are NOT used: every light multiplies the cost of every lit pixel (lamps are fake glows in buildMap).
  scene.background?.dispose?.(); scene.background = T.skyGrad ? gradientTex(...T.skyGrad) : new THREE.Color(T.sky); scene.fog = new THREE.Fog(T.fog[0], T.fog[1] * far, T.fog[2] * far);
  const W = world.W, H = world.H, hemi = new THREE.HemisphereLight(T.ambient[0], T.ambient[1], T.ambient[2]);
  const key = new THREE.DirectionalLight(T.key.color, T.key.intensity), c = new THREE.Vector3(W / 2, 0, H / 2), d = new THREE.Vector3(...T.key.dir).normalize();
  key.position.copy(c).addScaledVector(d, 30); key.target.position.copy(c); key.castShadow = shadowSize > 0;
  const s = Math.max(W, H) * 0.75; Object.assign(key.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 70 }); key.shadow.camera.updateProjectionMatrix();
  if (shadowSize) key.shadow.mapSize.set(shadowSize, shadowSize); key.shadow.bias = -0.0005; key.shadow.normalBias = shadowSize > 1024 ? 0.04 : 0.07; key.shadow.radius = 3;
  const lights = [hemi, key, key.target];
  lights.forEach(l => scene.add(l));
  return lights;
}
