// Bot AI (port of the legacy bot + weapons + 4 difficulties). Runs inside Game.update.
import { WEAPONS, falloff } from './weapons.js';
import { EYE, BOT_R } from './world.js';

// shotDelay = seconds between shots for a rifle-speed gun (scaled by weapon.botDelay). Tuned with `npm test`.
export const DIFFICULTIES = {
  rookie: { label: 'Rookie', aim: 0.5, shotDelay: 0.28, react: 0.75, speed: 1.9, head: 0.04, sight: 24 },
  standard: { label: 'Standard', aim: 0.71, shotDelay: 0.2, react: 0.55, speed: 2.4, head: 0.1, sight: 16 },
  veteran: { label: 'Veteran', aim: 0.77, shotDelay: 0.17, react: 0.42, speed: 2.8, head: 0.15, sight: 16 },
  elite: { label: 'Elite', aim: 0.8, shotDelay: 0.13, react: 0.36, speed: 3.0, head: 0.25, sight: 16 },
};
export const DIFF_IDS = Object.keys(DIFFICULTIES);
const PISTOL_RANGE = 9; // empty main gun + target closer than this -> draw the pistol
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function makeBot(spawn, wid, diffId, rng) {
  const D = DIFFICULTIES[diffId], w = WEAPONS[wid];
  return { x: spawn.x, y: spawn.y, z: 0, yaw: spawn.yaw, hp: 100, wid, cur: 'main', mag: w.mag, magSize: w.mag, res: w.reserve, pmag: WEAPONS.pistol.mag, pres: WEAPONS.pistol.reserve, reload: 0, reloadWhat: 'main',
    shotT: D.shotDelay * w.botDelay, hit: 0, flash: 0, reveal: 0, stepT: 0, spotted: false, phase: rng() * 6.28,
    wp: null, pathT: 0, viaCover: false, nextIsCover: false, noPath: false, idleT: 0, sees: false,
    lostT: 9, flipT: 9, repo: 0, noRet: 0, sdir: rng() < 0.5 ? 1 : -1, sT: 1.25, straight: true, want: false, wantD: 0, wT: 0, wWant: 0, wMoved: 0, unstick: 0, stuckN: 0, nT: 0, nI: 0, hx: new Float32Array(20), hy: new Float32Array(20), hw: new Float32Array(20) };
}

