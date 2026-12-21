// Overlay screens: main menu, weapon pick (placeholder list, stage B turns it into a gallery), pause, match report.
import { DIFFICULTIES, DIFF_IDS } from '../logic/bot.js';
import { WEAPONS, MAIN_GUNS } from '../logic/weapons.js';
import { saveSettings } from '../settings.js';

const overlay = document.querySelector('#overlay');
const cap = s => s[0].toUpperCase() + s.slice(1);
export const hideOverlay = () => overlay.classList.add('hidden');
const show = html => { overlay.innerHTML = html; overlay.classList.remove('hidden'); return overlay; };
const bind = (sel, fn) => { const e = overlay.querySelector(sel); if (e) e.onclick = fn; return e; };

export function showMenu(S, { onStart }) {
  const rec = DIFF_IDS.filter(d => S.record[d]).map(d => `${DIFFICULTIES[d].label} ${S.record[d].w}W–${S.record[d].l}L`).join(' · ');
  show(`<section class="card"><div class="eyebrow">DELTA SECTOR / OFFLINE OPERATIONS</div><h1>BREACHLINE</h1>
<p>A best-of-five tactical duel. Break through cover, use the ledges, pick a gun before every round and beat the rival to three wins.</p>
<div class="controls"><span><strong>WASD</strong> Move</span><span><strong>MOUSE</strong> Aim</span><span><strong>LMB</strong> Fire</span><span><strong>RMB</strong> Aim down sights</span><span><strong>R</strong> Reload</span><span><strong>E</strong> Deploy cover</span><span><strong>SHIFT</strong> Sprint</span><span><strong>1 / 2 / Q / WHEEL</strong> Switch gun</span><span><strong>ARROWS</strong> Look (no mouse lock)</span><span><strong>ESC</strong> Pause</span></div>
<button id="start">START</button>
<div class="settings"><label>Difficulty <select id="difficulty">${DIFF_IDS.map(d => `<option value="${d}"${d === S.difficulty ? ' selected' : ''}>${DIFFICULTIES[d].label}</option>`).join('')}</select></label>
<label>Mouse <input id="sens" type="range" min="0.3" max="2.5" step="0.05" value="${S.sens}"><output id="sensOut">${S.sens.toFixed(2)}</output></label></div>
<p class="small">First to three round wins${rec ? ' · Record: ' + rec : ''}</p></section>`);
  const sel = overlay.querySelector('#difficulty'), sens = overlay.querySelector('#sens');
  sel.onchange = () => { S.difficulty = sel.value; saveSettings(S); };
  sens.oninput = () => { S.sens = +sens.value; overlay.querySelector('#sensOut').textContent = S.sens.toFixed(2); saveSettings(S); };
  bind('#start', onStart).focus();
}

// Weapon pick between rounds. Auto-picks the highlighted gun when the timer runs out. Returns a cancel function.
export function showPick(S, game, { onPick }) {
  let sel = S.lastGun, t = 10, done = false;
  const row = id => { const w = WEAPONS[id]; return `<button data-id="${id}"${id === sel ? ' class="sel"' : ''}>${w.name.toUpperCase()}<span>DMG ${w.damage}${w.pellets > 1 ? '×' + w.pellets : ''} · ${Math.round(60 / w.fireDelay)} RPM · MAG ${w.mag}</span></button>`; };
  show(`<section class="card"><div class="eyebrow">ROUND ${game.round} · SCORE ${game.wins}–${game.losses}</div><h2>CHOOSE YOUR GUN</h2>
<p>Pistol is always on your hip (key 2). Enter to confirm.</p><div class="picks">${MAIN_GUNS.map(row).join('')}</div><p class="small" id="pt"></p></section>`);
  const pick = id => { if (done) return; done = true; clearInterval(iv); removeEventListener('keydown', key); S.lastGun = id; saveSettings(S); onPick(id); };
  const mark = () => overlay.querySelectorAll('.picks button').forEach(b => b.classList.toggle('sel', b.dataset.id === sel));
  overlay.querySelectorAll('.picks button').forEach(b => { b.onclick = () => pick(b.dataset.id); b.onmouseenter = () => { sel = b.dataset.id; mark(); }; });
  const key = e => {
    const i = MAIN_GUNS.indexOf(sel);
    if (e.code === 'Enter' || e.code === 'Space') pick(sel);
    else if (e.code === 'ArrowDown' || e.code === 'ArrowRight' || e.code === 'KeyD') { sel = MAIN_GUNS[(i + 1) % MAIN_GUNS.length]; mark(); }
    else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft' || e.code === 'KeyA') { sel = MAIN_GUNS[(i + MAIN_GUNS.length - 1) % MAIN_GUNS.length]; mark(); }
  };
  addEventListener('keydown', key);
  const tick = () => { overlay.querySelector('#pt').textContent = `Auto-pick in ${t}s`; };
  const iv = setInterval(() => { t--; if (t <= 0) pick(sel); else tick(); }, 1000); tick();
  return () => { done = true; clearInterval(iv); removeEventListener('keydown', key); };
}

export function showPause({ onResume, onMenu }) {
  show(`<section class="card"><div class="eyebrow">DELTA SECTOR / OPS</div><h2>OPERATION PAUSED</h2><p>Resume when you are ready. Your progress is held.</p><button id="resume">RESUME</button><button id="menu" class="alt">MAIN MENU</button></section>`);
  bind('#resume', onResume).focus(); bind('#menu', onMenu);
}

export function showReport(game, { onAgain, onMenu }) {
  const s = game.stats, won = game.wins >= 3, acc = s.shots ? Math.round((s.hits / s.shots) * 100) : 0;
  show(`<section class="card"><div class="eyebrow">DELTA SECTOR / MATCH REPORT</div><h2>${won ? 'MATCH WON' : 'MATCH LOST'}</h2>
<p>${won ? 'Victory secured.' : 'Ready for another duel?'} (${DIFFICULTIES[game.difficulty].label})</p>
<div class="stats"><span>Rounds <b>${game.wins} – ${game.losses}</b></span><span>Accuracy <b>${acc}%</b></span><span>Headshots <b>${s.headshots}</b></span><span>Shots fired <b>${s.shots}</b></span><span>Damage dealt <b>${Math.round(s.dealt)}</b></span><span>Damage taken <b>${Math.round(s.taken)}</b></span></div>
<button id="again">PLAY AGAIN</button><button id="menu" class="alt">MAIN MENU</button></section>`);
  bind('#again', onAgain).focus(); bind('#menu', onMenu);
}
