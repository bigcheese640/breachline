import './ui/style.css';
import { Game } from './logic/game.js';
import { MAP_LIST, MAPS } from './logic/maps/index.js';
import { Renderer } from './render/renderer.js';
import { Hud } from './ui/hud.js';
import { Tips } from './ui/tips.js';
import { showMenu, showMaps, showPick, showPause, showDeploy, showReport, showOnline, showJoinCode, showWait, hideOverlay, setPreview } from './ui/menus.js';
import { NetSync } from './logic/netsync.js';
import { hostRoom, joinRoom, cleanCode } from './net.js';
import { initCG, cgRoom, cgLeft, cgInviteLink } from './crazygames.js';
import { Y8, initY8 } from './y8.js';
import { watchAway } from './logic/away.js';
import { renderMapPreviews, renderGunPreviews } from './render/previews.js';
import { MAIN_GUNS, WEAPONS } from './logic/weapons.js';
import { recordWin } from './logic/skins.js';
import { initAudio, muteAudio, playEvent } from './audio.js';
import { initTouch } from './ui/touch.js';
import { aimError, lookScale, pullStep } from './logic/aimassist.js';
import { loadSettings, saveSettings, GFX_IDS } from './settings.js';

const canvas = document.querySelector('#view'), S = loadSettings();
if (import.meta.env.DEV) { const q = new URLSearchParams(location.search).get('gfx'); if (GFX_IDS.includes(q)) S.gfx = q; } // dev: ?gfx=low for benchmarks (not saved)
const mapDef = MAPS[S.lastMap] || MAP_LIST[0];
const game = new Game({ mapDef, difficulty: S.difficulty, seed: (Math.random() * 2 ** 31) | 0 });
const renderer = new Renderer(canvas, S.gfx); renderer.setMap(game.world, mapDef.theme);
const hud = new Hud(document.querySelector('#hud')), tips = new Tips(document.querySelector('#hud'));
let unlocks = []; // skins unlocked since the match began (listed on the report)
let state = 'menu', last = 0, cancelPick = null, holdT = 0, online = null; // state: menu | pick | hold (round built, waiting for the click that gives mouse lock) | playing | paused | report; online = { link, sync } during an online match
const keys = {}, mouse = { fire: false, ads: false };
// Touch mode: on for a coarse main pointer, on the first finger, or (dev) #touch. No pointer lock there: rounds start straight away.
let touchMode = false;
const touch = initTouch({
  active: () => state === 'playing',
  onLook: (dx, dy) => lookBy(dx * 1.6, dy * 1.6), // phone drags feel slow at mouse scale
  onTap: a => { if (state !== 'playing') return; const i = game.input; if (a === 'reload') i.reload = true; else if (a === 'deploy') i.deploy = true; else i.slot = 'toggle'; },
  onPause: () => pause(),
});
function setTouch() { if (touchMode) return; touchMode = true; document.body.classList.add('touch'); }
if (matchMedia('(pointer: coarse)').matches || (import.meta.env.DEV && location.hash.includes('touch'))) setTouch();
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') setTouch(); }, { capture: true });
function assistTarget() { // aim help applies in touch mode, against the bot only (never online), with a clear line to it
  const p = game.player, b = game.bot;
  return touchMode && !game.remote && game.phase === 'live' && b?.hp > 0 && game.world.los(p.x, p.y, 1.6, b.x, b.y, b.z + 1.3) ? aimError(p, b) : null;
}
function lookBy(dx, dy) { // shared by mouse and touch drags
  const p = game.player, k = 0.0025 * S.sens * (p.ads ? 1 / game.weapon.adsZoom ** 0.5 : 1);
  const a = assistTarget(), m = a ? lookScale(a.err) : 1;
  p.yaw += dx * k * m; p.pitch = Math.max(-1.3, Math.min(1.3, p.pitch - dy * k * m));
}

