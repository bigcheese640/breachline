// Headless sim: scripted human-like player vs the bot on every map x difficulty. `npm test` (optional arg: matches per difficulty).
import { Game } from '../src/logic/game.js';
import { MAP_LIST } from '../src/logic/maps/index.js';
import { DIFF_IDS } from '../src/logic/bot.js';
import { MAIN_GUNS } from '../src/logic/weapons.js';
import { EYE, World } from '../src/logic/world.js';
import { mulberry32 } from '../src/logic/rng.js';

const N = +process.argv[2] || 150, DT = 1 / 30, fails = [];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const turn = (cur, want, maxStep) => cur + Math.max(-maxStep, Math.min(maxStep, wrap(want - cur)));
const gauss = r => (r() + r() + r() - 1.5) * 1.4;

function newBrain(r) { return { seen: 0, react: 0.3 + (r() - 0.5) * 0.16, ex: 0, ey: 0, errT: 0, strafe: 1, strafeT: 0, head: false, wasVis: false, par: 0, wp: null, wpT: 0 }; }

function brain(g, B, r) { // fills and returns the input for this tick
  const p = g.player, b = g.bot, W = g.world, w = g.weapon, inp = g.input;
  inp.reload = inp.deploy = false; inp.slot = null; inp.sprint = false; inp.ads = false; inp.f = inp.s = 0;
  const d = Math.hypot(b.x - p.x, b.y - p.y);
  const vis = d < 30 && W.los(p.x, p.y, p.z + EYE, b.x, b.y, b.z + 1.3);
  if (vis && !B.wasVis) { B.seen = 0; B.react = 0.3 + (r() - 0.5) * 0.16; B.head = r() < 0.25; }
  B.wasVis = vis; if (vis) B.seen += DT;
  B.errT -= DT; if (B.errT <= 0) { B.errT = 0.3; B.ex = gauss(r) * 0.035; B.ey = gauss(r) * 0.035; }
  B.strafeT -= DT; if (B.strafeT <= 0) { B.strafeT = 0.6 + r() * 0.7; B.strafe = r() < 0.5 ? 1 : -1; }
  B.par ^= 1;
  const gun = g.gun, pref = { rifle: 7, smg: 4.5, shotgun: 2.2, sniper: 13, pistol: 6 }[w.id];
  B.wpT -= DT;
  if (B.wpT <= 0 || !B.wp) { B.wp = W.path(p.x, p.y, b.x, b.y); B.wpT = 0.25; }
  if (vis && B.seen >= B.react) {
    const toBot = Math.atan2(b.y - p.y, b.x - p.x), dz = b.z + (B.head ? 1.62 : 1.15) - (p.z + EYE);
    p.yaw = turn(p.yaw, toBot + B.ex, 14 * DT);
    p.pitch = turn(p.pitch, Math.atan2(dz, d) + B.ey, 10 * DT);
    const aimed = Math.abs(wrap(p.yaw - toBot)) < 0.05;
    if (gun.ammo === 0 && p.cur === 'main' && p.guns.pistol.ammo > 0) inp.slot = 'pistol';
    inp.ads = w.adsZoom >= 2.5 ? d > 5 : (w.id === 'rifle' && d > 10);
    const reach = { shotgun: 9, smg: 13 }[w.id] || 40, close = (w.id === 'shotgun' || w.id === 'smg') && d > pref + 3;
    inp.fire = aimed && gun.ammo > 0 && d < reach && (w.auto || B.par === 1);
    if (!inp.ads) { inp.s = close ? 0.5 : B.strafe; inp.f = d > pref + 1.5 ? 1 : d < pref * 0.5 ? -1 : 0; inp.sprint = close; } // short guns sprint the gap
    if (gun.ammo === 0 && !inp.slot) inp.reload = true;
  } else {
    inp.fire = false;
    if (p.cur === 'pistol' && p.guns.main.ammo + p.guns.main.reserve > 0 && !vis) inp.slot = 'main';
    const path = B.wp;
    if (path) {
      const [wx, wy] = path.len === 0 ? [b.x, b.y] : path.first, head = Math.atan2(wy - p.y, wx - p.x);
      p.yaw = turn(p.yaw, head, 9 * DT); p.pitch = turn(p.pitch, 0, 5 * DT);
      const rel = head - p.yaw; inp.f = Math.cos(rel); inp.s = Math.sin(rel);
      inp.sprint = !vis;
      if (path.nextIsCover && Math.hypot(wx - p.x, wy - p.y) < 1.8) { inp.f = 0; inp.s = 0; inp.fire = Math.abs(wrap(p.yaw - head)) < 0.1 && (w.auto || B.par === 1) && gun.ammo > 0; }
    }
    if (!vis && gun.ammo < w.mag * 0.5 && gun.reserve > 0) inp.reload = true;
  }
  return inp;
}