export function botUpdate(g, dt) {
  const b = g.bot, p = g.player, w = WEAPONS[b.cur === 'pistol' ? 'pistol' : b.wid], D = DIFFICULTIES[g.difficulty], W = g.world;
  b.hit = Math.max(0, b.hit - dt); b.flash = Math.max(0, b.flash - dt); b.reveal = Math.max(0, b.reveal - dt); b.shotT -= dt; b.bloom = Math.max(0, (b.bloom || 0) - dt * 0.5); b.pathT -= dt; b.unstick = Math.max(0, b.unstick - dt);
  if (b.reload > 0 && (b.reload -= dt) <= 0) {
    if (b.reloadWhat === 'pistol') { const n = Math.min(WEAPONS.pistol.mag - b.pmag, b.pres); b.pmag += n; b.pres -= n; }
    else if (b.reloadWhat === 'scrounge') { b.pmag = WEAPONS.pistol.mag; b.cur = 'pistol'; } // completely dry: finds one pistol magazine on the floor, then fights on with that
    else { const n = Math.min(b.magSize - b.mag, b.res); b.mag += n; b.res -= n; if (b.cur === 'pistol') { b.cur = 'main'; b.shotT = Math.max(b.shotT, 0.3); } }
    g.emit({ type: 'sound', src: b, kind: 'botReloaded' });
  }
  const px = b.x, py = b.y, pd0 = Math.hypot(p.x - b.x, p.y - b.y);
  if (b.cur === 'pistol' && b.mag <= 0 && b.res > 0 && b.reload <= 0 && (!b.sees || pd0 >= PISTOL_RANGE)) botReload(g, b, 'main'); // nobody close: reload the main gun
  const pd = Math.hypot(p.x - b.x, p.y - b.y);
  const los = W.los(b.x, b.y, b.z + EYE, p.x, p.y, p.z + EYE);
  const sees = b.sees = pd < D.sight && los;
  const inView = los && Math.abs(angle(Math.atan2(b.y - p.y, b.x - p.x) - p.yaw)) < 0.75;
  b.inView = inView;
  if (inView) b.reveal = Math.max(b.reveal, 0.6);
  const speed = D.speed * (w.moveMult || 1);
  b.want = false; b.sT -= dt;
  if (sees) { if (!b.spotted) { b.spotted = true; b.shotT = Math.max(b.shotT, D.react); } b.lostT = 0; } // reaction time: no instant shot when you peek
  else { b.lostT += dt; if (b.lostT > 0.5) b.spotted = false; } // a flicker of lost sight doesn't re-arm the reaction time (else strafing past a crate edge kept it from ever firing)
  if (sees || (b.lostT < 0.5 && pd < D.sight)) { // keeps fighting for half a second after sight is lost, so a flickering line of sight doesn't make it dither between two behaviours
    const a = Math.atan2(p.y - b.y, p.x - b.x);
    b.yaw = a;
    if (b.unstick > 0) botUnstick(b, speed, dt);
    else {
      if (b.sT <= 0) { b.sdir = -b.sdir; b.sT = 1.25; }
      b.flipT += dt; b.repo = Math.max(0, b.repo - dt); b.noRet = Math.max(0, b.noRet - dt);
      const pref = w.botPref, fwd = pd > pref * 1.15 || (b.repo > 0 && pd > pref * 0.6) ? 0.85 : pd < pref * 0.42 && b.noRet <= 0 ? -0.6 : 0, strafeK = b.repo > 0 && fwd > 0 ? 0 : 1;
      let fx = Math.cos(a), fy = Math.sin(a), sx = -fy * b.sdir * strafeK, sy = fx * b.sdir * strafeK;
      if (fwd > 0) { // walking toward you: if a crate/pillar is in the straight line, follow the path instead (re-checked 5x a second)
        if (b.pathT <= 0) { b.straight = W.walkLine(b.x, b.y, p.x, p.y, BOT_R, b.z); b.pathT = 0.2; if (!b.straight) { const r = W.path(b.x, b.y, p.x, p.y, BOT_R); b.wp = r && r.len > 0 ? r.first : null; } }
        if (!b.straight && b.wp) { const dx = b.wp[0] - b.x, dy = b.wp[1] - b.y, d = Math.hypot(dx, dy) || 1; fx = dx / d; fy = dy / d; }
      }
      const x0 = b.x, y0 = b.y;
      W.step(b, (fx * fwd + sx) * speed * dt, (fy * fwd + sy) * speed * dt, BOT_R);
      b.wantD += Math.hypot(fx * fwd + sx, fy * fwd + sy) * speed * dt; b.want = fwd !== 0; // pure strafing at the preferred range is a standoff, not an attempt to get somewhere
      if (fwd < 0 && (b.x - x0) * fx + (b.y - y0) * fy > fwd * 0.3 * speed * dt) b.noRet = 1.2; // backed into a wall/crate: stop trying to retreat and fight from here
      if (strafeK && (b.x - x0) * sx + (b.y - y0) * sy < 0.3 * speed * dt) { // strafe blocked: go the other way; blocked again within 0.8 s = boxed in, so walk the path toward you for a second
        b.sdir = -b.sdir; b.sT = 1.25; if (b.flipT < 0.8) { b.repo = 1; b.pathT = 0; } b.flipT = 0;
      }
    }
    if (sees && b.shotT <= 0 && b.reload <= 0) botFire(g, pd);
  } else {
    if (b.unstick > 0) botUnstick(b, speed, dt); else botRoute(g, speed, dt, los, pd);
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
    if (ci >= 0) {
      if ((b.cur === 'pistol' ? b.pmag : b.mag) <= 0) botRearm(g, b, pd); // nothing in the gun: swap/reload first (a shot costs a bullet)
      else { const broke = W.damageCover(ci, 26); b.shotT = 0.7; if (b.cur === 'pistol') b.pmag--; else b.mag--; g.emit({ type: 'coverHit', i: ci, broke, by: 'bot' }); botRearm(g, b, pd); }
    }
  }
  const moved = Math.hypot(b.x - px, b.y - py);
  b.stepT += moved;
  if (b.stepT > 0.85) { b.stepT = 0; g.emit({ type: 'sound', src: b, kind: 'botStep' }); }
  b.idleT = !sees && moved < 0.2 * speed * dt ? b.idleT + dt : 0;
  // Watchdog: wanted to move for 0.4 s but barely got anywhere (caught on a corner, pinned): re-path, flip strafe, and step back to the cell centre for a moment.
  b.wT += dt; b.wWant += b.wantD; b.wMoved += moved; b.wantD = 0;
  if (b.wT >= 0.4) {
    if (b.wWant > 0.5 * speed * b.wT && b.wMoved < 0.25 * b.wWant) { b.unstick = 0.4; b.pathT = 0; b.wp = null; b.sdir = -b.sdir; b.sT = 1.25; b.stuckN++; }
    b.wT = b.wWant = b.wMoved = 0;
  }
  // Second watchdog on NET progress over 2 s (catches ping-pong loops the first one can't see): it tried to move the whole time but ended up within 0.4 of where it was.
  b.nT += dt;
  if (b.nT >= 0.1) {
    b.nT = 0; const k = b.nI++ % 20; b.hx[k] = b.x; b.hy[k] = b.y; b.hw[k] = b.want ? 1 : 0;
    if (b.nI >= 20) {
      const o = b.nI % 20; let w = 0; for (let j = 0; j < 20; j++) w += b.hw[j];
      if (w >= 19 && Math.hypot(b.x - b.hx[o], b.y - b.hy[o]) < 0.4) { b.unstick = 0.5; b.repo = 1.5; b.noRet = 0; b.pathT = 0; b.wp = null; b.sdir = -b.sdir; b.sT = 1.25; b.stuckN++; b.nI = 0; }
    }
  }
}

