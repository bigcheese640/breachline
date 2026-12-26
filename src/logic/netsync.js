// Online 1v1 sync, pure logic (no DOM, no peerjs: the transport is src/net.js, the Node test uses a fake one).
// Each side simulates only itself and sends its state ~20x/s. The shooter claims hits, the victim applies the damage to itself (trust-based: friends only).
// Everything received is untrusted: parse() whitelists the type, checks every field and clamps the numbers; anything odd returns null and is ignored.
import { WEAPONS, MAIN_GUNS } from './weapons.js';
import { MAPS } from './maps/index.js';
import { EYE, PLAYER_R } from './world.js';
import { FIRST_TO } from './game.js';

export const MAX_BYTES = 400, STATE_HZ = 20, DELAY = 0.1, MAX_PER_S = 150, VERSION = 1;
const angle = a => Math.atan2(Math.sin(a), Math.cos(a)), r2 = v => Math.round(v * 100) / 100;
const num = (v, a, b) => (typeof v === 'number' && v >= a && v <= b ? v : null); // NaN/Infinity/strings fail the range test
const int = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null);
const ok = o => (Object.values(o).some(v => v === null || v === undefined) ? null : o); // any bad field voids the whole message
const maxShot = (w, head) => w.damage * w.pellets * (head ? w.headMult : 1); // most one trigger pull can do

// message types: hello{v,map} pick{gun,round} start{round,w,l} s{x,y,yaw,pitch,hp,cur,ads,mv,n} hit{dmg,head} cover{i,dmg} deploy{x,y} died again restart bye
export function parse(raw, game) {
  if (typeof raw !== 'string' || raw.length > MAX_BYTES) return null;
  let m; try { m = JSON.parse(raw); } catch { return null; }
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
  const W = game.world, t = m.t, bool = v => (typeof v === 'boolean' ? v : null);
  switch (t) {
    case 'hello': return m.v === VERSION && typeof m.map === 'string' && Object.hasOwn(MAPS, m.map) ? { t, map: m.map } : null;
    case 'pick': return ok({ t, gun: MAIN_GUNS.includes(m.gun) ? m.gun : null, round: int(m.round, 1, 99) });
    case 'start': return ok({ t, round: int(m.round, 1, 99), w: int(m.w, 0, FIRST_TO), l: int(m.l, 0, FIRST_TO) });
    case 's': return ok({ t, x: num(m.x, 0, W.W), y: num(m.y, 0, W.H), yaw: num(m.yaw, -1e4, 1e4), pitch: num(m.pitch, -1.5, 1.5), hp: num(m.hp, 0, 100), cur: m.cur === 'main' || m.cur === 'pistol' ? m.cur : null, ads: bool(m.ads), mv: bool(m.mv), n: int(m.n, 0, 1e7) });
    case 'hit': return ok({ t, dmg: num(m.dmg, 0, 1000), head: bool(m.head) });
    case 'cover': return ok({ t, i: int(m.i, 0, W.W * W.H - 1), dmg: num(m.dmg, 0, 1000) });
    case 'deploy': return ok({ t, x: int(m.x, 0, W.W - 1), y: int(m.y, 0, W.H - 1) });
    case 'died': case 'again': case 'restart': case 'bye': return { t };
    default: return null;
  }
}

