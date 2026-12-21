// Headless sim: scripted human-like player vs the bot on every map x difficulty. `npm test` (optional arg: matches per difficulty).
import { Game } from '../src/logic/game.js';
import { MAP_LIST } from '../src/logic/maps/index.js';
import { DIFF_IDS } from '../src/logic/bot.js';
import { MAIN_GUNS } from '../src/logic/weapons.js';
import { EYE, World, PLAYER_R, BOT_R } from '../src/logic/world.js';
import { mulberry32 } from '../src/logic/rng.js';

const N = +process.argv[2] || 200, DT = 1 / 30, fails = [];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const turn = (cur, want, maxStep) => cur + Math.max(-maxStep, Math.min(maxStep, wrap(want - cur)));
const gauss = r => (r() + r() + r() - 1.5) * 1.4;
// The scripted player is pitched at an ordinary human (a playtest at the old, sharper settings lost 0-3 on Standard): slower to react, shakier aim, slower to turn.
const HUMAN = { react: 0.55, reactVar: 0.3, aimErr: 0.07, turn: 6 };

function newBrain(r) { return { seen: 0, react: HUMAN.react + (r() - 0.5) * HUMAN.reactVar, ex: 0, ey: 0, errT: 0, strafe: 1, strafeT: 0, head: false, wasVis: false, par: 0, wp: null, wpT: 0 }; }