function botUnstick(b, speed, dt) { // walk to the middle of the current cell (always free), then the normal logic re-plans from there
  const cx = Math.floor(b.x) + 0.5, cy = Math.floor(b.y) + 0.5, dx = cx - b.x, dy = cy - b.y, d = Math.hypot(dx, dy);
  if (d < 0.04) return;
  const k = Math.min(1, speed * dt / d); b.x += dx * k; b.y += dy * k; // straight to the centre; no collision test needed inside the bot's own open cell
  b.want = true; b.wantD += speed * dt;
}

function botRoute(g, speed, dt, los, pd) {
  const b = g.bot, p = g.player, W = g.world;
  let tx, ty;
  if (los && W.walkLine(b.x, b.y, p.x, p.y, BOT_R, b.z)) { tx = p.x; ty = p.y; b.nextIsCover = false; b.noPath = false; } // clear straight walk
  else {
    if (b.pathT <= 0 || !b.wp || (Math.floor(b.x) === Math.floor(b.wp[0]) && Math.floor(b.y) === Math.floor(b.wp[1]))) {
      const r = W.path(b.x, b.y, p.x, p.y, BOT_R);
      b.pathT = 0.2; b.noPath = !r;
      if (r) { b.wp = r.first; b.nextIsCover = !!r.nextIsCover; if (r.len === 0) b.wp = [p.x, p.y]; } else b.wp = null;
    }
    if (!b.wp) return;
    [tx, ty] = b.wp;
  }
  let dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy);
  if (d < 0.25) return;
  b.yaw = Math.atan2(dy, dx);
  if (b.nextIsCover && d < 1.0) return; // wait for the cover to break
  if (!W.walkLine(b.x, b.y, tx, ty, BOT_R, b.z)) { // would clip a pillar corner: first slide to the middle of this cell, then go (cell centres are always corner-safe)
    const cx = Math.floor(b.x) + 0.5, cy = Math.floor(b.y) + 0.5;
    if (Math.hypot(cx - b.x, cy - b.y) > 0.06) { dx = cx - b.x; dy = cy - b.y; d = Math.hypot(dx, dy); }
  }
  W.step(b, (dx / d) * speed * dt, (dy / d) * speed * dt, BOT_R);
  b.want = true; b.wantD += speed * dt;
}

