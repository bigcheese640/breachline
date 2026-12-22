import * as THREE from 'three';
import { applySkin, tickSkins } from './skins.js';
// First-person guns (distinct shapes). Each faces -Z, muzzle at the -Z end. Built from boxes/cylinders only.
const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.6, metalness: 0.35, ...extra });
const steel = M(0x2b3034), dark = M(0x15181a), wood = M(0x6b4a2c, { metalness: 0.05 }), olive = M(0x4a5240), sleeve = M(0x4f5f4a, { metalness: 0 }), skin = M(0xd9a679, { metalness: 0 }), glass = M(0x66b8d8, { emissive: 0x113344 }), redDot = new THREE.MeshBasicMaterial({ color: 0xff2a1a }), glow = new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
const BODY = new Set([steel, olive, wood]); // the parts a skin repaints (hands, sights and magazines stay)
function part(g, geo, m, x, y, z, rot) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (BODY.has(m)) { o.userData.base = m; (g.userData.body ||= []).push(o); } if (rot) o.rotation.set(...rot); g.add(o); return o; }
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), C = (r, l, n = 10) => new THREE.CylinderGeometry(r, r, l, n);
const X = Math.PI / 2;

const BUILD = {
  rifle(g) {
    part(g, B(0.07, 0.1, 0.5), steel, 0, 0, -0.05); part(g, C(0.018, 0.4), dark, 0, 0.012, -0.5, [X, 0, 0]);
    part(g, B(0.06, 0.2, 0.09), dark, 0, -0.14, -0.02, [0.18, 0, 0]); part(g, B(0.06, 0.12, 0.2), olive, 0, -0.01, 0.38); part(g, B(0.05, 0.14, 0.05), dark, 0, -0.11, 0.2, [-0.3, 0, 0]);
    // iron sights: rear = two posts with a notch, front = thin post; the sight line is y = 0.098
    part(g, B(0.05, 0.012, 0.03), dark, 0, 0.056, 0); part(g, B(0.01, 0.055, 0.016), dark, -0.014, 0.08, 0); part(g, B(0.01, 0.055, 0.016), dark, 0.014, 0.08, 0);
    part(g, B(0.005, 0.05, 0.005), dark, 0, 0.073, -0.66); part(g, B(0.03, 0.012, 0.03), dark, 0, 0.052, -0.66);
    return -0.7;
  },
  smg(g) {
    part(g, B(0.075, 0.11, 0.34), olive, 0, 0, 0); part(g, C(0.02, 0.2), dark, 0, 0.02, -0.26, [X, 0, 0]); part(g, C(0.03, 0.06), dark, 0, 0.02, -0.36, [X, 0, 0]);
    part(g, B(0.05, 0.24, 0.07), dark, 0, -0.17, 0.02); part(g, B(0.05, 0.12, 0.07), steel, 0, -0.13, 0.13, [-0.3, 0, 0]);
    part(g, B(0.04, 0.03, 0.18), dark, 0, 0.07, 0.04); part(g, B(0.04, 0.2, 0.04), steel, 0, 0, 0.3);
    // red-dot sight: open frame, the dot sits on the sight line y = 0.112
    part(g, B(0.05, 0.012, 0.07), dark, 0, 0.092, 0.03); part(g, B(0.007, 0.04, 0.06), dark, -0.026, 0.112, 0.03); part(g, B(0.007, 0.04, 0.06), dark, 0.026, 0.112, 0.03);
    part(g, B(0.059, 0.008, 0.06), dark, 0, 0.134, 0.03); part(g, new THREE.SphereGeometry(0.0035, 8, 6), redDot, 0, 0.112, 0.03); part(g, new THREE.CircleGeometry(0.009, 14), glow, 0, 0.112, 0.031);
    return -0.4;
  },
  shotgun(g) {
    part(g, B(0.07, 0.1, 0.36), steel, 0, 0, 0.02); part(g, C(0.026, 0.7), dark, 0, 0.025, -0.5, [X, 0, 0]);
    part(g, C(0.03, 0.46), steel, 0, -0.035, -0.4, [X, 0, 0]); part(g, B(0.09, 0.07, 0.2), wood, 0, -0.04, -0.34); // pump
    part(g, B(0.07, 0.14, 0.26), wood, 0, -0.04, 0.3, [0.12, 0, 0]); part(g, B(0.05, 0.14, 0.06), dark, 0, -0.11, 0.09, [-0.3, 0, 0]);
    part(g, new THREE.SphereGeometry(0.008, 8, 6), redDot, 0, 0.066, -0.84); // bead; rear notch posts below, sight line y = 0.066
    part(g, B(0.01, 0.03, 0.02), dark, -0.014, 0.06, 0.17); part(g, B(0.01, 0.03, 0.02), dark, 0.014, 0.06, 0.17);
    return -0.88;
  },
  sniper(g) {
    part(g, B(0.065, 0.09, 0.56), olive, 0, 0, 0); part(g, C(0.016, 0.8), dark, 0, 0.01, -0.68, [X, 0, 0]); part(g, C(0.026, 0.09), dark, 0, 0.01, -1.1, [X, 0, 0]);
    part(g, C(0.034, 0.34), steel, 0, 0.1, -0.02, [X, 0, 0]); part(g, C(0.045, 0.06), steel, 0, 0.1, -0.2, [X, 0, 0]); part(g, C(0.04, 0.05), glass, 0, 0.1, -0.235, [X, 0, 0]);
    part(g, B(0.03, 0.05, 0.03), dark, 0, 0.05, -0.1); part(g, B(0.065, 0.16, 0.34), wood, 0, -0.03, 0.42, [0.1, 0, 0]);
    part(g, B(0.05, 0.14, 0.05), dark, 0, -0.1, 0.16, [-0.3, 0, 0]); part(g, B(0.05, 0.05, 0.14), dark, 0.04, 0.03, 0.08);
    return -1.15;
  },
  burst(g) { // slim carbine, three muzzle rings, carry-handle sight
    part(g, B(0.06, 0.09, 0.46), steel, 0, 0, -0.04); part(g, C(0.016, 0.4), dark, 0, 0.01, -0.46, [X, 0, 0]);
    for (const z of [-0.5, -0.58, -0.66]) part(g, C(0.026, 0.03), olive, 0, 0.01, z, [X, 0, 0]);
    part(g, B(0.05, 0.18, 0.08), dark, 0, -0.13, 0.0, [0.12, 0, 0]); part(g, B(0.055, 0.1, 0.2), olive, 0, -0.01, 0.34); part(g, B(0.045, 0.13, 0.05), dark, 0, -0.1, 0.17, [-0.3, 0, 0]);
    part(g, B(0.03, 0.03, 0.2), dark, 0, 0.075, 0.0); part(g, B(0.04, 0.012, 0.03), dark, 0, 0.095, 0.08); part(g, B(0.005, 0.045, 0.005), dark, 0, 0.088, -0.62); // sight line y = 0.1
    return -0.7;
  },
  marksman(g) { // long barrel, wooden stock, short side-mounted scope (iron sights stay on the sight line)
    part(g, B(0.065, 0.095, 0.5), steel, 0, 0, -0.02); part(g, C(0.017, 0.62), dark, 0, 0.012, -0.7, [X, 0, 0]); part(g, C(0.024, 0.07), dark, 0, 0.012, -1.0, [X, 0, 0]);
    part(g, B(0.06, 0.15, 0.3), wood, 0, -0.03, 0.4, [0.1, 0, 0]); part(g, B(0.05, 0.16, 0.07), dark, 0, -0.13, 0.04, [0.15, 0, 0]); part(g, B(0.045, 0.12, 0.05), dark, 0, -0.1, 0.2, [-0.3, 0, 0]);
    part(g, C(0.025, 0.2), steel, -0.06, 0.1, -0.05, [X, 0, 0]); part(g, C(0.03, 0.04), steel, -0.06, 0.1, -0.17, [X, 0, 0]); part(g, C(0.026, 0.02), glass, -0.06, 0.1, -0.19, [X, 0, 0]); part(g, B(0.04, 0.03, 0.03), dark, -0.03, 0.065, -0.05);
    part(g, B(0.01, 0.04, 0.012), dark, -0.012, 0.075, 0.02); part(g, B(0.01, 0.04, 0.012), dark, 0.012, 0.075, 0.02); part(g, B(0.005, 0.05, 0.005), dark, 0, 0.088, -0.9); // sight line y = 0.09
    return -1.03;
  },
  lmg(g) { // boxy receiver, shroud, bipod, big box mag
    part(g, B(0.09, 0.12, 0.5), olive, 0, 0, -0.05); part(g, C(0.034, 0.5), steel, 0, 0.01, -0.55, [X, 0, 0]); part(g, C(0.018, 0.12), dark, 0, 0.01, -0.86, [X, 0, 0]);
    part(g, B(0.1, 0.14, 0.17), dark, 0, -0.16, -0.02); part(g, B(0.06, 0.15, 0.3), olive, 0, -0.02, 0.4, [0.1, 0, 0]); part(g, B(0.05, 0.14, 0.05), dark, 0, -0.12, 0.17, [-0.3, 0, 0]);
    part(g, B(0.01, 0.12, 0.01), dark, -0.045, -0.08, -0.6, [0, 0, 0.35]); part(g, B(0.01, 0.12, 0.01), dark, 0.045, -0.08, -0.6, [0, 0, -0.35]);
    part(g, B(0.03, 0.04, 0.2), dark, 0, 0.08, -0.05); part(g, B(0.012, 0.03, 0.012), dark, -0.016, 0.115, 0.05); part(g, B(0.012, 0.03, 0.012), dark, 0.016, 0.115, 0.05); part(g, B(0.006, 0.05, 0.006), dark, 0, 0.1, -0.78); // sight line y = 0.12
    return -0.92;
  },
  revolver(g) { // long barrel, fat cylinder, wooden grip, hammer
    part(g, B(0.04, 0.07, 0.2), steel, 0, 0.03, -0.02); part(g, C(0.014, 0.22), dark, 0, 0.04, -0.23, [X, 0, 0]); part(g, C(0.036, 0.1), steel, 0, 0.025, 0.0, [X, 0, 0]);
    part(g, B(0.045, 0.15, 0.07), wood, 0, -0.08, 0.1, [-0.35, 0, 0]); part(g, B(0.012, 0.03, 0.03), dark, 0, 0.075, 0.1, [0.5, 0, 0]);
    part(g, B(0.008, 0.022, 0.012), dark, 0, 0.076, 0.07); part(g, B(0.006, 0.026, 0.01), dark, 0, 0.085, -0.33); // sight line y = 0.09
    return -0.34;
  },
  pistol(g) {
    part(g, B(0.05, 0.065, 0.24), steel, 0, 0.02, -0.04); part(g, B(0.045, 0.1, 0.1), dark, 0, 0.0, 0.0);
    part(g, B(0.05, 0.16, 0.07), dark, 0, -0.1, 0.07, [-0.25, 0, 0]); part(g, B(0.008, 0.024, 0.016), dark, -0.011, 0.068, 0.06); part(g, B(0.008, 0.024, 0.016), dark, 0.011, 0.068, 0.06); part(g, B(0.007, 0.022, 0.012), dark, 0, 0.066, -0.15); // sight line y = 0.07
    return -0.17;
  },
};

