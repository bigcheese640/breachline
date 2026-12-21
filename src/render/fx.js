import * as THREE from 'three';
// Short-lived tracers and impact sparks.
const cube = new THREE.BoxGeometry(1, 1, 1), beam = new THREE.BoxGeometry(1, 1, 1);
export class Fx {
  constructor(scene) { this.scene = scene; this.items = []; }
  add(mesh, life, update) { this.scene.add(mesh); this.items.push({ mesh, life, max: life, update }); }
  tracer(a, b, color = 0xffe7a8, width = 0.012, life = 0.07) {
    const len = a.distanceTo(b); if (len < 0.2) return;
    const m = new THREE.Mesh(beam, new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(width, width, len); m.lookAt(b);
    this.add(m, life, (it, t) => { it.mesh.material.opacity = t; });
  }
  sparks(p, color = 0xffd9a0, n = 5, speed = 3) {
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(cube, new THREE.MeshBasicMaterial({ color, transparent: true })); m.scale.setScalar(0.035 + Math.random() * 0.03); m.position.copy(p);
      const v = new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.8, (Math.random() - 0.5) * speed);
      this.add(m, 0.3 + Math.random() * 0.15, (it, t, dt) => { v.y -= 9 * dt; it.mesh.position.addScaledVector(v, dt); it.mesh.material.opacity = Math.min(1, t * 2); });
    }
  }
  update(dt) {
    for (let k = this.items.length - 1; k >= 0; k--) {
      const it = this.items[k]; it.life -= dt; it.update?.(it, Math.max(0, it.life / it.max), dt);
      if (it.life <= 0) { this.scene.remove(it.mesh); it.mesh.material.dispose(); this.items.splice(k, 1); }
    }
  }
  clear() { for (const it of this.items) { this.scene.remove(it.mesh); it.mesh.material.dispose(); } this.items.length = 0; }
}