function playMatch(def, diff, seed, stat) {
  const g = new Game({ mapDef: def, difficulty: diff, seed }), r = mulberry32(seed * 7919 + 13);
  let B = newBrain(r), guard = 0, maxIdle = 0, pickGun = null;
  while (g.phase !== 'matchEnd') {
    if (++guard > 30 * 60 * 12) throw new Error('match never ended');
    if (g.phase === 'pick') { pickGun = process.env.GUN || MAIN_GUNS[Math.floor(r() * MAIN_GUNS.length)]; g.pick(pickGun); B = newBrain(r); g.events.length = 0; continue; }
    const live = g.phase === 'live';
    g.update(DT, live ? brain(g, B, r) : g.input);
    if (live && g.phase === 'live') maxIdle = Math.max(maxIdle, g.bot.idleT);
    for (const e of g.events) if (e.type === 'roundEnd') {
      if (process.env.LOG) console.log(`${pickGun} vs ${g.bot.wid} ${e.won ? 'WIN ' : 'LOSS'} t=${g.time.toFixed(1)} php=${g.player.hp.toFixed(0)} bhp=${g.bot.hp.toFixed(0)} shots=${g.stats.shots} hits=${g.stats.hits} dealt=${g.stats.dealt.toFixed(0)} taken=${g.stats.taken.toFixed(0)} pos=${g.player.x.toFixed(1)},${g.player.y.toFixed(1)} bot=${g.bot.x.toFixed(1)},${g.bot.y.toFixed(1)}`);
      const a = stat.gun[pickGun] ||= { w: 0, n: 0 }; a.n++; a.w += e.won;
      const c = stat.botGun[g.bot.wid] ||= { w: 0, n: 0 }; c.n++; c.w += e.won;
      stat.rounds.n++; stat.rounds.w += e.won;
    }
    g.events.length = 0;
  }
  return { won: g.wins >= 3, maxIdle, acc: g.stats.hits / Math.max(1, g.stats.shots), head: g.stats.headshots };
}

