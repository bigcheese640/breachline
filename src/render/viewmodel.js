import * as THREE from 'three';
// First-person guns (distinct shapes). Each faces -Z, muzzle at the -Z end. Built from boxes/cylinders only.
const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.6, metalness: 0.35, ...extra });
const steel = M(0x2b3034), dark = M(0x15181a), wood = M(0x6b4a2c, { metalness: 0.05 }), olive = M(0x4a5240), sleeve = M(0x4f5f4a, { metalness: 0 }), skin = M(0xd9a679, { metalness: 0 }), glass = M(0x66b8d8, { emissive: 0x113344 });
function part(g, geo, m, x, y, z, rot) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (rot) o.rotation.set(...rot); g.add(o); return o; }
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), C = (r, l, n = 10) => new THREE.CylinderGeometry(r, r, l, n);
const X = Math.PI / 2;

const BUILD = {
  rifle(g) {
    part(g, B(0.07, 0.1, 0.5), steel, 0, 0, -0.05); part(g, C(0.018, 0.4), dark, 0, 0.012, -0.5, [X, 0, 0]);
    part(g, B(0.06, 0.2, 0.09), dark, 0, -0.14, -0.02, [0.18, 0, 0]); part(g, B(0.06, 0.12, 0.2), olive, 0, -0.01, 0.38); part(g, B(0.05, 0.14, 0.05), dark, 0, -0.11, 0.2, [-0.3, 0, 0]);
    part(g, B(0.03, 0.04, 0.12), dark, 0, 0.075, -0.1); part(g, B(0.014, 0.05, 0.014), dark, 0, 0.065, -0.66);
    return -0.7;
  },
  smg(g) {
    part(g, B(0.075, 0.11, 0.34), olive, 0, 0, 0); part(g, C(0.02, 0.2), dark, 0, 0.02, -0.26, [X, 0, 0]); part(g, C(0.03, 0.06), dark, 0, 0.02, -0.36, [X, 0, 0]);
    part(g, B(0.05, 0.24, 0.07), dark, 0, -0.17, 0.02); part(g, B(0.05, 0.12, 0.07), steel, 0, -0.13, 0.13, [-0.3, 0, 0]);
    part(g, B(0.04, 0.03, 0.18), dark, 0, 0.07, 0.04); part(g, B(0.04, 0.2, 0.04), steel, 0, 0, 0.3);
    return -0.4;
  },
  shotgun(g) {
    part(g, B(0.07, 0.1, 0.36), steel, 0, 0, 0.02); part(g, C(0.026, 0.7), dark, 0, 0.025, -0.5, [X, 0, 0]);
    part(g, C(0.03, 0.46), steel, 0, -0.035, -0.4, [X, 0, 0]); part(g, B(0.09, 0.07, 0.2), wood, 0, -0.04, -0.34); // pump
    part(g, B(0.07, 0.14, 0.26), wood, 0, -0.04, 0.3, [0.12, 0, 0]); part(g, B(0.05, 0.14, 0.06), dark, 0, -0.11, 0.09, [-0.3, 0, 0]);
    part(g, B(0.014, 0.03, 0.014), dark, 0, 0.065, -0.84);
    return -0.88;
  },
  sniper(g) {
    part(g, B(0.065, 0.09, 0.56), olive, 0, 0, 0); part(g, C(0.016, 0.8), dark, 0, 0.01, -0.68, [X, 0, 0]); part(g, C(0.026, 0.09), dark, 0, 0.01, -1.1, [X, 0, 0]);
    part(g, C(0.034, 0.34), steel, 0, 0.1, -0.02, [X, 0, 0]); part(g, C(0.045, 0.06), steel, 0, 0.1, -0.2, [X, 0, 0]); part(g, C(0.04, 0.05), glass, 0, 0.1, -0.235, [X, 0, 0]);
    part(g, B(0.03, 0.05, 0.03), dark, 0, 0.05, -0.1); part(g, B(0.065, 0.16, 0.34), wood, 0, -0.03, 0.42, [0.1, 0, 0]);
    part(g, B(0.05, 0.14, 0.05), dark, 0, -0.1, 0.16, [-0.3, 0, 0]); part(g, B(0.05, 0.05, 0.14), dark, 0.04, 0.03, 0.08);
    return -1.15;
  },
  pistol(g) {
    part(g, B(0.05, 0.065, 0.24), steel, 0, 0.02, -0.04); part(g, B(0.045, 0.1, 0.1), dark, 0, 0.0, 0.0);
    part(g, B(0.05, 0.16, 0.07), dark, 0, -0.1, 0.07, [-0.25, 0, 0]); part(g, B(0.02, 0.025, 0.02), dark, 0, 0.065, 0.06); part(g, B(0.014, 0.02, 0.014), dark, 0, 0.065, -0.15);
    return -0.17;
  },
};

