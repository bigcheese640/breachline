import * as THREE from 'three';
// Short-lived tracers and impact sparks. Everything is pooled: meshes are created once, shared geometry + one shared material per colour,
// and fading is done by shrinking the mesh (no per-effect material, no allocation while shooting).
const cube = new THREE.BoxGeometry(1, 1, 1), TRACERS = 48, SPARKS = 192;
export class Fx {
  constructor(scene) {
    this.scene = scene; this.mats = new Map(); this.items = []; this.tN = 0; this.sN = 0;
    const mk = (n, m) => Array.from({ length: n }, () => { const o = new THREE.Mesh(cube, m); o.visible = false; o.frustumCulled = false; scene.add(o); return { mesh: o, life: 0, max: 1, w: 0, vx: 0, vy: 0, vz: 0, spark: false }; });
    for (const c of [0xffe7a8, 0xff8a5a]) this.mat(c, true); for (const c of [0xff4a3a, 0xcbbf9d, 0xffd9a0]) this.mat(c, false); // every colour used in the game exists before the first shot
    this.tPool = mk(TRACERS, this.mat(0xffe7a8, true)); this.sPool = mk(SPARKS, this.mat(0xffd9a0, false));
  }
  mat(color, additive) { // shared per colour (and kind)
    const k = color + (additive ? 'a' : 's');
    let m = this.mats.get(k); if (!m) { m = new THREE.MeshBasicMaterial(additive ? { color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true } : { color }); this.mats.set(k, m); }
    return m;
  }
  take(pool, n) { const it = pool[n % pool.length]; return it; } // oldest one is recycled when the pool is full
  tracer(a, b, color = 0xffe7a8, width = 0.012, life = 0.07) {
    const len = a.distanceTo(b); if (len < 0.2) return;
    const it = this.take(this.tPool, this.tN++), m = it.mesh;
    m.material = this.mat(color, true); m.visible = true;
    m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(width, width, len); m.lookAt(b);
    it.life = it.max = life; it.w = width; it.spark = false; if (!it.on) { it.on = true; this.items.push(it); }
  }
  sparks(p, color = 0xffd9a0, n = 5, speed = 3) {
    for (let k = 0; k < n; k++) {
      const it = this.take(this.sPool, this.sN++), m = it.mesh;
      m.material = this.mat(color, false); m.visible = true; it.w = 0.035 + Math.random() * 0.03; m.scale.setScalar(it.w); m.position.copy(p);
      it.vx = (Math.random() - 0.5) * speed; it.vy = Math.random() * speed * 0.8; it.vz = (Math.random() - 0.5) * speed;
      it.life = it.max = 0.3 + Math.random() * 0.15; it.spark = true; if (!it.on) { it.on = true; this.items.push(it); }
    }
  }
  off(it, k) { it.mesh.visible = false; it.on = false; this.items[k] = this.items[this.items.length - 1]; this.items.pop(); }
  update(dt) {
    for (let k = this.items.length - 1; k >= 0; k--) {
      const it = this.items[k], m = it.mesh; it.life -= dt;
      if (it.life <= 0) { this.off(it, k); continue; }
      const t = it.life / it.max;
      if (it.spark) { it.vy -= 9 * dt; m.position.x += it.vx * dt; m.position.y += it.vy * dt; m.position.z += it.vz * dt; m.scale.setScalar(it.w * Math.min(1, t * 2)); }
      else m.scale.x = m.scale.y = it.w * t;
    }
  }
  clear() { for (let k = this.items.length - 1; k >= 0; k--) this.off(this.items[k], k); }
  // Shaders/buffers are only prepared for visible meshes, so the pre-warm turns every pooled mesh on for one render.
  setAllVisible(on) { for (const it of [...this.tPool, ...this.sPool]) it.mesh.visible = on ? true : it.on; }
}
