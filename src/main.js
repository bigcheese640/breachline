import './ui/style.css';
import { Game } from './logic/game.js';
import { MAP_LIST } from './logic/maps/index.js';
import { Renderer } from './render/renderer.js';
import { Hud } from './ui/hud.js';
import { showMenu, showPick, showPause, showReport, hideOverlay } from './ui/menus.js';
import { initAudio, playEvent } from './audio.js';
import { loadSettings, saveSettings } from './settings.js';

const canvas = document.querySelector('#view'), S = loadSettings();
const mapDef = MAP_LIST[0];
const game = new Game({ mapDef, difficulty: S.difficulty, seed: (Math.random() * 2 ** 31) | 0 });
const renderer = new Renderer(canvas); renderer.setMap(game.world, mapDef.theme);
const hud = new Hud(document.querySelector('#hud'));
let state = 'menu', last = 0, cancelPick = null; // menu | pick | playing | paused | report
const keys = {}, mouse = { fire: false, ads: false };

function requestLock() { try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* automation: no lock */ } }
function toMenu() { cancelPick?.(); state = 'menu'; mouse.fire = mouse.ads = false; document.exitPointerLock?.(); hud.show(false); showMenu(S, { onStart: startMatch }); }
function startMatch() {
  initAudio(); S.difficulty = overlayDifficulty(); saveSettings(S);
  game.newMatch(S.difficulty); hud.show(true); hud.reset(); enterPick();
}
const overlayDifficulty = () => document.querySelector('#difficulty')?.value || S.difficulty;
function enterPick() {
  state = 'pick'; mouse.fire = mouse.ads = false; document.exitPointerLock?.();
  cancelPick = showPick(S, game, { onPick: id => { game.pick(id); state = 'playing'; hideOverlay(); requestLock(); } });
}
function pause() {
  if (state !== 'playing') return;
  state = 'paused'; mouse.fire = mouse.ads = false; document.exitPointerLock?.();
  showPause({ onResume: () => { state = 'playing'; hideOverlay(); requestLock(); }, onMenu: toMenu });
}
function endMatch() {
  state = 'report'; document.exitPointerLock?.(); hud.show(false);
  const won = game.wins >= 3, r = (S.record[S.difficulty] ||= { w: 0, l: 0 }); won ? r.w++ : r.l++; saveSettings(S);
  showReport(game, { onAgain: () => { startMatch(); }, onMenu: toMenu });
}

document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== canvas && state === 'playing') pause(); });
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
  p.yaw += ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * 1.9 * dt;
  p.pitch = Math.max(-1.3, Math.min(1.3, p.pitch + ((keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0)) * 1.3 * dt));
}
function drain() {
  for (const e of game.events) {
    if (e.type === 'roundStart') renderer.newRound();
    playEvent(e, game); renderer.onEvent(e, game); hud.event(e);
  }
  game.events.length = 0;
}
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  if (state === 'playing') {
    readInput(dt); game.update(dt); drain();
    if (game.phase === 'pick') enterPick(); else if (game.phase === 'matchEnd') endMatch();
  } else if (state === 'menu') game.player.yaw += dt * 0.08; // slow idle pan behind the menu
  renderer.vm.root.parent.visible = state === 'playing' || state === 'paused';
  renderer.frame(game, dt);
  if (state !== 'menu') hud.update(game, dt, renderer.fov);
  requestAnimationFrame(frame);
}
toMenu(); requestAnimationFrame(frame);

// Dev-only handle for console testing: __bl.startMatch('elite'); __bl.pick('sniper'); __bl.game.bot ...
if (import.meta.env.DEV) {
  window.__bl = {
    game, renderer, hud, S, mouse, keys,
    get state() { return state; },
    startMatch(d) { if (d) S.difficulty = d; game.newMatch(S.difficulty); hud.show(true); hud.reset(); hideOverlay(); cancelPick?.(); initAudio(); state = 'playing'; return this; },
    pick(gun = 'rifle') { cancelPick?.(); game.pick(gun); state = 'playing'; hideOverlay(); drain(); return this; },
    aimAtBot() { const p = game.player, b = game.bot; p.yaw = Math.atan2(b.y - p.y, b.x - p.x); p.pitch = Math.atan2(b.z + 1.1 - (p.z + 1.6), Math.hypot(b.x - p.x, b.y - p.y)); },
    teleport(x, y) { Object.assign(game.player, { x, y, z: game.world.floorAt(x, y) }); },
    pause, toMenu,
  };
  // http://localhost:5179/#play[=gun] jumps straight into a round (handy for screenshots)
  if (location.hash.startsWith('#play')) { const g = (location.hash.split('=')[1] || 'rifle').split('&')[0]; window.__bl.startMatch().pick(g); if (location.hash.includes('near')) { window.__bl.teleport(12.5, 8.5); window.__bl.aimAtBot(); } if (location.hash.includes('fire')) mouse.fire = true; }
}
