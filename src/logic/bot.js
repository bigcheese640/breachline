// Bot AI (port of the legacy bot + weapons + 4 difficulties). Runs inside Game.update.
import { WEAPONS, falloff } from './weapons.js';
import { EYE } from './world.js';

// shotDelay = seconds between shots for a rifle-speed gun (scaled by weapon.botDelay). Tuned with `npm test`.
export const DIFFICULTIES = {
  rookie: { label: 'Rookie', aim: 0.5, shotDelay: 0.55, react: 0.7, speed: 1.7, head: 0.04, sight: 16 },
  standard: { label: 'Standard', aim: 0.9, shotDelay: 0.17, react: 0.32, speed: 2.4, head: 0.1, sight: 16 },
  veteran: { label: 'Veteran', aim: 0.92, shotDelay: 0.16, react: 0.25, speed: 2.7, head: 0.15, sight: 16 },
  elite: { label: 'Elite', aim: 0.96, shotDelay: 0.125, react: 0.2, speed: 3.0, head: 0.25, sight: 16 },
};
export const DIFF_IDS = Object.keys(DIFFICULTIES);
const PISTOL_RANGE = 9; // empty main gun + target closer than this -> draw the pistol
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function makeBot(spawn, wid, diffId, rng) {
  const D = DIFFICULTIES[diffId], w = WEAPONS[wid];
  return { x: spawn.x, y: spawn.y, z: 0, yaw: spawn.yaw, hp: 100, wid, cur: 'main', mag: w.mag, magSize: w.mag, pmag: WEAPONS.pistol.mag, reload: 0, reloadWhat: 'main',
    shotT: D.shotDelay * w.botDelay, hit: 0, flash: 0, reveal: 0, stepT: 0, spotted: false, phase: rng() * 6.28,
    wp: null, pathT: 0, viaCover: false, nextIsCover: false, noPath: false, idleT: 0, sees: false };
}

export function botUpdate(g, dt) {
  const b = g.bot, p = g.player, w = WEAPONS[b.cur === 'pistol' ? 'pistol' : b.wid], D = DIFFICULTIES[g.difficulty], W = g.world;
  b.hit = Math.max(0, b.hit - dt); b.flash = Math.max(0, b.flash - dt); b.reveal = Math.max(0, b.reveal - dt); b.shotT -= dt; b.pathT -= dt;
  if (b.reload > 0 && (b.reload -= dt) <= 0) {
    if (b.reloadWhat === 'pistol') b.pmag = WEAPONS.pistol.mag; else { b.mag = b.magSize; if (b.cur === 'pistol') { b.cur = 'main'; b.shotT = Math.max(b.shotT, 0.3); } }
    g.emit({ type: 'sound', src: b, kind: 'botReloaded' });
  }
  const px = b.x, py = b.y, pd0 = Math.hypot(p.x - b.x, p.y - b.y);
  if (b.cur === 'pistol' && b.mag <= 0 && b.reload <= 0 && (!b.sees || pd0 >= PISTOL_RANGE)) botReload(g, b, 'main'); // nobody close: reload the main gun
  const pd = Math.hypot(p.x - b.x, p.y - b.y);
  const los = W.los(b.x, b.y, b.z + EYE, p.x, p.y, p.z + EYE);
  const sees = b.sees = pd < D.sight && los;
  const inView = los && Math.abs(angle(Math.atan2(b.y - p.y, b.x - p.x) - p.yaw)) < 0.75;
  b.inView = inView;
  if (inView) b.reveal = Math.max(b.reveal, 0.6);
  const speed = D.speed * (w.moveMult || 1);
  if (sees) {
    if (!b.spotted) { b.spotted = true; b.shotT = Math.max(b.shotT, D.react); } // reaction time: no instant shot when you peek
    const a = Math.atan2(p.y - b.y, p.x - b.x), strafe = Math.sin(g.time / 1.25 + b.phase) > 0 ? 1 : -1;
    b.yaw = a;
    const pref = w.botPref, fwd = pd > pref * 1.15 ? 0.85 : pd < pref * 0.42 ? -0.6 : 0;
    W.step(b, (Math.cos(a) * fwd - Math.sin(a) * strafe) * speed * dt, (Math.sin(a) * fwd + Math.cos(a) * strafe) * speed * dt, 0.23);
    if (b.shotT <= 0 && b.reload <= 0) botFire(g, pd);
  } else {
    b.spotted = false;
    botRoute(g, speed, dt, los, pd);
  }
  W.settle(b, dt);
  // Cover in the way: shoot it until it breaks (legacy rule, plus the path-through-cover case).
  if (!sees && b.shotT <= 0 && b.reload <= 0) {
    let ci = -1;
    if (b.nextIsCover && b.wp && Math.hypot(b.wp[0] - b.x, b.wp[1] - b.y) < 1.5) ci = Math.floor(b.wp[1]) * W.W + Math.floor(b.wp[0]);
    else {
      const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1, r = W.march(b.x, b.y, b.z + 1, dx / d, dy / d, 0, 2.2);
      if (r.kind === 'solid' && W.isCover(r.i % W.W, (r.i / W.W) | 0)) ci = r.i;
    }
    if (ci >= 0) { const broke = W.damageCover(ci, 26); b.shotT = 0.7; g.emit({ type: 'coverHit', i: ci, broke, by: 'bot' }); }
  }
  const moved = Math.hypot(b.x - px, b.y - py);
  b.stepT += moved;
  if (b.stepT > 0.85) { b.stepT = 0; g.emit({ type: 'sound', src: b, kind: 'botStep' }); }
  b.idleT = !sees && moved < 0.2 * speed * dt ? b.idleT + dt : 0;
}