// Where each gun sits in view when aiming: y = minus the sight line height, z puts the rear sight about 0.3 in front of the eye.
const ADS = { rifle: { y: 0.098, z: -0.3 }, smg: { y: 0.112, z: -0.33 }, shotgun: { y: 0.066, z: -0.47 }, pistol: { y: 0.07, z: -0.36 }, sniper: { y: 0.1, z: -0.2 }, burst: { y: 0.1, z: -0.3 }, marksman: { y: 0.09, z: -0.28 }, lmg: { y: 0.12, z: -0.3 }, revolver: { y: 0.09, z: -0.36 } };
const HIP = { lmg: { x: 0.05, y: -0.05 } }; // bulky guns sit lower and wider at the hip so they don't cover the screen
// Just the gun (no hands), for the weapon gallery pictures.
export function gunModel(id, skin) { const g = new THREE.Group(); BUILD[id](g); applySkin(g, skin); return g; }

export function makeViewModel() {
  const root = new THREE.Group(), guns = {}, flash = new THREE.Group();
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffa23c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 6), flashMat); cone.rotation.x = -X; cone.position.z = -0.14;
  const cone2 = cone.clone(); cone2.rotation.z = X; flash.add(cone, cone2); flash.visible = false; flash.scale.setScalar(0.4);
  for (const id of Object.keys(BUILD)) {
    const g = new THREE.Group(); g.userData.muzzleZ = BUILD[id](g);
    // hands/sleeves so it doesn't float
    part(g, B(0.08, 0.08, 0.2), skin, 0.0, -0.1, -0.12); part(g, B(0.11, 0.11, 0.5), sleeve, 0.06, -0.2, 0.3, [0.2, -0.1, 0]);
    g.visible = false; root.add(g); guns[id] = g;
  }
  root.add(flash);
  const st = { cur: null, kick: 0, ads: 0, bob: 0, reload: 0, swap: 0, mv: 0 };
  return {
    root, guns, flash,
    setSkin(id, skin) { if (guns[id]) applySkin(guns[id], skin); },
    // p: game.player, w: weapon def; flashT > 0 while the muzzle flash shows
    update(p, w, dt, flashT) {
      if (st.cur !== w.id) { if (st.cur) guns[st.cur].visible = false; st.cur = w.id; guns[w.id].visible = true; }
      const g = guns[w.id]; tickSkins(performance.now() / 1000);
      st.ads += ((p.ads ? 1 : 0) - st.ads) * Math.min(1, dt * 12);
      st.kick += (p.recoil - st.kick) * Math.min(1, dt * 30);
      st.bob = p.walk; st.mv += ((p.moving ? (p.sprint ? 1.6 : 1) : 0) - st.mv) * Math.min(1, dt * 10); const moving = st.mv, a = 1 - st.ads * 0.85; // eased, so starting/stopping doesn't snap the gun
      const rl = p.reloadT > 0 ? Math.sin((1 - p.reloadT / w.reload) * Math.PI) : 0; // 0 -> 1 -> 0 over the reload
      const sw = p.swapT > 0 ? Math.sin((p.swapT / w.swapTime) * Math.PI / 2) : 0; // gun rises from below
      const sprintTilt = p.sprint ? 0.35 : 0;
      const A = ADS[w.id], H = HIP[w.id] || { x: 0, y: 0 }, k = st.ads, bobX = Math.sin(st.bob * 0.5) * 0.012 * moving * a, bobY = Math.abs(Math.cos(st.bob * 0.5)) * 0.014 * moving * a;
      g.position.set((0.2 + H.x) * (1 - k) + bobX, (-0.19 + H.y) * (1 - k) - A.y * k + bobY - rl * 0.16 - sw * 0.3 - (p.sprint ? 0.04 : 0), -0.4 * (1 - k) + A.z * k + st.kick * 0.06);
      g.scale.x = 1 - 0.28 * k; // slimmer gun when aiming so the sights are not buried in the receiver
      g.rotation.set(st.kick * 0.05 + rl * 0.9 + sw * 0.6 - sprintTilt * 0.3, -sprintTilt * 0.6 + rl * 0.3, rl * -0.5 + Math.sin(st.bob * 0.5) * 0.01 * moving);
      flash.visible = flashT > 0 && !(w.id === 'sniper' && st.ads > 0.5);
      if (flash.visible) { flash.position.set(g.position.x, g.position.y + 0.02, g.position.z + g.userData.muzzleZ); flash.rotation.z = Math.random() * 6; }
      root.visible = !(w.id === 'sniper' && st.ads > 0.9); // scope overlay takes over
    },
  };
}
