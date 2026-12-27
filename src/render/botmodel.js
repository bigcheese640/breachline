import * as THREE from 'three';
import { gunModel } from './viewmodel.js';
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
  // the bot's real guns: the same models as the first-person ones (they face -Z, so turn them to +X), half size, rear end at the shoulder (the pistol out in the hands, or the chest would hide it); muzzle x per gun for the flash
  const guns = {};
  for (const id of ['rifle', 'smg', 'shotgun', 'sniper', 'burst', 'marksman', 'lmg', 'pistol']) {
    const m = gunModel(id), h = new THREE.Group(); h.add(m); m.rotation.y = -Math.PI / 2; h.scale.setScalar(0.5);
    const bb = new THREE.Box3().setFromObject(h); h.position.x = (id === 'pistol' ? 0.08 : -0.12) - bb.min.x; h.userData.muzzle = bb.max.x + h.position.x - 0.03; h.visible = false; gun.add(h); guns[id] = h;
  }
  box(0.26, 0.11, 0.11, cloth, 0.07, -0.05, -0.1, gun).rotation.y = -0.55; box(0.22, 0.11, 0.11, cloth, 0.03, -0.05, 0.1, gun).rotation.y = 0.65; // arms: from the shoulders in to the gun, and they tip up with it
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const flash = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 6), flashMat); flash.rotation.z = -Math.PI / 2; flash.position.set(0.5, 0, 0); flash.visible = false; gun.add(flash);
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); // fake shadow: the real shadow map is static
  blob.rotation.x = -Math.PI / 2; blob.renderOrder = 1; blob.visible = false;
  return {
    group: g, blob, flash, gunWorld: new THREE.Vector3(),
    update(bot, moved, dt, free = 9) { // free = open distance in front of the bot at gun height
      g.visible = true;
      // walk cycle driven by distance moved
      this.phase = (this.phase || 0) + moved * 5;
      const sw = bot.hp > 0 ? Math.sin(this.phase) * Math.min(1, moved / (dt * 1.5 || 1)) * 0.7 : 0;
      legL.rotation.z = sw; legR.rotation.z = -sw;
      // dying: topple forwards
      this.fall = bot.hp > 0 ? 0 : Math.min(1, (this.fall || 0) + dt * 3.5);
      g.rotation.z = this.fall * -1.5; g.position.y += this.fall * 0.25; // renderer set y to the bot's floor height this frame
      const f = bot.hit > 0 ? 1 : 0; if (f !== this.lastF) { this.lastF = f; for (const m of mats) m.emissive.setRGB(f * 0.9, f * 0.1, f * 0.1); }
      const gid = bot.cur === 'pistol' ? 'pistol' : bot.wid; if (gid !== this.gid) { if (guns[this.gid]) guns[this.gid].visible = false; this.gid = gid; guns[gid].visible = true; flash.position.x = guns[gid].userData.muzzle; }
      // pressed against a wall: tip the gun up so the barrel stays out of it (shoulder pivot at x 0.2, 0.06 margin)
      const mz = guns[gid].userData.muzzle, tilt = Math.acos(Math.min(1, Math.max(0, (free - 0.26) / mz)));
      this.tilt = (this.tilt || 0) + (Math.min(1.3, tilt) - (this.tilt || 0)) * Math.min(1, dt * 12); gun.rotation.z = this.tilt;
      flash.visible = bot.flash > 0; if (flash.visible) flash.rotation.x = Math.random() * 6;
    },
    gunPos() { return flash.getWorldPosition(this.gunWorld); }, // tracers start at the muzzle
    showAllGuns(v) { for (const id in guns) guns[id].visible = v || id === this.gid; }, // prewarm uploads every gun once
  };
}