function botRoute(g, speed, dt, los, pd) {
  const b = g.bot, p = g.player, W = g.world;
  let tx, ty;
  if (los && W.walkLine(b.x, b.y, p.x, p.y, 0.23, b.z)) { tx = p.x; ty = p.y; b.nextIsCover = false; b.noPath = false; } // clear straight walk
  else {
    if (b.pathT <= 0 || !b.wp || (Math.floor(b.x) === Math.floor(b.wp[0]) && Math.floor(b.y) === Math.floor(b.wp[1]))) {
      const r = W.path(b.x, b.y, p.x, p.y);
      b.pathT = 0.2; b.noPath = !r;
      if (r) { b.wp = r.first; b.nextIsCover = !!r.nextIsCover; if (r.len === 0) b.wp = [p.x, p.y]; } else b.wp = null;
    }
    if (!b.wp) return;
    [tx, ty] = b.wp;
  }
  const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy);
  if (d < 0.25) return;
  b.yaw = Math.atan2(dy, dx);
  if (b.nextIsCover && d < 1.0) return; // wait for the cover to break
  W.step(b, (dx / d) * speed * dt, (dy / d) * speed * dt, 0.23);
}

function botReload(g, b, what) {
  b.reload = WEAPONS[what === 'pistol' ? 'pistol' : b.wid].reload * 1.6; b.reloadWhat = what;
  g.emit({ type: 'sound', src: b, kind: 'botReload' });
  if (b.inView) g.toast('RIVAL RELOADING — PUSH');
}
function botFire(g, pd) {
  const b = g.bot, p = g.player, w = WEAPONS[b.cur === 'pistol' ? 'pistol' : b.wid], D = DIFFICULTIES[g.difficulty], rng = g.rng;
  b.shotT = D.shotDelay * w.botDelay * (0.85 + rng() * 0.3);
  if (b.cur === 'pistol') b.pmag--; else b.mag--;
  b.flash = 0.08; b.reveal = 1.5;
  const range = 1 - 0.5 * clamp((pd - w.falloffStart) / (w.falloffEnd - w.falloffStart), 0, 1);
  const far = w.adsZoom >= 3 ? 1 : Math.max(0.45, 1 - 0.03 * Math.max(0, pd - 8)); // long shots are harder (not for the sniper)
  const chance = Math.max(0.05, D.aim * range * far - (p.sprint ? 0.2 : p.moving ? 0.08 : 0)); // moving targets are harder to hit
  let dmg = 0;
  for (let k = 0; k < w.pellets; k++) if (rng() < chance) dmg += w.damage * falloff(w, pd) * (rng() < D.head ? w.headMult : 1);
  g.emit({ type: 'sound', src: b, kind: 'botShot', hit: dmg > 0 });
  if (dmg > 0) g.hurtPlayer(b, dmg);
  if (b.cur === 'main' && b.mag <= 0) {
    if (pd < PISTOL_RANGE && b.pmag > 0) { b.cur = 'pistol'; b.shotT = 0.3; } // like a real player: swap instead of reloading under fire
    else botReload(g, b, 'main');
  } else if (b.cur === 'pistol' && b.pmag <= 0) {
    if (b.mag > 0) { b.cur = 'main'; b.shotT = 0.3; } else botReload(g, b, 'pistol');
  }
}
