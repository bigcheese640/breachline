// Round/match flow, player rules, shooting. Pure logic: the UI/render read this object and drain `events`.
import { mulberry32 } from './rng.js';
import { World, EYE, PLAYER_R, BOT_R } from './world.js';
import { WEAPONS, MAIN_GUNS, SIDEARMS, falloff } from './weapons.js';
import { DIFF_IDS, makeBot, botUpdate } from './bot.js';

const TAU = Math.PI * 2, PITCH_MAX = 1.3, HEAD_Y = 1.45, TOP_Y = 1.8, HIT_R = 0.3;
export const KICK = 0.012; // camera pitch (rad) per unit of recoil: the renderer shows it AND shots use it, so the crosshair is where bullets go
const BASE_SPEED = 2.7, SPRINT = 4.1, ADS_SPEED = 1.75, ROUND_END_TIME = 2.7;
export const FIRST_TO = 3, MATCH_LENGTHS = [3, 5, 10]; // FIRST_TO: online and the sim; MATCH_LENGTHS: the menu's choices against the bot

export function newInput() { return { f: 0, s: 0, sprint: false, fire: false, ads: false, reload: false, deploy: false, slot: null }; }

export class Game {
  constructor({ mapDef, difficulty = 'standard', seed = 1 }) {
    this.mapDef = mapDef; this.world = new World(mapDef); this.difficulty = difficulty; this.rng = mulberry32(seed);
    this.firstTo = FIRST_TO; // round wins that take the match (set by the menu for bot matches)
    this.practice = false; // practice mode (set by the menu): endless rounds, the rival does a quarter of the damage
    this.remote = false; this.slot = 0; // online duel (set by netsync.js): `bot` is the friend's avatar and botUpdate is skipped; slot 0 = host (spawn 0), 1 = guest
    this.events = []; this.time = 0; this.input = newInput();
    this.newMatch();
  }
  loadMap(mapDef, difficulty = this.difficulty) { this.mapDef = mapDef; this.world = new World(mapDef); this.newMatch(difficulty); }
  emit(e) { this.events.push(e); }
  toast(text) { this.emit({ type: 'toast', text }); }
  newMatch(difficulty = this.difficulty) {
    this.difficulty = difficulty;
    this.round = 1; this.wins = 0; this.losses = 0; this.roundWon = false;
    this.stats = { shots: 0, hits: 0, headshots: 0, dealt: 0, taken: 0, byGun: {}, longest: 0, rounds: [] }; // byGun: damage dealt per gun id; longest: metres of the best kill; rounds: one row per finished round
    this.lastHit = this.lastHurt = this.roundGun = null;
    this.phase = 'pick'; this.timer = 0; this.player = null; this.bot = null; this.lastFire = false;
    this.makePlayer(MAIN_GUNS[0]);
  }
  makePlayer(mainId, sideId = 'pistol') {
    const s = this.mapDef.spawns[this.slot], mk = id => ({ id, ammo: WEAPONS[id].mag, reserve: WEAPONS[id].reserve });
    this.player = { x: s.x, y: s.y, z: this.world.floorAt(s.x, s.y), yaw: s.yaw, pitch: 0, hp: 100, plates: 3, guns: { main: mk(mainId), pistol: mk(SIDEARMS.includes(sideId) ? sideId : 'pistol') }, // slot key stays 'pistol'; the id is the chosen sidearm
      cur: 'main', fireT: 0, reloadT: 0, swapT: 0, ads: false, recoil: 0, moving: false, sprint: false, movedNow: false, sprintNow: false, walk: 0, spread: 0, burst: 0, bloom: 0 };
  }
  get weapon() { return WEAPONS[this.player.guns[this.player.cur].id]; }
  get gun() { return this.player.guns[this.player.cur]; }
  // Called after the weapon pick (or by the sim): builds the round.
  pick(mainId, friendGun, sideId = 'pistol') { // friendGun only online
    if (this.phase !== 'pick') return;
    this.lastHit = this.lastHurt = null; this.roundGun = mainId;
    this.world.reset(); this.makePlayer(mainId, this.remote ? 'pistol' : sideId); // online keeps the pistol: the friend's side only knows your main gun
    const s = this.mapDef.spawns[1 - this.slot], botGun = this.remote ? friendGun : MAIN_GUNS[Math.floor(this.rng() * MAIN_GUNS.length)];
    this.bot = this.remote ? { x: s.x, y: s.y, z: 0, yaw: s.yaw, hp: 100, wid: botGun, cur: 'main', hit: 0, flash: 0, reveal: 0, inView: false } : makeBot(s, botGun, this.difficulty, this.rng); this.bot.z = this.world.floorAt(s.x, s.y);
    this.phase = 'live'; this.timer = 0; this.lastFire = false;
    this.emit({ type: 'roundStart', round: this.round, botGun });
    this.toast(this.practice ? 'PRACTICE · ROUND ' + this.round : 'ROUND ' + this.round + ' / FIRST TO ' + this.firstTo);
  }
  finishRound(won) {
    if (this.phase !== 'live') return;
    this.phase = 'roundEnd'; this.roundWon = won; this.timer = ROUND_END_TIME;
    won ? this.wins++ : this.losses++;
    const k = (won ? this.lastHit : this.lastHurt) || {}, st = this.stats; // k = who killed whom: gun, head (player's kills and online hits only), dist in metres
    if (won && k.dist > st.longest) st.longest = k.dist;
    const row = { round: this.round, won, gun: this.roundGun, killGun: k.gun || null, head: !!k.head, dist: k.dist || 0 };
    st.rounds.push(row);
    this.emit({ type: 'roundEnd', won, killGun: row.killGun, head: row.head, dist: row.dist, main: this.player.guns.main.id, kill: this.gun.id }); // main/kill: which guns get the win (skins)
  }
  get won() { return this.wins >= this.firstTo; }
  get matchOver() { return !this.practice && (this.won || this.losses >= this.firstTo); }
  get matchPoint() { return !this.practice && (this.wins === this.firstTo - 1 || this.losses === this.firstTo - 1); }
  get nextDifficulty() { return this.matchOver && this.won && !this.remote ? DIFF_IDS[DIFF_IDS.indexOf(this.difficulty) + 1] : undefined; } // the report offers it; nothing above Elite
  get botRevealed() { return !!this.bot && this.bot.reveal > 0; }