function botReload(g, b, what) {
  b.burstLeft = 0;
  b.reload = what === 'scrounge' ? 4 : WEAPONS[what === 'pistol' ? 'pistol' : b.wid].reload * 1.6; b.reloadWhat = what;
  g.emit({ type: 'sound', src: b, kind: 'botReload' });
  if (b.inView) g.toast('RIVAL RELOADING — PUSH');
}
function botFire(g, pd) {
  const b = g.bot, p = g.player, w = WEAPONS[b.cur === 'pistol' ? 'pistol' : b.wid], D = DIFFICULTIES[g.difficulty], rng = g.rng;
  b.shotT = D.shotDelay * w.botDelay * (0.85 + rng() * 0.3);
  if (w.burst && b.cur === 'main') { // fire in bursts at the same average rate: short gaps, then a longer pause
    b.burstLeft = b.burstLeft > 0 ? b.burstLeft - 1 : w.burst - 1;
    b.shotT = b.burstLeft > 0 ? w.burstGap : b.shotT * w.burst * 1.2 - w.burstGap * (w.burst - 1); // 1.2: bursts land together, so a slightly longer pause keeps balance
  } else b.burstLeft = 0;
  if (b.cur === 'pistol') b.pmag--; else b.mag--;
  b.flash = 0.08; b.reveal = 1.5;
  const range = 1 - 0.5 * clamp((pd - w.falloffStart) / (w.falloffEnd - w.falloffStart), 0, 1);
  const far = w.adsZoom >= 3 ? 1 : Math.max(0.45, 1 - 0.03 * Math.max(0, pd - 8)); // long shots are harder (not for the sniper)
  const bloom = w.bloom && b.cur === 'main' ? (b.bloom = Math.min(0.25, (b.bloom || 0) + 0.02)) : 0; // LMG: long sprays get less accurate
  const chance = Math.max(0.05, D.aim * (g.mapDef.botAim || 1) * range * far * (1 - bloom) - (p.sprintNow ? 0.2 : p.movedNow ? 0.08 : 0)); // moving targets are harder to hit
  let dmg = 0;
  for (let k = 0; k < w.pellets; k++) if (rng() < chance) dmg += w.damage * falloff(w, pd) * (rng() < D.head ? w.headMult : 1);
  g.emit({ type: 'sound', src: b, kind: 'botShot', id: w.id, hit: dmg > 0 });
  if (dmg > 0) g.hurtPlayer(b, dmg);
  botRearm(g, b, pd);
}
// Called after any shot: if the gun in hand is empty, swap / reload / (completely dry) scrounge, so the bot never just stands there.
function botRearm(g, b, pd) {
  if (b.cur === 'main' && b.mag <= 0) {
    if (b.pmag > 0 && (pd < PISTOL_RANGE || b.res <= 0)) { b.cur = 'pistol'; b.shotT = 0.3; } // like a real player: swap instead of reloading under fire (and always when the main gun has no reserve left)
    else if (b.res > 0) { botReload(g, b, 'main'); return; }
    else b.cur = 'pistol'; // no main ammo, empty pistol: reload/scrounge below
  }
  if (b.cur === 'pistol' && b.pmag <= 0) {
    if (b.mag > 0) { b.cur = 'main'; b.shotT = 0.3; } else if (b.pres > 0) botReload(g, b, 'pistol'); else if (b.res > 0) botReload(g, b, 'main'); else botReload(g, b, 'scrounge');
  }
}