function requestLock() { if (touchMode) return; try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* automation: no lock */ } }
function toMenu() { closeOnline(true); cancelPick?.(); clearTimeout(holdT); state = 'menu'; mouse.fire = mouse.ads = false; document.exitPointerLock?.(); hud.show(false); showMenu(S, { onGfx: () => location.reload(), onStart: () => showMaps(S, { onBack: toMenu, onPlay: m => startMatch(m) }), onPractice: () => showMaps(S, { practice: true, onBack: toMenu, onPlay: m => startMatch(m, true) }), onOnline: onlineMenu }); }
function startMatch(map = game.mapDef, practice = false) {
  initAudio(); S.lastMap = map.id; saveSettings(S);
  const diff = practice ? 'rookie' : S.difficulty;
  if (map.id !== game.mapDef.id) { game.loadMap(map, diff); renderer.setMap(game.world, map.theme); } else game.newMatch(diff);
  game.practice = practice; game.firstTo = S.firstTo;
  unlocks = []; hud.show(true); hud.reset(); tips.reset(); enterPick();
}
function enterPick() {
  state = 'pick'; mouse.fire = mouse.ads = false; document.exitPointerLock?.();
  cancelPick = showPick(S, game, { onSkin: (id, skin) => renderGunPreviews([id], (g, url) => setPreview('gun', g, url), renderer.q, { [id]: skin }), onPick: (id, side) => {
    if (!online) { game.pick(id, undefined, side); hold(); return; }
    online.sync.pickLocal(id); if (game.phase === 'pick') showWait({ title: 'WAITING FOR FRIEND', text: 'Your gun is locked in. The round starts when your friend has picked too.' }); // onStart (hold) takes over when both are in
  } });
}
// Round is built but frozen (the loop only runs the game while 'playing') until the mouse is locked. A click on LOCK IN gets the lock within a few ms; the 10 s auto-pick has no click, so the lock fails and the player must click CLICK TO DEPLOY first.
function go() { clearTimeout(holdT); if (state !== 'hold') return; touch.reset(); state = 'playing'; hideOverlay(); requestLock(); if (Y8 && away) pause(); }
function hold() {
  state = 'hold'; mouse.fire = mouse.ads = false; hideOverlay(); requestLock();
  if (touchMode) { go(); return; }
  holdT = setTimeout(() => { if (state !== 'hold') return; if (document.pointerLockElement === canvas) go(); else showDeploy({ onGo: go, online: !!online }); }, 200);
}
function pause() {
  if (state !== 'playing') return;
  state = 'paused'; mouse.fire = mouse.ads = false; document.exitPointerLock?.();
  showPause({ onResume: () => { state = 'playing'; hideOverlay(); requestLock(); }, onMenu: toMenu, online: !!online });
}
let away = false; // Y8 build: the player is in another tab or clicked outside the game. Their rules: pause and go silent (online the round goes on for the friend).
if (Y8) {
  watchAway(v => { away = v; muteAudio(v); if (v) pause(); });
  addEventListener('wheel', e => { if (state === 'playing') e.preventDefault(); }, { passive: false }); // switching guns must not scroll the Y8 page around the game
}
function endMatch() {
  state = 'report'; document.exitPointerLock?.(); hud.show(false);
  if (online) showReport(game, { online: true, unlocks, onAgain: () => { showWait({ title: 'WAITING FOR FRIEND', text: 'Rematch on the same map starts when your friend clicks PLAY AGAIN too.', onCancel: toMenu, cancelLabel: 'LEAVE' }); online.sync.wantAgain(); }, onMenu: toMenu });
  else {
    const r = (S.record[S.difficulty] ||= { w: 0, l: 0 }); game.won ? r.w++ : r.l++; S.tips = false; saveSettings(S); // tips are for the first match only
    showReport(game, { unlocks, onAgain: () => { startMatch(); }, onNext: () => { S.difficulty = game.nextDifficulty; startMatch(); }, onMenu: toMenu });
  }
}