export function makeViewModel() {
  const root = new THREE.Group(), guns = {}, flash = new THREE.Group();
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffa23c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 6), flashMat); cone.rotation.x = -X; cone.position.z = -0.14;
  const cone2 = cone.clone(); cone2.rotation.z = X; flash.add(cone, cone2); flash.visible = false; flash.scale.setScalar(0.4);
  const light = new THREE.PointLight(0xffc070, 0, 2); flash.add(light);
  for (const id of Object.keys(BUILD)) {
    const g = new THREE.Group(); g.userData.muzzleZ = BUILD[id](g);
    // hands/sleeves so it doesn't float
    part(g, B(0.08, 0.08, 0.2), skin, 0.0, -0.1, -0.12); part(g, B(0.11, 0.11, 0.5), sleeve, 0.06, -0.2, 0.3, [0.2, -0.1, 0]);
    g.visible = false; root.add(g); guns[id] = g;
  }
  root.add(flash);
  const st = { cur: null, kick: 0, ads: 0, bob: 0, reload: 0, swap: 0 };
  return {
    root, guns, flash,
    // p: game.player, w: weapon def; flashT > 0 while the muzzle flash shows
    update(p, w, dt, flashT) {
      if (st.cur !== w.id) { if (st.cur) guns[st.cur].visible = false; st.cur = w.id; guns[w.id].visible = true; }
      const g = guns[w.id];
      st.ads += ((p.ads ? 1 : 0) - st.ads) * Math.min(1, dt * 12);
      st.kick += (p.recoil - st.kick) * Math.min(1, dt * 30);
      st.bob = p.walk; const moving = p.moving ? (p.sprint ? 1.6 : 1) : 0, a = 1 - st.ads * 0.85;
      const rl = p.reloadT > 0 ? Math.sin((1 - p.reloadT / w.reload) * Math.PI) : 0; // 0 -> 1 -> 0 over the reload
      const sw = p.swapT > 0 ? Math.sin((p.swapT / w.swapTime) * Math.PI / 2) : 0; // gun rises from below
      const sprintTilt = p.sprint ? 0.35 : 0;
      g.position.set(
        (0.2 - 0.2 * st.ads) + Math.sin(st.bob * 0.5) * 0.012 * moving * a,
        (-0.19 + 0.06 * st.ads) + Math.abs(Math.cos(st.bob * 0.5)) * 0.014 * moving * a - rl * 0.16 - sw * 0.3 - (p.sprint ? 0.04 : 0),
        -0.4 + (w.id === 'sniper' ? 0.1 : 0) * st.ads + st.kick * 0.06);
      g.rotation.set(st.kick * 0.05 + rl * 0.9 + sw * 0.6 - sprintTilt * 0.3, -sprintTilt * 0.6 + rl * 0.3, rl * -0.5 + Math.sin(st.bob * 0.5) * 0.01 * moving);
      flash.visible = flashT > 0 && !(w.id === 'sniper' && st.ads > 0.5);
      if (flash.visible) { flash.position.copy(g.position).add(new THREE.Vector3(0, 0.02, g.userData.muzzleZ)); flash.rotation.z = Math.random() * 6; light.intensity = 3; }
      root.visible = !(w.id === 'sniper' && st.ads > 0.9); // scope overlay takes over
    },
  };
}
