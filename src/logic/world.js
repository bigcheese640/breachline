// Grid world: floor heights, solid heights, ramps, collision, 3D ray march, BFS. No three.js, no DOM.
// Map format is documented in docs/build-notes.md.
export const STEP_UP = 0.35, EYE = 1.6, MAX_DROP = 1.25, PLAYER_R = 0.19, BOT_R = 0.3; // BOT_R matches the bot's hit radius and its model's width (see botmodel.js)
const DEF_LEGEND = {
  '#': { kind: 'wall', solid: 3 },
  '.': { kind: 'floor', solid: 0 },
  b: { kind: 'cover', solid: 2, hp: 65 },
  s: { kind: 'sheet', solid: 3 },
  d: { kind: 'drum', solid: 2.2 },
};
const DIRS = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] };
const NEG = { m: -0.5, n: -1 }; // floor chars for trenches (m = -0.5, n = -1.0)
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class World {
  constructor(def) {
    this.def = def;
    this.legend = { ...DEF_LEGEND, ...(def.legend || {}) };
    this.H = def.rows.length;
    this.W = def.rows[0].length;
    const n = this.W * this.H;
    this.ch = new Array(n);
    this.solid = new Float32Array(n);
    this.hp = new Float32Array(n);
    this.base = new Float32Array(n);
    this.ramp = new Array(n).fill(null);
    const rampChar = [];
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) {
      const c = def.floors?.[y]?.[x] ?? '0', i = y * this.W + x;
      if (DIRS[c]) rampChar[i] = c; else this.base[i] = NEG[c] ?? (+c || 0) * 0.5;
    }
    for (let i = 0; i < n; i++) if (rampChar[i]) { // resolve each ramp chain: low end, high end, length
      const c = rampChar[i], [dx, dy] = DIRS[c], x = i % this.W, y = (i / this.W) | 0;
      let sx = x, sy = y, ex = x, ey = y;
      while (rampChar[(sy - dy) * this.W + (sx - dx)] === c && this.inb(sx - dx, sy - dy)) { sx -= dx; sy -= dy; }
      while (rampChar[(ey + dy) * this.W + (ex + dx)] === c && this.inb(ex + dx, ey + dy)) { ex += dx; ey += dy; }
      const lo = this.inb(sx - dx, sy - dy) ? this.base[(sy - dy) * this.W + sx - dx] : 0;
      const hi = this.inb(ex + dx, ey + dy) ? this.base[(ey + dy) * this.W + ex + dx] : 0;
      this.ramp[i] = { dx, dy, lo, hi, len: Math.abs(ex - sx) + Math.abs(ey - sy) + 1, lx: sx + (dx < 0 ? 1 : 0), ly: sy + (dy < 0 ? 1 : 0) };
    }
    this.ver = 0; // bumped whenever a cell changes (the minimap redraws on it)
    this.reset();
  }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.W && y < this.H; }
  reset() { // fresh round: cover restored, deployed cover removed
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) this.setChar(y * this.W + x, this.def.rows[y][x]);
  }
  setChar(i, c) {
    const l = this.legend[c] || DEF_LEGEND['#'];
    this.ch[i] = c; this.solid[i] = l.solid; this.hp[i] = l.hp || 0; this.ver++;
  }
  floorCell(i, x, y) { // floor height of cell i evaluated at (x,y); continuous across cell edges
    const r = this.ramp[i];
    if (!r) return this.base[i];
    const t = Math.min(1, Math.max(0, ((x - r.lx) * r.dx + (y - r.ly) * r.dy) / r.len));
    return r.lo + (r.hi - r.lo) * t;
  }
  floorAt(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    return this.inb(ix, iy) ? this.floorCell(iy * this.W + ix, x, y) : 0;
  }
  isCover(ix, iy) { return this.inb(ix, iy) && this.legend[this.ch[iy * this.W + ix]].kind === 'cover'; }
  isOpen(ix, iy) { return this.inb(ix, iy) && this.solid[iy * this.W + ix] === 0; }
  blocked(x, y, r, z) {
    for (let k = 0; k < 4; k++) {
      const cx = x + (k & 1 ? r : -r), cy = y + (k & 2 ? r : -r), ix = Math.floor(cx), iy = Math.floor(cy);
      if (!this.inb(ix, iy)) return true;
      const i = iy * this.W + ix;
      if (this.solid[i] > 0 || this.floorCell(i, cx, cy) > z + STEP_UP) return true;
    }
    return false;
  }
  step(e, dx, dy, r) { // axis-separated slide; sets e.z afterwards via settle()
    if (!this.blocked(e.x + dx, e.y, r, e.z)) e.x += dx;
    if (!this.blocked(e.x, e.y + dy, r, e.z)) e.y += dy;
  }
  lowestZ(x, y) { // lowest height a body at (x,y) can rest at: its own floor, but never below what its corners overlap (or it would be inside a ramp)
    let low = this.floorAt(x, y);
    for (let k = 0; k < 4; k++) {
      const cx = x + (k & 1 ? 0.19 : -0.19), cy = y + (k & 2 ? 0.19 : -0.19);
      if (this.inb(Math.floor(cx), Math.floor(cy))) low = Math.max(low, this.floorAt(cx, cy) - STEP_UP * 0.9);
    }
    return low;
  }
  settle(e, dt) { // walk up ramps instantly, fall down at a fixed speed (but never below lowestZ)
    const f = this.floorAt(e.x, e.y);
    e.z = f >= e.z ? f : Math.max(this.lowestZ(e.x, e.y), e.z - 8 * dt);
  }
  // 3D ray march in 0.05 steps against floor + solid heights. kind: 'solid' | 'floor' | 'wall'(edge of map) | null (clear)
  march(ox, oy, oz, dx, dy, dz, max) {
    for (let t = 0.05; t <= max; t += 0.05) {
      const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t, ix = Math.floor(x), iy = Math.floor(y);
      if (!this.inb(ix, iy)) return { t, i: -1, kind: 'wall' };
      const i = iy * this.W + ix, f = this.ramp[i] ? this.floorCell(i, x, y) : this.base[i];
      if (z < f) return { t, i, kind: 'floor' };
      if (z < f + this.solid[i]) return { t, i, kind: 'solid' };
    }
    return { t: max, i: -1, kind: null };
  }
  los(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz);
    return this.march(ax, ay, az, dx / d, dy / d, dz / d, d - 0.12).kind === null;
  }
  walkLine(ax, ay, bx, by, r, z) { // can a body of radius r walk straight from a to b?
    const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.15);
    for (let k = 1; k <= n; k++) {
      const t = k / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      if (this.blocked(x, y, r, this.lowestZ(ax + (bx - ax) * (k - 1) / n, ay + (by - ay) * (k - 1) / n))) return false; // z the body would really have there (a side entry onto a descending ramp keeps it high)
    }
    return true;
  }
  damageCover(i, amt) { // returns true if it broke
    if (this.legend[this.ch[i]].kind !== 'cover') return false;
    this.hp[i] -= amt;
    if (this.hp[i] <= 0) { this.setChar(i, '.'); return true; }
    return false;
  }
  deployCover(ix, iy, hp = 85) {
    const i = iy * this.W + ix; this.setChar(i, 'b'); this.hp[i] = hp;
  }
  // Can you walk from cell a to adjacent cell b? Compares both floors at the shared edge; drops up to MAX_DROP are fine.
  edgeOk(ax, ay, bx, by, coverOk, r = PLAYER_R) {
    if (!this.inb(bx, by)) return false;
    const j = by * this.W + bx;
    if (this.solid[j] > 0 && !(coverOk && this.isCover(bx, by))) return false;
    const ex = (ax + bx) / 2 + 0.5, ey = (ay + by) / 2 + 0.5, i = ay * this.W + ax;
    // Check where the two sides of a body centred on the edge would stand (centre +- radius): a ramp entered from its side is higher under the uphill side.
    for (const o of [0.5 - r, 0.5 + r]) {
      const x = ax === bx ? ax + o : ex, y = ay === by ? ay + o : ey, fa = this.floorCell(i, x, y), fb = this.floorCell(j, x, y);
      if (fb - fa > STEP_UP || fa - fb > MAX_DROP) return false;
    }
    return true;
  }
  // BFS. Returns { first: [cx,cy] centre of the first cell to walk to, len } or null. Tries open cells first, then through cover.
  path(sx, sy, tx, ty, rad = PLAYER_R) { // rad = body radius of whoever walks it (the bot passes BOT_R)
    for (const coverOk of [false, true]) {
      const r = this._bfs(Math.floor(sx), Math.floor(sy), Math.floor(tx), Math.floor(ty), coverOk, rad);
      if (r) return { ...r, viaCover: coverOk };
    }
    return null;
  }
  _bfs(x0, y0, x1, y1, coverOk, rad = PLAYER_R) {
    if (x0 === x1 && y0 === y1) return { first: [x1 + 0.5, y1 + 0.5], len: 0 };
    const W = this.W, prev = new Int32Array(W * this.H).fill(-1), q = [y0 * W + x0];
    prev[q[0]] = q[0];
    for (let h = 0; h < q.length; h++) {
      const c = q[h], cx = c % W, cy = (c / W) | 0;
      for (const [ox, oy] of N4) {
        const nx = cx + ox, ny = cy + oy;
        if (!this.edgeOk(cx, cy, nx, ny, coverOk, rad)) continue;
        const j = ny * W + nx;
        if (prev[j] >= 0) continue;
        prev[j] = c; q.push(j);
        if (nx === x1 && ny === y1) {
          let k = j, len = 0;
          while (prev[k] !== y0 * W + x0) { k = prev[k]; len++; }
          return { first: [(k % W) + 0.5, ((k / W) | 0) + 0.5], len: len + 1, nextIsCover: this.isCover(k % W, (k / W) | 0) };
        }
      }
    }
    return null;
  }
}