// Height code: platform + ramp must actually work (industrial only has them).
{
  const W = new World(MAP_LIST[0]), near = (a, b) => Math.abs(a - b) < 1e-6;
  const ok = near(W.floorAt(5.0, 1.5), 0) && near(W.floorAt(4.0, 1.5), 0.5) && near(W.floorAt(3.0, 1.5), 1) && near(W.floorAt(1.5, 1.5), 1) && near(W.floorAt(15.0, 1.5), 0.5) && near(W.floorAt(14.0, 1.5), 0);
  const up = W.path(5.5, 1.5, 1.5, 2.5), noClimb = W.edgeOk(1, 3, 1, 2, false), dropOk = W.edgeOk(1, 2, 1, 3, false);
  const p = { x: 5.5, y: 1.5, z: 0 }; for (let i = 0; i < 90; i++) { W.step(p, -0.04, 0, 0.19); W.settle(p, 1 / 30); }
  console.log(`platform check: floors ${ok ? 'ok' : 'BAD'}, route onto platform ${up ? up.len + ' cells' : 'NONE'}, walked ramp to x=${p.x.toFixed(2)} z=${p.z.toFixed(2)}, climbing the platform edge ${noClimb ? 'POSSIBLE?!' : 'blocked'}, dropping off it ${dropOk ? 'ok' : 'BLOCKED'}`);
  if (noClimb || !dropOk) fails.push('platform edge rules wrong');
  if (!ok || !up || p.z < 0.99) fails.push('platform/ramp height check failed');
  const hi = W.los(1.5, 1.5, 1 + EYE, 8.5, 2.5, EYE), lo = W.los(1.5, 5.5, EYE, 3.5, 5.5, EYE);
  console.log(`3D LOS: platform eye sees over a crate at x=8,y=2? ${hi}; flat LOS through open floor ${lo}`);
}
const pct = (a, b) => (b ? Math.round((100 * a) / b) + '%' : '-').padStart(5);
for (const def of MAP_LIST) {
  console.log(`\n=== Map: ${def.name} (${N} matches per difficulty) ===`);
  const W = new World(def), [s0, s1] = def.spawns, c = s => [Math.floor(s.x), Math.floor(s.y)];
  const open = W._bfs(...c(s0), ...c(s1), false), back = W._bfs(...c(s1), ...c(s0), false);
  if (!open || !back) fails.push(`${def.name}: spawns cannot reach each other`);
  console.log(`spawn route length: ${open?.len} / ${back?.len}`);
  const t0 = Date.now(), allGun = {}, allBot = {};
  const targets = { rookie: '90%+', standard: '~70%', veteran: '~50%', elite: '20-30%' };
  console.log('difficulty   match win  round win   acc   headshots/match   max bot idle(s)   target');
  for (const diff of DIFF_IDS) {
    const stat = { gun: {}, botGun: {}, rounds: { w: 0, n: 0 } };
    let wins = 0, idle = 0, acc = 0, head = 0;
    for (let i = 0; i < N; i++) {
      try { const m = playMatch(def, diff, 1000 + i * 31 + DIFF_IDS.indexOf(diff), stat); wins += m.won; idle = Math.max(idle, m.maxIdle); acc += m.acc; head += m.head; }
      catch (e) { fails.push(`${def.name}/${diff}: exception ${e.stack}`); break; }
    }
    if (idle > 5) fails.push(`${def.name}/${diff}: bot idle ${idle.toFixed(1)}s`);
    for (const [k, v] of Object.entries(stat.gun)) (allGun[k] ||= {})[diff] = v;
    for (const [k, v] of Object.entries(stat.botGun)) (allBot[k] ||= {})[diff] = v;
    console.log(`${diff.padEnd(10)} ${pct(wins, N)}     ${pct(stat.rounds.w, stat.rounds.n)}    ${pct(acc * 100, N * 100)}   ${(head / N).toFixed(1).padStart(8)}            ${idle.toFixed(1).padStart(5)}        ${targets[diff]}`);
  }
  for (const [title, tab] of [['Player round win rate by PLAYER gun', allGun], ['Player round win rate by BOT gun', allBot]]) {
    console.log(`\n${title}`); console.log('gun       ' + DIFF_IDS.map(d => d.padStart(9)).join('') + '      all');
    for (const id of MAIN_GUNS) {
      const row = tab[id] || {}; let w = 0, n = 0;
      console.log(id.padEnd(10) + DIFF_IDS.map(d => { const v = row[d]; if (v) { w += v.w; n += v.n; } return pct(v?.w, v?.n).padStart(9); }).join('') + pct(w, n).padStart(9) + `  (n=${n})`);
    }
  }
  console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}
if (fails.length) { console.log('\nFAILED:\n' + fails.join('\n')); process.exit(1); }
console.log('\nOK: no exceptions, bot never idle > 5 s, spawns reachable.');