// --- online 1v1 (room code over PeerJS; rules in logic/netsync.js)
function onlineMenu() { cgLeft(); showOnline({ onBack: toMenu, onHost: () => showMaps(S, { online: true, onBack: onlineMenu, onPlay: hostGame }), onJoin: () => showJoinCode({ onBack: onlineMenu, onJoin: joinGame }) }); }
function hostGame(map) {
  S.lastMap = map.id; saveSettings(S);
  let room = '';
  const cancel = hostRoom({
    onCode: code => {
      room = code; cgRoom(code, true); const link = cgInviteLink(code); // CrazyGames build only; null elsewhere
      showWait({ title: 'YOUR ROOM CODE', big: code, text: link ? 'Send your friend an invite link, or tell them: ONLINE, then JOIN, then type this code. Waiting for friend…' : 'Tell your friend: ONLINE, then JOIN, then type this code. Waiting for friend…', onCancel: () => { cancel(); onlineMenu(); },
        extra: link && { label: 'COPY INVITE LINK', onClick: b => navigator.clipboard.writeText(link).then(() => { b.textContent = 'LINK COPIED'; }, () => { b.textContent = 'COPY BLOCKED: USE INVITE BELOW THE GAME'; }) } });
    },
    onJoin: link => { cgRoom(room, false); startOnline(link, true, map); }, onError: m => showWait({ title: 'COULDN\'T START A ROOM', text: m, onCancel: onlineMenu, cancelLabel: 'BACK' }),
  });
  showWait({ title: 'CONNECTING…', text: 'Opening your room.', onCancel: () => { cancel(); onlineMenu(); } });
}
function joinGame(raw) {
  const code = cleanCode(raw), cancel = joinRoom(code, { onOpen: link => { cgRoom(code, false); startOnline(link, false); }, onError: m => showWait({ title: 'COULDN\'T JOIN', text: m, onCancel: onlineMenu, cancelLabel: 'BACK' }) });
  showWait({ title: 'CONNECTING…', text: 'Joining room ' + code + '…', onCancel: () => { cancel(); onlineMenu(); } });
}
function startOnline(link, host, map) {
  const sync = new NetSync(game, host, s => link.send(s), {
    onHello: id => beginOnline(MAPS[id]), onStart: hold, onLeave: friendLeft,
    onRestart: () => { unlocks = []; hud.reset(); enterPick(); },
  });
  online = { link, sync }; link.onMessage = raw => online?.sync.receive(raw); link.onClose = friendLeft;
  if (host) { sync.hello(map.id); beginOnline(map); } else showWait({ title: 'CONNECTED', text: 'Getting the map from your friend…' });
}
function beginOnline(map) { // host picks the map; both sides load it, then the usual gun pick starts the round
  initAudio(); game.practice = false;
  if (map.id !== game.mapDef.id) { game.loadMap(map); renderer.setMap(game.world, map.theme); } else game.newMatch();
  unlocks = []; hud.show(true); hud.reset(); tips.reset(); enterPick();
}
function closeOnline(tell) { cgLeft(); const o = online; if (!o) return; online = null; game.remote = false; game.slot = 0; if (tell) o.sync.bye(); o.link.close(); }
function friendLeft() {
  if (!online) return;
  closeOnline(false); cancelPick?.(); clearTimeout(holdT); state = 'menu'; mouse.fire = mouse.ads = false; document.exitPointerLock?.(); hud.show(false);
  showWait({ title: 'FRIEND LEFT', text: 'The other player left the match or lost connection.', onCancel: toMenu, cancelLabel: 'MAIN MENU' });
}
addEventListener('pagehide', () => closeOnline(true));

document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== canvas && state === 'playing') pause(); else if (document.pointerLockElement === canvas && state === 'hold') go(); });
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.code === 'Escape') pause();
  if (e.code === 'Enter' && state === 'paused') { state = 'playing'; hideOverlay(); requestLock(); }
  if (state !== 'playing' || e.repeat) return;
  const i = game.input;
  if (e.code === 'KeyR') i.reload = true; else if (e.code === 'KeyE') i.deploy = true;
  else if (e.code === 'Digit1') i.slot = 'main'; else if (e.code === 'Digit2') i.slot = 'pistol'; else if (e.code === 'KeyQ') i.slot = 'toggle';
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.fire = mouse.ads = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('mousedown', e => {
  if (state !== 'playing') return;
  if (!document.pointerLockElement) requestLock();
  if (e.button === 0) mouse.fire = true; if (e.button === 2) mouse.ads = true;
});
addEventListener('mouseup', e => { if (e.button === 0) mouse.fire = false; if (e.button === 2) mouse.ads = false; });
addEventListener('wheel', e => { if (state === 'playing' && e.deltaY) game.input.slot = 'toggle'; }, { passive: true });
addEventListener('mousemove', e => {
  if (state !== 'playing' || !(document.pointerLockElement === canvas || e.buttons)) return;
  const p = game.player, k = 0.0025 * S.sens * (p.ads ? 1 / game.weapon.adsZoom ** 0.5 : 1);
  p.yaw += e.movementX * k; p.pitch = Math.max(-1.3, Math.min(1.3, p.pitch - e.movementY * k));
});