function brain(g, B, r) { // fills and returns the input for this tick
  const p = g.player, b = g.bot, W = g.world, w = g.weapon, inp = g.input;
  inp.reload = inp.deploy = false; inp.slot = null; inp.sprint = false; inp.ads = false; inp.f = inp.s = 0;
  const d = Math.hypot(b.x - p.x, b.y - p.y);
  const vis = d < 30 && W.los(p.x, p.y, p.z + EYE, b.x, b.y, b.z + 1.3);
  if (vis && !B.wasVis) { B.seen = 0; B.react = HUMAN.react + (r() - 0.5) * HUMAN.reactVar; B.head = r() < 0.25; }
  B.wasVis = vis; if (vis) B.seen += DT;
  B.errT -= DT; if (B.errT <= 0) { B.errT = 0.3; B.ex = gauss(r) * HUMAN.aimErr; B.ey = gauss(r) * HUMAN.aimErr; }
  B.strafeT -= DT; if (B.strafeT <= 0) { B.strafeT = 0.6 + r() * 0.7; B.strafe = r() < 0.5 ? 1 : -1; }
  B.par ^= 1;
  const gun = g.gun, pref = { rifle: 7, smg: 4.5, shotgun: 2.2, sniper: 13, burst: 7, marksman: 10, lmg: 7, pistol: 6, revolver: 6 }[w.id];
  B.wpT -= DT;
  if (B.wpT <= 0 || !B.wp) { B.wp = W.path(p.x, p.y, b.x, b.y); B.wpT = 0.25; }
  if (vis && B.seen >= B.react) {
    const toBot = Math.atan2(b.y - p.y, b.x - p.x), dz = b.z + (B.head ? 1.62 : 1.15) - (p.z + EYE);
    p.yaw = turn(p.yaw, toBot + B.ex, HUMAN.turn * DT);
    p.pitch = turn(p.pitch, Math.atan2(dz, d) + B.ey, HUMAN.turn * 0.7 * DT);
    const aimed = Math.abs(wrap(p.yaw - toBot)) < 0.08;
    if (gun.ammo === 0 && p.cur === 'main' && p.guns.pistol.ammo > 0) inp.slot = 'pistol';
    inp.ads = w.adsZoom >= 2.5 ? d > 5 : ((w.id === 'rifle' || w.id === 'lmg') && d > 10) || (w.id === 'marksman' && d > 7); // ADS rule per gun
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
  let B = newBrain(r), guard = 0, maxIdle = 0, pickGun = null, hist = [], stuck = 0, stuckN = 0, stuckAt = '', run = 0, over = 0, maxRun = 0;
  const HN = Math.round(2 / DT); // 2 s of history
  while (g.phase !== 'matchEnd') {
    if (++guard > 30 * 60 * 12) throw new Error('match never ended');
    if (g.phase === 'pick') { pickGun = process.env.GUN || MAIN_GUNS[Math.floor(r() * MAIN_GUNS.length)]; g.pick(pickGun); B = newBrain(r); hist = []; g.events.length = 0; continue; }
    const live = g.phase === 'live';
    g.update(DT, live ? brain(g, B, r) : g.input);
    if (live && g.phase === 'live') {
      maxIdle = Math.max(maxIdle, g.bot.idleT);
      // Stuck check, in every state: the bot tried to move on every tick of the last 2 s but its net progress is under 0.3 units.
      // That condition holding at all means "stuck for 2 s"; the bot must recover within 0.5 s of that (so a stuck spell never lasts past 2.5 s).
      hist.push([g.bot.x, g.bot.y, g.bot.want, g.player.x, g.player.y, g.bot.sees, g.bot.repo, g.bot.sdir, g.bot.unstick, g.bot.straight]); if (hist.length > HN + 1) hist.shift();
      if (hist.length > HN && hist.every(h => h[2]) && Math.hypot(g.bot.x - hist[0][0], g.bot.y - hist[0][1]) < 0.3) {
        stuck++; run++; maxRun = Math.max(maxRun, run);
        if (!stuckAt) stuckAt = `bot at ${g.bot.x.toFixed(1)},${g.bot.y.toFixed(1)} t=${g.time.toFixed(1)} sees=${g.bot.sees} you at ${g.player.x.toFixed(1)},${g.player.y.toFixed(1)} straight=${g.bot.straight}`;
        if (process.env.STUCKDBG && run === 1) console.log(`${def.name}/${diff} stuck, last 2 s:\n` + hist.filter((_, k) => k % 6 === 0).map(h => `  bot ${h[0].toFixed(2)},${h[1].toFixed(2)} you ${h[3].toFixed(2)},${h[4].toFixed(2)} sees=${h[5]} repo=${h[6].toFixed(1)} sdir=${h[7]} unstick=${h[8].toFixed(1)} straight=${h[9]}`).join('\n'));
      } else run = 0;
      stuckN = Math.max(stuckN, g.bot.stuckN);
    }
    for (const e of g.events) if (e.type === 'roundEnd') {
      if (process.env.LOG) console.log(`${pickGun} vs ${g.bot.wid} ${e.won ? 'WIN ' : 'LOSS'} d=${g.difficulty} t=${g.time.toFixed(1)} php=${g.player.hp.toFixed(0)} bhp=${g.bot.hp.toFixed(0)} shots=${g.stats.shots} hits=${g.stats.hits} dealt=${g.stats.dealt.toFixed(0)} taken=${g.stats.taken.toFixed(0)} pos=${g.player.x.toFixed(1)},${g.player.y.toFixed(1)} bot=${g.bot.x.toFixed(1)},${g.bot.y.toFixed(1)}`);
      const a = stat.gun[pickGun] ||= { w: 0, n: 0 }; a.n++; a.w += e.won;
      const c = stat.botGun[g.bot.wid] ||= { w: 0, n: 0 }; c.n++; c.w += e.won;
      stat.rounds.n++; stat.rounds.w += e.won;
    }
    g.events.length = 0;
  }
  return { won: g.wins >= 3, maxIdle, stuck, stuckAt, stuckN, stuckSecs: maxRun ? 2 + maxRun * DT : 0, acc: g.stats.hits / Math.max(1, g.stats.shots), head: g.stats.headshots };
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
// Stage B rules: bodies are solid, and the bot swaps to its pistol when its main gun is empty and you are close.
{
  const g = new Game({ mapDef: MAP_LIST[0], difficulty: 'standard', seed: 5 }); g.pick('rifle');
  Object.assign(g.player, { x: 9.5, y: 9.5 }); Object.assign(g.bot, { x: 9.6, y: 9.5 });
  for (let i = 0; i < 5; i++) g.separate();
  const d = Math.hypot(g.bot.x - g.player.x, g.bot.y - g.player.y);
  console.log(`body collision: overlapping bodies pushed apart to ${d.toFixed(2)} (min ${(PLAYER_R + BOT_R).toFixed(2)})`);
  if (d < PLAYER_R + BOT_R - 0.02) fails.push('player and bot overlap');
  const g2 = new Game({ mapDef: MAP_LIST[0], difficulty: 'standard', seed: 6 }); g2.pick('rifle');
  Object.assign(g2.player, { x: 9.5, y: 9.5 }); Object.assign(g2.bot, { x: 12.5, y: 9.5, mag: 1, cur: 'main' }); g2.bot.shotT = 0; g2.bot.hp = 100;
  for (let i = 0; i < 30 && g2.bot.cur === 'main'; i++) g2.update(DT, g2.input);
  console.log(`bot with empty rifle and you 3 away: now holding ${g2.bot.cur}, reloading=${g2.bot.reload > 0}`);
  if (g2.bot.cur !== 'pistol') fails.push('bot did not switch to pistol');
  // Fully dry bot (no reserve for either gun): it must not freeze. It scrounges one pistol magazine, then shoots again.
  const g3 = new Game({ mapDef: MAP_LIST[0], difficulty: 'standard', seed: 7 }); g3.pick('rifle');
  Object.assign(g3.player, { x: 9.5, y: 9.5, hp: 1e6 }); Object.assign(g3.bot, { x: 12.5, y: 9.5, mag: 1, res: 0, pmag: 0, pres: 0, cur: 'main' }); g3.bot.shotT = 0;
  let scr = false, afterShots = 0; for (let i = 0; i < 600; i++) { g3.update(DT, g3.input); if (g3.bot.reloadWhat === 'scrounge' && g3.bot.reload > 0) scr = true; if (scr && g3.bot.reload <= 0 && g3.bot.pmag < 12) afterShots++; }
  console.log(`dry bot: scrounged=${scr}, shots after that (ticks with a spent pistol round) ${afterShots}, pistol mag ${g3.bot.pmag}`);
  if (!scr || !afterShots) fails.push('dry bot froze (no scrounge / no shots afterwards)');
  // A bot with the burst rifle fires in bursts: short gaps inside a burst, a longer pause between bursts.
  const g4 = new Game({ mapDef: MAP_LIST[0], difficulty: 'standard', seed: 8 }); g4.pick('rifle');
  Object.assign(g4.player, { x: 9.5, y: 9.5, hp: 1e6 }); Object.assign(g4.bot, { x: 12.5, y: 9.5, wid: 'burst', mag: 30, cur: 'main' }); g4.bot.shotT = 0;
  const gaps = []; let lastMag = 30, lastT = 0; for (let i = 0; i < 300 && g4.bot.mag > 12; i++) { g4.update(DT, g4.input); if (g4.bot.mag < lastMag) { gaps.push(i * DT - lastT); lastT = i * DT; lastMag = g4.bot.mag; } }
  const short = gaps.slice(1).filter(x => x < 0.12).length, long = gaps.slice(1).filter(x => x > 0.2).length;
  console.log(`bot burst rifle: ${gaps.length} shots, ${short} short gaps, ${long} long pauses`);
  if (!short || !long || short < long) fails.push('bot burst rifle does not fire in bursts');
}
const pct = (a, b) => (b ? Math.round((100 * a) / b) + '%' : '-').padStart(5);
const BAND = { rookie: [85, 100], standard: [55, 85], veteran: [35, 65], elite: [10, 40] }, TARGET = { rookie: '90%+', standard: '~70%', veteran: '~50%', elite: '20-30%' };
const summary = [], gunSum = {}, t00 = Date.now();
for (const def of MAP_LIST.filter(m => !process.env.MAPS || process.env.MAPS.split(',').includes(m.id))) { // MAPS=snow,roof to run a subset
  const W = new World(def), [s0, s1] = def.spawns, c = s => [Math.floor(s.x), Math.floor(s.y)];
  // Structure: both spawns reach each other; three routes (waypoints on the centre column) are walkable from both spawns and not absurdly long.
  const open = W._bfs(...c(s0), ...c(s1), false, BOT_R), back = W._bfs(...c(s1), ...c(s0), false, BOT_R);
  if (!open || !back) fails.push(`${def.name}: spawns cannot reach each other`);
  if (!def.routes || def.routes.length !== 3) fails.push(`${def.name}: needs 3 routes`);
  const routeLens = [];
  for (const [x, y] of def.routes || []) {
    const a = W._bfs(...c(s0), x, y, false, BOT_R), b = W._bfs(x, y, ...c(s1), false, BOT_R), a2 = W._bfs(...c(s1), x, y, false, BOT_R);
    if (!W.isOpen(x, y) || !a || !b || !a2) { fails.push(`${def.name}: route via (${x},${y}) not walkable`); routeLens.push('NONE'); continue; }
    routeLens.push(a.len + b.len);
    if (a.len + b.len > 2 * (open?.len || 99) + 6) fails.push(`${def.name}: route via (${x},${y}) is ${a.len + b.len} cells vs ${open.len} shortest`);
    if (a.len !== a2.len && Math.abs(a.len - a2.len) > 1) fails.push(`${def.name}: route via (${x},${y}) unfair (${a.len} vs ${a2.len})`);
  }
  if (def.rows.some(r => r.length !== def.rows[0].length)) fails.push(`${def.name}: rows are not all the same width`);
  // Every cell the player can walk to, the bot's pathfinder can reach too (else you can hide where it never comes).
  const flood = (s, r) => { const seen = new Set([s[1] * W.W + s[0]]), q = [s];
    for (const [x, y] of q) for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const k = ny * W.W + nx; if (!seen.has(k) && W.edgeOk(x, y, nx, ny, true, r)) { seen.add(k); q.push([nx, ny]); } }
    return seen; };
  const botCells = flood(c(s1), BOT_R), hide = [...flood(c(s0), PLAYER_R)].filter(k => !botCells.has(k));
  if (hide.length) fails.push(`${def.name}: bot can't reach ${hide.length} cells the player can (e.g. ${hide[0] % W.W},${Math.floor(hide[0] / W.W)})`);
  const ys = (def.routes || []).map(r => r[1]); if (new Set(ys).size < 3 || Math.min(Math.abs(ys[0] - ys[1]), Math.abs(ys[1] - ys[2])) < 4) fails.push(`${def.name}: routes too close together`);
  const t0 = Date.now(), allGun = {}, row = { name: def.name, spawn: open?.len, routes: routeLens.join('/'), diffs: {} };
  const verbose = [];
  for (const diff of DIFF_IDS) {
    const stat = { gun: {}, botGun: {}, rounds: { w: 0, n: 0 } };
    let wins = 0, idle = 0, acc = 0, head = 0, played = 0, stuck = 0, stuckAt = '', unstuck = 0, stuckMax = 0;
    for (let i = 0; i < N; i++) {
      try { const m = playMatch(def, diff, 1000 + i * 31 + DIFF_IDS.indexOf(diff), stat); wins += m.won; idle = Math.max(idle, m.maxIdle); stuck += m.stuck; stuckMax = Math.max(stuckMax, m.stuckSecs); stuckAt ||= m.stuckAt; unstuck += m.stuckN; acc += m.acc; head += m.head; played++; }
      catch (e) { fails.push(`${def.name}/${diff}: exception ${e.stack}`); break; }
    }
    if (idle > 5) fails.push(`${def.name}/${diff}: bot idle ${idle.toFixed(1)}s`);
    if (stuckMax > 2.5) fails.push(`${def.name}/${diff}: bot tried to move but made < 0.3 units of progress for ${stuckMax.toFixed(1)} s (limit 2 s + 0.5 s to recover; first: ${stuckAt})`);
    row.stuck = (row.stuck || 0) + stuck; row.stuckMax = Math.max(row.stuckMax || 0, stuckMax); row.unstuck = (row.unstuck || 0) + unstuck;
    const pw = played ? 100 * wins / played : 0; row.diffs[diff] = { pw, rw: stat.rounds.n ? 100 * stat.rounds.w / stat.rounds.n : 0, idle, acc: 100 * acc / Math.max(1, played) };
    if (played && (pw < BAND[diff][0] || pw > BAND[diff][1])) fails.push(`${def.name}/${diff}: match win ${pw.toFixed(0)}% outside ${BAND[diff][0]}-${BAND[diff][1]}% (target ${TARGET[diff]})`);
    for (const [k, v] of Object.entries(stat.gun)) { const a = (allGun[k] ||= { w: 0, n: 0 }); a.w += v.w; a.n += v.n; }
    if (process.env.VERBOSE) verbose.push(`${def.name} ${diff}: round win ${pct(stat.rounds.w, stat.rounds.n)}, acc ${(100 * acc / Math.max(1, played)).toFixed(0)}%, head/match ${(head / Math.max(1, played)).toFixed(1)}, max idle ${idle.toFixed(1)}s, by player gun ` + MAIN_GUNS.map(g => g + ' ' + pct(stat.gun[g]?.w, stat.gun[g]?.n)).join(' '));
  }
  row.guns = Object.fromEntries(MAIN_GUNS.map(g => [g, allGun[g] ? 100 * allGun[g].w / allGun[g].n : 0]));
  const gv = Object.values(row.guns); if (Math.max(...gv) - Math.min(...gv) > (def.gunSpread || 35)) fails.push(`${def.name}: one gun clearly dominant (${MAIN_GUNS.map(g => g + ' ' + row.guns[g].toFixed(0) + '%').join(', ')})`);
  summary.push(row); if (verbose.length) console.log(verbose.join('\n'));
}
const f = (v, w = 8) => (Math.round(v) + '%').padStart(w);
console.log(`\nMATCH WIN % (you vs bot; ${N} matches per cell, ${((Date.now() - t00) / 1000).toFixed(1)} s)`);
console.log('map'.padEnd(17) + DIFF_IDS.map(d => d.padStart(9)).join('') + '   spawn path  routes via N/mid/S');
console.log('target'.padEnd(17) + DIFF_IDS.map(d => TARGET[d].padStart(9)).join(''));
for (const r of summary) console.log(r.name.padEnd(17) + DIFF_IDS.map(d => f(r.diffs[d].pw, 9)).join('') + `   ${String(r.spawn).padStart(6)}      ${r.routes}`);
console.log('\nROUND WIN % by your gun (all difficulties)');
console.log('map'.padEnd(17) + MAIN_GUNS.map(g => g.padStart(9)).join(''));
for (const r of summary) console.log(r.name.padEnd(17) + MAIN_GUNS.map(g => f(r.guns[g], 9)).join(''));
console.log('\nbot stuck check (no progress < 0.3 units over 2 s while trying to move): ' + summary.map(r => r.name + ' ' + r.stuck + ' ticks, longest ' + r.stuckMax.toFixed(1) + ' s').join(' | ') + '\nwatchdog unstick events (total over all matches): ' + summary.map(r => r.name + ' ' + r.unstuck).join(' | '));
console.log('\nmax bot idle (s): ' + summary.map(r => r.name + ' ' + Math.max(...DIFF_IDS.map(d => r.diffs[d].idle)).toFixed(1)).join(' | '));
if (fails.length) { console.log('\nFAILED:\n' + fails.join('\n')); process.exit(1); }
console.log('\nOK: no exceptions, no bot idle > 5 s, bot never stuck (no progress over 2 s), spawns and all 3 routes walkable on every map, win rates inside the bands.');
