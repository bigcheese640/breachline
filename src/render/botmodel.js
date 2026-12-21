import * as THREE from 'three';
// Low-poly soldier. Faces local +X. Origin at the feet. Total height 1.8 (head box 1.45-1.8 matches the hitbox).
export function makeBotModel() {
  const g = new THREE.Group(), mats = [];
  const M = (color) => { const m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, emissive: 0x000000 }); mats.push(m); return m; };
  const box = (w, h, d, m, x, y, z, parent = g) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); parent.add(b); return b; };
  const cloth = M(0x8a3b30), dark = M(0x2d3235), skin = M(0xd9a679), vest = M(0x4b5358), metal = M(0x1d2124);
  const legL = new THREE.Group(), legR = new THREE.Group(); legL.position.set(0, 0.78, -0.12); legR.position.set(0, 0.78, 0.12);
  box(0.2, 0.78, 0.2, dark, 0, -0.39, 0, legL); box(0.24, 0.1, 0.24, metal, 0.04, -0.74, 0, legL);
  box(0.2, 0.78, 0.2, dark, 0, -0.39, 0, legR); box(0.24, 0.1, 0.24, metal, 0.04, -0.74, 0, legR);
  g.add(legL, legR);
  box(0.34, 0.62, 0.4, cloth, 0, 1.1, 0); box(0.38, 0.4, 0.44, vest, 0.02, 1.15, 0); // torso + vest
  box(0.32, 0.32, 0.32, skin, 0.02, 1.62, 0); box(0.36, 0.14, 0.36, dark, 0.02, 1.76, 0); // head + helmet
  box(0.34, 0.09, 0.06, metal, 0.18, 1.66, 0); // visor
  const gun = new THREE.Group(); gun.position.set(0.2, 1.18, 0.0); g.add(gun);
  // everything stays inside the bot's collision radius (0.3) sideways; the gun is short so it only pokes ~0.3 past the body
  box(0.46, 0.12, 0.1, metal, 0.2, 0, 0, gun); box(0.12, 0.2, 0.08, metal, 0.08, -0.12, 0, gun);
  box(0.16, 0.14, 0.1, dark, -0.08, 0, 0, gun);
  box(0.26, 0.11, 0.11, cloth, 0.12, -0.04, -0.16); box(0.26, 0.11, 0.11, cloth, 0.2, -0.04, 0.16); // arms toward the gun
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const flash = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 6), flashMat); flash.rotation.z = -Math.PI / 2; flash.position.set(0.62, 0, 0); flash.visible = false; gun.add(flash);
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); // fake shadow: the real shadow map is static
  blob.rotation.x = -Math.PI / 2; blob.renderOrder = 1; blob.visible = false;
  return {
    group: g, blob, flash, gunWorld: new THREE.Vector3(),
    update(bot, moved, dt, t) {
      g.visible = true;
      // walk cycle driven by distance moved
      this.phase = (this.phase || 0) + moved * 5;
      const sw = bot.hp > 0 ? Math.sin(this.phase) * Math.min(1, moved / (dt * 1.5 || 1)) * 0.7 : 0;
      legL.rotation.z = sw; legR.rotation.z = -sw;
      // dying: topple backwards
      this.fall = bot.hp > 0 ? 0 : Math.min(1, (this.fall || 0) + dt * 3.5);
      g.rotation.z = this.fall * -1.5; g.position.y += this.fall * 0.25; // renderer set y to the bot's floor height this frame
      const f = bot.hit > 0 ? 1 : 0; if (f !== this.lastF) { this.lastF = f; for (const m of mats) m.emissive.setRGB(f * 0.9, f * 0.1, f * 0.1); }
      flash.visible = bot.flash > 0; if (flash.visible) flash.rotation.x = Math.random() * 6;
    },
    gunPos() { return gun.getWorldPosition(this.gunWorld); },
  };
}