function readInput(dt) {
  const i = game.input, p = game.player;
  i.f = !!(keys.KeyW) - !!(keys.KeyS); i.s = !!keys.KeyD - !!keys.KeyA;
  i.sprint = !!(keys.ShiftLeft || keys.ShiftRight); i.fire = mouse.fire || !!keys.Space; i.ads = mouse.ads;
  if (touchMode) { const t = touch.t; i.f = Math.max(-1, Math.min(1, i.f + t.f)); i.s = Math.max(-1, Math.min(1, i.s + t.s)); i.sprint ||= t.sprint; i.fire ||= t.fire; i.ads ||= t.ads;
    const a = t.fire && assistTarget(); if (a) { const n = pullStep(a, dt); p.yaw += n.yaw; p.pitch += n.pitch; } } // aim help: gentle pull while firing
  p.yaw += ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * 1.9 * dt;
  p.pitch = Math.max(-1.3, Math.min(1.3, p.pitch + ((keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0)) * 1.3 * dt));
}
function drain() {
  for (const e of game.events) {
    if (e.type === 'roundStart') { renderer.newRound(); for (const k of ['main', 'pistol']) { const id = game.player.guns[k].id; renderer.vm.setSkin(id, S.skin[id]); } }
    if (e.type === 'roundEnd' && e.won && !game.practice) { // practice rounds never count toward skins
      const got = recordWin(S, e.main, e.kill); saveSettings(S);
      for (const u of got) { unlocks.push(u); game.toast(`NEW SKIN: ${WEAPONS[u.gun].name} · ${u.skin.name}`); }
    }
    playEvent(e, game); renderer.onEvent(e, game); hud.event(e);
  }
  game.events.length = 0;
}
const STEP = 1 / 50, MAX_STEPS = 5; // longest logic step; a slow frame is split in equal steps so collision/steering behave the same at any frame rate. At most 5 steps (0.1 s) per frame: runs real-time down to 10 fps, a longer stall (tab in background) is dropped instead of spiralling
function step(dt) { // one tick of game logic (dev: also driven by a timer in a hidden tab, so two-tab online tests work)
  const run = state === 'playing' || (online && (state === 'hold' || state === 'paused')); // online the friend can't be frozen: the round keeps running behind the pause menu / deploy prompt
  if (run) {
    if (state === 'playing') readInput(dt); else Object.assign(game.input, { f: 0, s: 0, sprint: false, fire: false, ads: false });
    const n = Math.max(1, Math.ceil(dt / STEP - 1e-6)); for (let i = 0; i < n; i++) game.update(dt / n);
    online?.sync.onEvents(game.events); drain();
    if (game.phase === 'pick') enterPick(); else if (game.phase === 'matchEnd') endMatch();
  } else if (online) { online.sync.onEvents(game.events); drain(); } // friend's cover hits etc. arriving while a menu is up
  online?.sync.update(dt);
}
function frame(t) {
  const dt = Math.min(MAX_STEPS * STEP, (t - last) / 1000 || 0); last = t;
  step(dt);
  if (state === 'menu') game.player.yaw += dt * 0.08; // slow idle pan behind the menu
  touch.show(touchMode && state === 'playing');
  renderer.vm.root.parent.visible = state === 'playing' || state === 'paused' || state === 'hold';
  renderer.frame(game, dt);
  if (state !== 'menu') { hud.update(game, dt, renderer.fov); tips.update(game, state === 'playing' ? dt : 0, S.tips && !online); }
  requestAnimationFrame(frame);
}
toMenu(); requestAnimationFrame(frame);
initCG().then(cg => { // CrazyGames: open invites straight into the room; "instant multiplayer" opens a room on the last map
  if (!cg) return;
  cg.addJoinRoomListener(p => { if (p?.room) { toMenu(); joinGame(p.room); } });
  const room = cg.getInviteParam('room');
  if (room) joinGame(room); else if (cg.isInstantMultiplayer) hostGame(MAPS[S.lastMap] || MAP_LIST[0]);
});
initY8();
if (import.meta.env.DEV || Y8) { // hidden tabs get no animation frames: keep the logic and the network running, so an online friend isn't left with a frozen rival (and two-tab tests work)
  let lastT = performance.now(); setInterval(() => { const t = performance.now(), el = Math.min(2, (t - lastT) / 1000); lastT = t; if (document.hidden) for (let x = 0; x < el; x += 0.05) step(0.05); }, 250);
}
// Gallery pictures: render each map and gun once, right after the menu is up.
setTimeout(async () => { await renderGunPreviews(MAIN_GUNS, (id, url) => setPreview('gun', id, url), renderer.q, S.skin); await renderMapPreviews(MAP_LIST, (id, url) => setPreview('map', id, url), renderer.q); }, 30);