  hurtPlayer(src, amount, head = false) {
    const p = this.player; if (p.hp <= 0) return;
    this.lastHurt = { gun: src.cur === 'pistol' ? 'pistol' : src.wid, head, dist: Math.hypot(src.x - p.x, src.y - p.y) }; // the bot's sidearm is always the pistol
    if (this.practice) amount *= 0.25;
    p.hp = Math.max(0, p.hp - amount); this.stats.taken += amount;
    this.emit({ type: 'hurt', angle: Math.atan2(src.y - p.y, src.x - p.x), amount });
  }
  update(dt, input = this.input) {
    this.time += dt;
    if (this.phase === 'roundEnd') {
      this.timer -= dt;
      if (this.timer <= 0) { if (this.matchOver) { this.phase = 'matchEnd'; this.emit({ type: 'matchEnd', won: this.won }); } else { this.round++; this.phase = 'pick'; } }
      return;
    }
    if (this.phase !== 'live') return;
    this.updatePlayer(dt, input);
    if (this.phase !== 'live') return; // the kill shot ended the round: the dead bot doesn't get a last turn
    if (!this.remote) { botUpdate(this, dt); this.separate(); }
    if (this.player.hp <= 0) this.finishRound(false);
  }
  // Player and bot are solid to each other (only when standing at about the same height).
  separate() {
    const p = this.player, b = this.bot, min = PLAYER_R + BOT_R;
    if (b.hp <= 0 || Math.abs(p.z - b.z) > 1) return;
    const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy);
    if (d >= min) return;
    const nx = d > 1e-4 ? dx / d : 1, ny = d > 1e-4 ? dy / d : 0, h = (min - d) / 2;
    const a = this.nudge(p, -nx * h, -ny * h, PLAYER_R), c = this.nudge(b, nx * h, ny * h, BOT_R);
    if (!a) this.nudge(b, nx * h, ny * h, BOT_R); // if one is against a wall the other takes the whole push
    if (!c) this.nudge(p, -nx * h, -ny * h, PLAYER_R);
  }
  nudge(e, sx, sy, r) {
    const W = this.world;
    if (!W.blocked(e.x + sx, e.y + sy, r, e.z)) { e.x += sx; e.y += sy; return true; }
    if (!W.blocked(e.x + sx, e.y, r, e.z)) { e.x += sx; return true; }
    if (!W.blocked(e.x, e.y + sy, r, e.z)) { e.y += sy; return true; }
    return false;
  }
  updatePlayer(dt, inp) {
    const p = this.player, st = this.stats;
    p.fireT = Math.max(-dt, p.fireT - dt); p.swapT = Math.max(0, p.swapT - dt); p.recoil = Math.max(0, p.recoil - dt * 5); p.bloom = Math.max(0, p.bloom - dt * 0.06);
    if (inp.slot) { this.switchTo(inp.slot); inp.slot = null; }
    if (inp.reload) { this.startReload(); inp.reload = false; }
    if (inp.deploy) { this.deploy(); inp.deploy = false; }
    if (p.reloadT > 0) {
      p.reloadT -= dt;
      if (p.reloadT <= 0) { const g = this.gun, w = this.weapon, n = Math.min(w.mag - g.ammo, g.reserve); g.ammo += n; g.reserve -= n; p.reloadT = 0; this.emit({ type: 'reloaded' }); }
    }
    const w = this.weapon;
    let f = inp.f, s = inp.s; const n = Math.hypot(f, s);
    p.ads = !!inp.ads && p.swapT === 0 && !(n > 0 && inp.sprint);
    const speed = (p.ads ? ADS_SPEED : inp.sprint ? SPRINT : BASE_SPEED) * w.moveMult;
    p.moving = n > 0; p.sprint = n > 0 && inp.sprint && !p.ads;
    const x0 = p.x, y0 = p.y;
    if (n) {
      this.world.step(p, (Math.cos(p.yaw) * f - Math.sin(p.yaw) * s) * speed * dt / n, (Math.sin(p.yaw) * f + Math.cos(p.yaw) * s) * speed * dt / n, PLAYER_R);
      p.walk += dt * speed * 5;
    }
    this.world.settle(p, dt);
    p.movedNow = n > 0 && Math.hypot(p.x - x0, p.y - y0) > 0.5 * speed * dt; p.sprintNow = p.movedNow && p.sprint; // really moved (not just pushing into a wall): bot accuracy penalty uses this
    p.spread = (p.ads ? w.spreadAds : w.spreadHip) * (1 + (p.moving ? 0.5 : 0) * (p.ads ? 0.3 : 1) + (p.sprint ? 0.5 : 0)) + p.recoil * 0.012 + p.bloom; // bloom: LMG spread that builds while holding fire
    const trigger = (inp.fire && (w.auto || !this.lastFire)) || p.burst > 0; // a started burst finishes by itself
    this.lastFire = inp.fire;
    if (trigger && p.fireT <= 0 && p.reloadT === 0 && p.swapT === 0) this.shoot();
  }
  switchTo(slot) {
    const p = this.player, to = slot === 'toggle' ? (p.cur === 'main' ? 'pistol' : 'main') : slot;
    if (to === p.cur || !p.guns[to]) return;
    p.cur = to; p.reloadT = 0; p.burst = 0; p.swapT = this.weapon.swapTime; p.fireT = 0;
    this.emit({ type: 'swap', id: this.weapon.id });
  }
  startReload() {
    const p = this.player, g = this.gun, w = this.weapon;
    if (p.reloadT || p.swapT || g.ammo >= w.mag || !g.reserve) return;
    p.reloadT = w.reload; p.burst = 0; this.emit({ type: 'reload' }); this.toast('RELOADING');
  }
  deploy() {
    const p = this.player, W = this.world, x = Math.floor(p.x + Math.cos(p.yaw) * 1.25), y = Math.floor(p.y + Math.sin(p.yaw) * 1.25);
    if (p.plates < 1) return this.toast('NO COVER LEFT');
    const b = this.bot, overlaps = (c, r) => Math.hypot(c.x - Math.max(x, Math.min(c.x, x + 1)), c.y - Math.max(y, Math.min(c.y, y + 1))) < r; // body circle touches the cell
    if (!W.isOpen(x, y) || overlaps(p, PLAYER_R) || (b && overlaps(b, BOT_R)) || Math.abs(W.floorAt(x + 0.5, y + 0.5) - p.z) > 0.35) return this.toast('CLEAR SPACE AHEAD REQUIRED');
    W.deployCover(x, y); p.plates--; this.emit({ type: 'deployed', x, y }); this.toast('COVER DEPLOYED');
  }
  shoot() {
    const p = this.player, g = this.gun, w = this.weapon, st = this.stats, W = this.world;
    if (!g.ammo) return this.startReload();
    const kick = p.recoil * KICK; // aim with the kick the camera is showing right now (before this shot adds more)
    g.ammo--; st.shots++; if (w.burst) p.burst = p.burst > 0 ? p.burst - 1 : w.burst - 1; // burst guns: short gap between rounds, the full delay after the last
    p.fireT += w.burst && p.burst > 0 ? w.burstGap : w.fireDelay; p.recoil = Math.min(1.5, p.recoil + w.recoil); p.bloom = Math.min(w.bloomMax || 0, p.bloom + (w.bloom || 0));
    const ox = p.x, oy = p.y, oz = p.z + EYE;
    this.emit({ type: 'shot', id: w.id });
    let hit = false, head = false, dealt = 0, killed = false, claim = 0, hitT = 0;
    const spread = p.spread;
    for (let k = 0; k < w.pellets; k++) {
      const yaw = p.yaw + (this.rng() - 0.5) * spread, pitch = p.pitch + kick + (this.rng() - 0.5) * spread, cp = Math.cos(pitch);
      const dx = Math.cos(yaw) * cp, dy = Math.sin(yaw) * cp, dz = Math.sin(pitch);
      const wall = W.march(ox, oy, oz, dx, dy, dz, 60), b = this.bot;
      const th = b && b.hp > 0 ? this.rayBot(ox, oy, oz, dx, dy, dz, wall.t, b) : null;
      if (th) {
        const dmg = w.damage * falloff(w, th.t) * (th.head ? w.headMult : 1), d = Math.min(dmg, Math.max(0, b.hp));
        hit = true; head = head || th.head; dealt += d; claim += dmg; b.hp -= dmg; b.hit = 0.15; b.reveal = 1.5; hitT = th.t;
        this.emit({ type: 'impact', kind: 'bot', x: ox + dx * th.t, y: oy + dy * th.t, z: oz + dz * th.t });
        if (b.hp <= 0) killed = true;
      } else {
        const t = wall.t, pt = { type: 'impact', kind: wall.kind, x: ox + dx * t, y: oy + dy * t, z: oz + dz * t, from: [ox, oy, oz] };
        this.emit(pt);
        if (wall.kind === 'solid' && W.isCover(wall.i % W.W, (wall.i / W.W) | 0)) {
          const cd = w.damage * falloff(w, t), broke = W.damageCover(wall.i, cd);
          this.emit({ type: 'coverHit', i: wall.i, broke, by: 'player', dmg: cd });
          if (broke) this.toast('COVER BREACHED');
        }
      }
    }
    if (hit) { this.lastHit = { gun: w.id, head, dist: Math.round(hitT * 10) / 10 }; st.byGun[w.id] = (st.byGun[w.id] || 0) + dealt; st.hits++; st.dealt += dealt; if (head) st.headshots++; this.emit({ type: 'hit', head, kill: killed }); if (this.remote) this.emit({ type: 'claim', dmg: claim, head }); } // online: the friend applies the damage to itself (netsync)
    if (killed && !this.remote) this.finishRound(true); // online: the friend sends `died`
  }
  // Ray vs bot cylinder (feet..1.45 body, 1.45..1.8 head). Returns {t, head} or null.
  rayBot(ox, oy, oz, dx, dy, dz, tmax, b) {
    const fx = ox - b.x, fy = oy - b.y, a = dx * dx + dy * dy;
    let t1, t2;
    if (a < 1e-9) { if (fx * fx + fy * fy > HIT_R * HIT_R) return null; t1 = 0; t2 = tmax; }
    else {
      const bb = fx * dx + fy * dy, c = fx * fx + fy * fy - HIT_R * HIT_R, disc = bb * bb - a * c;
      if (disc < 0) return null;
      const sq = Math.sqrt(disc); t1 = (-bb - sq) / a; t2 = (-bb + sq) / a;
    }
    t1 = Math.max(0, t1); t2 = Math.min(tmax, t2);
    if (t1 > t2) return null;
    const lo = b.z, hi = b.z + TOP_Y, z1 = oz + dz * t1, z2 = oz + dz * t2;
    if ((z1 < lo && z2 < lo) || (z1 > hi && z2 > hi)) return null;
    let t = t1;
    if (z1 > hi) t = t1 + (t2 - t1) * (z1 - hi) / (z1 - z2); else if (z1 < lo) t = t1 + (t2 - t1) * (lo - z1) / (z2 - z1);
    return { t, head: oz + dz * t - b.z >= HEAD_Y };
  }
}