export class NetSync {
  // send(string) is the transport; hooks: onHello(mapId) onStart() onRestart() onLeave()
  constructor(game, host, send, hooks = {}) {
    Object.assign(this, { game, host, raw: send, hooks, t: 0, acc: 0, snaps: [], me: null, they: null, again: { me: false, they: false }, rate: { t: 0, n: 0 }, lastN: -1 });
    game.remote = true; game.slot = host ? 0 : 1; game.firstTo = FIRST_TO; // online is always first to 3: an older copy of the game on the friend's side ends the match there whatever we send
  }
  send(m) { this.raw(JSON.stringify(m)); }
  hello(map) { this.send({ t: 'hello', v: VERSION, map }); }
  bye() { this.send({ t: 'bye' }); }
  // --- round start: both pick, the host says go (and its score is the truth)
  pickLocal(gun) { this.me = gun; this.send({ t: 'pick', gun, round: this.game.round }); this.tryStart(); }
  tryStart() {
    const g = this.game;
    if (!this.host || !this.me || !this.they || g.phase !== 'pick' || this.they.round !== g.round) return;
    this.send({ t: 'start', round: g.round, w: g.wins, l: g.losses }); this.begin(this.me, this.they.gun);
  }
  begin(mine, theirs) {
    this.me = this.they = null; this.snaps.length = 0; this.lastN = -1;
    this.game.pick(mine, theirs); this.hooks.onStart?.();
  }
  wantAgain() { this.again.me = true; this.send({ t: 'again' }); this.checkAgain(); }
  checkAgain() {
    if (this.host && this.again.me && this.again.they && this.game.phase === 'matchEnd') { this.send({ t: 'restart' }); this.rematch(); }
  }
  rematch() { this.again.me = this.again.they = false; this.me = this.they = null; this.game.newMatch(); this.hooks.onRestart?.(); }
  // --- per frame (always, even while the game itself is not running): send our state, smooth the friend
  update(dt) {
    const g = this.game, p = g.player;
    this.t += dt; if (this.t - this.rate.t >= 1) this.rate = { t: this.t, n: 0 };
    this.acc += dt;
    if (this.acc >= 1 / STATE_HZ) {
      this.acc = 0;
      if (g.phase === 'live' || g.phase === 'roundEnd') this.send({ t: 's', x: r2(p.x), y: r2(p.y), yaw: r2(p.yaw), pitch: r2(p.pitch), hp: Math.ceil(p.hp), cur: p.cur, ads: !!p.ads, mv: !!p.moving, n: g.stats.shots });
    }
    const b = g.bot; if (!b || g.phase === 'pick') return;
    b.hit = Math.max(0, b.hit - dt); b.flash = Math.max(0, b.flash - dt); b.reveal = Math.max(0, b.reveal - dt);
    const s = this.snaps; if (s.length) { // show the friend 100 ms in the past, between the two snapshots around that time
      const rt = this.t - DELAY; let a = s[0], c = s[s.length - 1];
      for (let i = s.length - 1; i > 0; i--) if (s[i - 1].t <= rt) { a = s[i - 1]; c = s[i]; break; }
      const k = c.t > a.t ? Math.min(1, Math.max(0, (rt - a.t) / (c.t - a.t))) : 1;
      b.x = a.x + (c.x - a.x) * k; b.y = a.y + (c.y - a.y) * k; b.yaw = a.yaw + angle(c.yaw - a.yaw) * k; b.z = g.world.floorAt(b.x, b.y);
    }
    b.inView = g.world.los(b.x, b.y, b.z + EYE, p.x, p.y, p.z + EYE) && Math.abs(angle(Math.atan2(b.y - p.y, b.x - p.x) - p.yaw)) < 0.75; // same rule as the bot: shows on the minimap while in view
    if (b.inView) b.reveal = Math.max(b.reveal, 0.6);
  }
  // --- turn our game events into messages (call before draining them)
  onEvents(evs) {
    for (const e of evs) {
      if (e.remote) continue; // came from the friend: never echo it back
      if (e.type === 'claim') this.send({ t: 'hit', dmg: r2(e.dmg), head: !!e.head });
      else if (e.type === 'coverHit' && e.by === 'player') this.send({ t: 'cover', i: e.i, dmg: r2(e.dmg) });
      else if (e.type === 'deployed') this.send({ t: 'deploy', x: e.x, y: e.y });
      else if (e.type === 'roundEnd' && !e.won) this.send({ t: 'died' });
    }
  }
  // --- a raw message from the friend
  receive(raw) {
    if (++this.rate.n > MAX_PER_S) return;
    const g = this.game, m = parse(raw, g); if (!m) return;
    const W = g.world, b = g.bot, p = g.player;
    switch (m.t) {
      case 'hello': if (!this.host) this.hooks.onHello?.(m.map); break;
      case 'pick': this.they = { gun: m.gun, round: m.round }; this.tryStart(); break;
      case 'start': // guest only: the host's score and round number win
        if (this.host || !this.me || !this.they || g.phase !== 'pick') break;
        g.round = m.round; g.wins = m.l; g.losses = m.w; this.begin(this.me, this.they.gun); break;
      case 's': {
        if (!b || g.phase === 'pick') break;
        this.snaps.push({ t: this.t, x: m.x, y: m.y, yaw: m.yaw }); if (this.snaps.length > 12) this.snaps.shift();
        b.hp = m.hp; b.cur = m.cur;
        if (this.lastN >= 0 && m.n > this.lastN) { // the friend fired since the last state: flash, sound, and it shows on the minimap
          b.flash = 0.08; b.reveal = 1.5; g.emit({ type: 'sound', src: b, kind: 'botShot', id: b.cur === 'pistol' ? 'pistol' : b.wid, hit: false, remote: true });
        }
        this.lastN = m.n; break;
      }
      case 'hit': // capped at the friend's main gun or pistol (it may have swapped a moment ago)
        if (g.phase === 'live' && b) g.hurtPlayer(b, Math.min(m.dmg, Math.max(maxShot(WEAPONS[b.wid], m.head), maxShot(WEAPONS.pistol, m.head))), m.head); break;
      case 'cover':
        if (W.isCover(m.i % W.W, (m.i / W.W) | 0)) g.emit({ type: 'coverHit', i: m.i, broke: W.damageCover(m.i, Math.min(m.dmg, 100)), by: 'bot', remote: true });
        break;
      case 'deploy': {
        const near = Math.hypot(p.x - Math.max(m.x, Math.min(p.x, m.x + 1)), p.y - Math.max(m.y, Math.min(p.y, m.y + 1))) < PLAYER_R + 0.02;
        if (W.isOpen(m.x, m.y) && !near) { W.deployCover(m.x, m.y); g.emit({ type: 'deployed', x: m.x, y: m.y, remote: true }); }
        break;
      }
      case 'died':
        if (b) b.hp = 0;
        if (g.phase === 'live') g.finishRound(true);
        else if (!this.host && g.phase === 'roundEnd' && !g.roundWon) { g.losses--; g.wins++; g.roundWon = true; } // both died at once: the host's loss is the one that counts
        break;
      case 'again': this.again.they = true; this.checkAgain(); break;
      case 'restart': if (!this.host && this.again.me && g.phase === 'matchEnd') this.rematch(); break;
      case 'bye': this.hooks.onLeave?.(); break;
    }
  }
}