// Dev-only handle for console testing: __bl.startMatch('elite', 'docks'); __bl.pick('sniper'); __bl.nearBot(); __bl.game.bot ...
if (import.meta.env.DEV) {
  window.__bl = {
    game, renderer, hud, S, mouse, keys,
    get state() { return state; }, get net() { return online; },
    startMatch(d, mapId) {
      if (d) S.difficulty = d; game.firstTo = S.firstTo; const m = MAPS[mapId] || game.mapDef;
      if (m.id !== game.mapDef.id) { game.loadMap(m, S.difficulty); renderer.setMap(game.world, m.theme); } else game.newMatch(S.difficulty);
      hud.show(true); hud.reset(); hideOverlay(); cancelPick?.(); initAudio(); state = 'playing'; return this;
    },
    pick(gun = 'rifle', side) { cancelPick?.(); game.pick(gun, undefined, side); state = 'playing'; hideOverlay(); drain(); return this; },
    aimAtBot() { const p = game.player, b = game.bot; p.yaw = Math.atan2(b.y - p.y, b.x - p.x); p.pitch = Math.atan2(b.z + 1.1 - (p.z + 1.6), Math.hypot(b.x - p.x, b.y - p.y)); },
    teleport(x, y) { Object.assign(game.player, { x, y, z: game.world.floorAt(x, y) }); },
    nearBot(d = 7) { // stand an open cell ~d from the rival with a clear line to it, and face it
      const W = game.world, b = game.bot; let best = null;
      for (let y = 0; y < W.H; y++) for (let x = 0; x < W.W; x++) if (W.isOpen(x, y) && Math.abs(W.base[y * W.W + x] - b.z) < 0.3) {
        const dd = Math.hypot(x + 0.5 - b.x, y + 0.5 - b.y); if (W.los(x + 0.5, y + 0.5, 1.6, b.x, b.y, b.z + 1.3) && (!best || Math.abs(dd - d) < Math.abs(best.dd - d))) best = { x: x + 0.5, y: y + 0.5, dd };
      }
      if (best) this.teleport(best.x, best.y); this.aimAtBot(); return best;
    },
    pause, toMenu,
  };
  if (location.hash.startsWith('#bench=')) import('./dev/bench.js').then(m => m.runBench(window.__bl, location.hash.slice(7).split('&')[0]));
  // http://localhost:5179/#play&gun=sniper&map=docks&near&ads&fire jumps straight into a round (handy for screenshots)
  if (location.hash.startsWith('#play')) {
    const q = Object.fromEntries(location.hash.slice(1).split('&').map(kv => kv.split('=')));
    window.__bl.startMatch(null, q.map).pick(q.gun || 'rifle', q.side); if ('near' in q) window.__bl.nearBot(+q.near || 7);
    if ('fire' in q) mouse.fire = true; if ('ads' in q) mouse.ads = true;
  }
}
