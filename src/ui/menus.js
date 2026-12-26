// Overlay screens: main menu, map gallery, weapon gallery, pause, match report.
import { DIFFICULTIES, DIFF_IDS } from '../logic/bot.js';
import { WEAPONS, MAIN_GUNS, SIDEARMS } from '../logic/weapons.js';
import { saveSettings, GFX_IDS } from '../settings.js';
import { MAP_LIST } from '../logic/maps/index.js';
import { createGallery } from './gallery.js';
import { SKINS, unlockedSkins, nextLock } from '../logic/skins.js';
import { MATCH_LENGTHS } from '../logic/game.js';

const overlay = document.querySelector('#overlay');
const cap = s => s[0].toUpperCase() + s.slice(1);
let cleanup = null; // tears down whatever the current screen set up (gallery key handlers, timers)
export const hideOverlay = () => { cleanup?.(); cleanup = null; overlay.classList.add('hidden'); };
const show = html => { cleanup?.(); cleanup = null; overlay.innerHTML = html; overlay.classList.remove('hidden'); overlay.classList.toggle('full', html.startsWith('<section class="wide"')); return overlay; };
// Preview pictures are rendered after load (render/previews.js). Cards use <img data-prev="map:id">; setPreview fills them in whenever they arrive.
const PREV = {};
export function setPreview(kind, id, url) { PREV[kind + ':' + id] = url; overlay.querySelectorAll(`img[data-prev="${kind}:${id}"]`).forEach(i => { i.src = url; i.classList.add('ready'); }); }
const img = (kind, id, alt) => `<img data-prev="${kind}:${id}" alt="${alt}" ${PREV[kind + ':' + id] ? `src="${PREV[kind + ':' + id]}" class="ready"` : ''}>`;
const bind = (sel, fn) => { const e = overlay.querySelector(sel); if (e) e.onclick = fn; return e; };

export function showMenu(S, { onStart, onPractice, onOnline, onGfx }) {
  const rec = DIFF_IDS.filter(d => S.record[d]).map(d => `${DIFFICULTIES[d].label} ${S.record[d].w}W–${S.record[d].l}L`).join(' · ');
  show(`<section class="card"><div class="eyebrow">DELTA SECTOR / OFFLINE OPERATIONS</div><h1>BREACHLINE</h1>
<p>A tactical duel. Break through cover, use the ledges, pick a gun before every round and beat the rival.</p>
<div class="controls"><span><strong>WASD</strong> Move</span><span><strong>MOUSE</strong> Aim</span><span><strong>LMB</strong> Fire</span><span><strong>RMB</strong> Aim down sights</span><span><strong>R</strong> Reload</span><span><strong>E</strong> Deploy cover</span><span><strong>SHIFT</strong> Sprint</span><span><strong>1 / 2 / Q / WHEEL</strong> Switch gun</span><span><strong>ARROWS</strong> Look (no mouse lock)</span><span><strong>ESC</strong> Pause</span></div>
<button id="start">START</button><button id="practice" class="alt" aria-label="Practice: endless rounds against a rival that barely hurts">PRACTICE</button><button id="online" class="alt" aria-label="Online: 1v1 against a friend with a room code">ONLINE</button>
<div class="settings"><label>Difficulty <select id="difficulty">${DIFF_IDS.map(d => `<option value="${d}"${d === S.difficulty ? ' selected' : ''}>${DIFFICULTIES[d].label}</option>`).join('')}</select></label>
<label>Match <select id="firstTo" aria-label="Match length: round wins needed against the bot">${MATCH_LENGTHS.map(n => `<option value="${n}"${n === S.firstTo ? ' selected' : ''}>First to ${n}</option>`).join('')}</select></label>
<label>Graphics <select id="gfx" aria-label="Graphics quality (reloads the page)">${GFX_IDS.map(g => `<option value="${g}"${g === S.gfx ? ' selected' : ''}>${cap(g)}</option>`).join('')}</select></label>
<label>Tips <input id="tips" type="checkbox"${S.tips ? ' checked' : ''} aria-label="Show how-to-play tips during the next match"></label>
<label>Look speed <input id="sens" type="range" min="0.3" max="2.5" step="0.05" value="${S.sens}"><output id="sensOut">${S.sens.toFixed(2)}</output></label></div>
${rec ? `<p class="small">Record: ${rec}</p>` : ''}</section>`);
  const sel = overlay.querySelector('#difficulty'), sens = overlay.querySelector('#sens');
  sel.onchange = () => { S.difficulty = sel.value; saveSettings(S); };
  overlay.querySelector('#firstTo').onchange = e => { S.firstTo = +e.target.value; saveSettings(S); };
  overlay.querySelector('#gfx').onchange = e => { S.gfx = e.target.value; saveSettings(S); onGfx?.(); }; // antialias can only change with a new WebGL context, so the page reloads
  overlay.querySelector('#tips').onchange = e => { S.tips = e.target.checked; saveSettings(S); };
  sens.oninput = () => { S.sens = +sens.value; overlay.querySelector('#sensOut').textContent = S.sens.toFixed(2); saveSettings(S); };
  bind('#practice', onPractice); bind('#online', onOnline);
  bind('#start', onStart).focus();
}

// Map gallery: shown after START. Enter / click the centre card = play it (difficulty comes from the main menu).
export function showMaps(S, { onBack, onPlay, practice = false, online = false }) {
  const startIdx = Math.max(0, MAP_LIST.findIndex(m => m.id === S.lastMap));
  show(`<section class="wide"><div class="eyebrow">MAP SELECT</div><h2>CHOOSE YOUR MAP</h2><div id="gal"></div>
<div class="actions"><button id="back" class="alt" aria-label="Back to main menu">&larr; BACK</button><button id="play">PLAY</button></div>
<p class="small">${online ? '<b>Online 1v1</b>: your friend plays the map you pick' : practice ? '<b>Practice</b>: endless rounds, the rival barely hurts' : `Difficulty: <b>${DIFFICULTIES[S.difficulty].label}</b>, first to <b>${S.firstTo}</b> (change them on the main menu)`} &middot; &larr; &rarr; or A / D, scroll, or drag &middot; Enter to play &middot; Esc to go back</p></section>`);
  const play = overlay.querySelector('#play'), cur = i => MAP_LIST[i];
  const label = i => { play.textContent = 'PLAY ' + cur(i).name.toUpperCase(); };
  const g = createGallery(overlay.querySelector('#gal'), {
    items: MAP_LIST, index: startIdx, label: 'Maps', noun: 'map', onChange: (_, i) => label(i), onSelect: m => onPlay(m),
    render: m => `<div class="shot">${img('map', m.id, 'Preview of ' + m.name)}</div><h3>${m.name}</h3><span class="chip">${m.tag}</span><p>${m.blurb}</p><small>${m.rows[0].length} &times; ${m.rows.length} cells</small>`,
  });
  label(g.index);
  const esc = e => { if (e.code === 'Escape') onBack(); };
  addEventListener('keydown', esc);
  cleanup = () => { g.destroy(); removeEventListener('keydown', esc); };
  play.onclick = () => onPlay(cur(g.index)); bind('#back', onBack);
}

// Five bars per gun, all computed from the weapons table (0..1 of a sensible maximum).
export function gunStats(w) {
  const c = v => Math.max(0.05, Math.min(1, v)), perShot = w.damage * (w.pellets > 1 ? w.pellets * 0.6 : 1);
  return [['Damage', c(perShot / 90)], ['Fire rate', c(1 / w.fireDelay / 15)], ['Range', c(w.falloffEnd / 40)], ['Mobility', c((w.moveMult - 0.7) / 0.5)], ['Mag size', c(w.mag / 25)]];
}
// Weapon gallery between rounds. Last pick pre-selected. Auto-picks the centred gun when the 10 s run out. Returns a cancel function.
export function showPick(S, game, { onPick, onSkin }) {
  const TOTAL = 10; let t = TOTAL, done = false;
  show(`<section class="wide"><div class="eyebrow">ROUND ${game.round} &middot; SCORE ${game.wins}&ndash;${game.losses}</div><h2>CHOOSE YOUR GUN</h2><div id="gal"></div>
<div class="timer" role="timer"><i id="tbar"></i><span id="pt"></span></div>
<div class="actions"><button id="skin" class="alt"></button><button id="side" class="alt"></button><button id="sskin" class="alt"></button><button id="lock">LOCK IN</button></div>
<p class="small" id="skinHint"></p>
<p class="small">Sidearm on your hip (2) &middot; &larr; &rarr; or A / D, scroll, or drag &middot; Enter to lock in</p></section>`);
  const lock = overlay.querySelector('#lock'), bar = overlay.querySelector('#tbar'), pt = overlay.querySelector('#pt');
  const skinBtn = overlay.querySelector('#skin'), hint = overlay.querySelector('#skinHint');
  const gunName = i => WEAPONS[MAIN_GUNS[i]].name.toUpperCase();
  const finish = id => { if (done) return; done = true; clearInterval(iv); g.destroy(); S.lastGun = id; saveSettings(S); onPick(id, S.lastSide); };
  const g = createGallery(overlay.querySelector('#gal'), {
    items: MAIN_GUNS.map(id => WEAPONS[id]), index: Math.max(0, MAIN_GUNS.indexOf(S.lastGun)), label: 'Guns', noun: 'gun',
    onChange: (_, i) => { lock.textContent = 'LOCK IN ' + gunName(i); skinTxt(i); }, onSelect: w => finish(w.id),
    render: w => `<div class="shot gun">${img('gun', w.id, 'Rendered ' + w.name)}</div><h3>${w.name}</h3><p class="role">${w.role}</p>
<div class="bars">${gunStats(w).map(([n, v]) => `<div class="bar"><span>${n}</span><i><b style="width:${Math.round(v * 100)}%"></b></i></div>`).join('')}</div>
<small>${w.damage}${w.pellets > 1 ? '&times;' + w.pellets : ''} dmg &middot; ${Math.round(60 / w.fireDelay)} rpm &middot; mag ${w.mag}</small>`,
  });
  const side = overlay.querySelector('#side'), sideTxt = () => { side.textContent = 'SIDEARM: ' + WEAPONS[S.lastSide].name.toUpperCase(); };
  side.onclick = () => { S.lastSide = SIDEARMS[(SIDEARMS.indexOf(S.lastSide) + 1) % SIDEARMS.length]; saveSettings(S); sideTxt(); sskinTxt(); }; sideTxt();
  const sskin = overlay.querySelector('#sskin'), sskinTxt = () => { sskin.textContent = 'SIDEARM SKIN: ' + SKINS.find(k => k.id === (S.skin[S.lastSide] || 'default')).name.toUpperCase(); };
  sskin.onclick = () => { cycleSkin(S.lastSide); sskinTxt(); }; sskinTxt();
  // SKIN cycles the centred gun's unlocked skins; the hint names the next lock.
  function skinTxt(i = g.index) {
    const id = MAIN_GUNS[i], cur = S.skin[id] || 'default', nl = nextLock(S, id);
    skinBtn.textContent = 'SKIN: ' + SKINS.find(k => k.id === cur).name.toUpperCase();
    hint.textContent = nl ? `${nl.skin.name}: ${nl.more} more ${WEAPONS[id].name} win${nl.more > 1 ? 's' : ''}` : `All ${WEAPONS[id].name} skins unlocked`;
  }
  const cycleSkin = id => { const open = unlockedSkins(S, id), i = open.findIndex(k => k.id === (S.skin[id] || 'default')), nx = open[(i + 1) % open.length].id; S.skin[id] = nx; saveSettings(S); return nx; };
  skinBtn.onclick = () => { const id = MAIN_GUNS[g.index]; onSkin?.(id, cycleSkin(id)); skinTxt(); };
  skinTxt();
  lock.textContent = 'LOCK IN ' + gunName(g.index); lock.onclick = () => finish(MAIN_GUNS[g.index]);
  const tick = () => { bar.style.width = (t / TOTAL * 100) + '%'; pt.textContent = `AUTO-PICK ${gunName(g.index)} IN ${Math.max(0, Math.ceil(t))}s`; };
  const iv = setInterval(() => { t -= 0.1; if (t <= 0) finish(MAIN_GUNS[g.index]); else tick(); }, 100); tick();
  cleanup = () => { done = true; clearInterval(iv); g.destroy(); };
  return () => { cleanup?.(); cleanup = null; };
}

export function showPause({ onResume, onMenu, online = false }) {
  show(`<section class="card"><div class="eyebrow">DELTA SECTOR / OPS</div><h2>OPERATION PAUSED</h2><p>${online ? 'Online: the match keeps running while this is open. MAIN MENU leaves the match.' : 'Resume when you are ready. Your progress is held.'}</p><button id="resume">RESUME</button><button id="menu" class="alt">${online ? 'LEAVE MATCH' : 'MAIN MENU'}</button></section>`);
  bind('#resume', onResume).focus(); bind('#menu', onMenu);
}

// Shown when a round is ready but the browser has not given us the mouse (auto-picked gun: no click happened). The game stays frozen until onGo.
export function showDeploy({ onGo, online = false }) {
  show(`<section class="card"><div class="eyebrow">ROUND READY</div><h2>CLICK TO DEPLOY</h2><p>Click the button (or press Enter) to lock the mouse and start the round. ${online ? 'Your friend may already be moving, so be quick.' : 'The rival is waiting.'}</p><button id="go">CLICK TO DEPLOY</button></section>`);
  bind('#go', onGo).focus();
}

export function showReport(game, { onAgain, onNext, onMenu, online = false, unlocks = [] }) {
  const s = game.stats, won = game.won, next = game.nextDifficulty, nm = id => (WEAPONS[id]?.name || '–').toUpperCase(), them = online ? 'FRIEND' : 'RIVAL',
    best = Object.entries(s.byGun).sort((a, b) => b[1] - a[1])[0],
    rows = s.rounds.map(r => `<tr><td>${r.round}</td><td class="${r.won ? 'w' : 'l'}">${r.won ? 'WON' : 'LOST'}</td><td>${nm(r.gun)}</td><td>${r.killGun ? (r.won ? 'YOU' : them) + ' · ' + nm(r.killGun) + (r.head ? ' · HEAD' : '') : '–'}</td></tr>`).join(''), acc = s.shots ? Math.round((s.hits / s.shots) * 100) : 0;
  show(`<section class="card"><div class="eyebrow">DELTA SECTOR / MATCH REPORT</div><h2>${won ? 'MATCH WON' : 'MATCH LOST'}</h2>
<p>${won ? 'Victory secured.' : 'Ready for another duel?'} (${online ? 'online vs friend' : DIFFICULTIES[game.difficulty].label})</p>
<div class="stats"><span>Rounds <b>${game.wins} – ${game.losses}</b></span><span>Accuracy <b>${acc}%</b></span><span>Headshots <b>${s.headshots}</b></span><span>Shots fired <b>${s.shots}</b></span><span>Damage dealt <b>${Math.round(s.dealt)}</b></span><span>Damage taken <b>${Math.round(s.taken)}</b></span><span>Best gun <b>${best ? nm(best[0]) + ' (' + Math.round(best[1]) + ')' : '–'}</b></span><span>Longest kill <b>${s.longest ? s.longest.toFixed(1) + ' m' : '–'}</b></span></div>
${unlocks.map(u => `<p class="skin-new">NEW SKIN: ${WEAPONS[u.gun].name} &middot; ${u.skin.name}</p>`).join('')}
${next ? `<button id="next">NEXT BOT: ${DIFFICULTIES[next].label.toUpperCase()}</button>` : ''}<button id="again"${next ? ' class="alt"' : ''}>PLAY AGAIN</button><button id="menu" class="alt">MAIN MENU</button>
<table class="rounds"><tr><th>Rd</th><th>Result</th><th>Your gun</th><th>Killing shot</th></tr>${rows}</table></section>`); // buttons above the table: up to 19 rows would push them off the screen
  const again = bind('#again', onAgain); (bind('#next', onNext) || again).focus(); bind('#menu', onMenu);
}

// Online screens. showWait is the one generic panel: a title, optional big room code, text, and a cancel/back button (no button when onCancel is missing).
export function showOnline({ onHost, onJoin, onBack }) {
  show(`<section class="card"><div class="eyebrow">ONLINE &middot; 1V1</div><h2>PLAY A FRIEND</h2><p>No account, no server. One of you hosts and gets a short room code, the other joins with it. Same rules as the bot duel: pick a gun each round, first to three.</p>
<button id="host">HOST A GAME</button><button id="join" class="alt">JOIN WITH A CODE</button><button id="back" class="alt">&larr; BACK</button></section>`);
  bind('#host', onHost).focus(); bind('#join', onJoin); bind('#back', onBack);
}
export function showJoinCode({ onJoin, onBack }) {
  show(`<section class="card"><div class="eyebrow">ONLINE &middot; 1V1</div><h2>ENTER ROOM CODE</h2><p>Ask your friend for the 4-letter code on their screen.</p>
<form id="jf"><input id="code" class="code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code" placeholder="K7Q2"><br><button id="go" type="submit">JOIN</button><button id="back" type="button" class="alt">&larr; BACK</button></form></section>`);
  const input = overlay.querySelector('#code'); input.oninput = () => { input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  overlay.querySelector('#jf').onsubmit = e => { e.preventDefault(); if (input.value.length >= 4) onJoin(input.value); else input.focus(); };
  bind('#back', onBack); input.focus();
}
export function showWait({ eyebrow = 'ONLINE &middot; 1V1', title, big = '', text = '', onCancel = null, cancelLabel = 'CANCEL', extra = null }) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); // text may come from the network: never inject it as markup
  show(`<section class="card"><div class="eyebrow">${eyebrow}</div><h2>${esc(title)}</h2>${big ? `<div class="bigcode" aria-live="polite">${esc(big)}</div>` : ''}<p>${esc(text)}</p>${extra ? `<button id="extra">${esc(extra.label)}</button>` : ''}${onCancel ? `<button id="cancel" class="alt">${esc(cancelLabel)}</button>` : ''}</section>`);
  if (onCancel) bind('#cancel', onCancel).focus();
  if (extra) bind('#extra', e => extra.onClick(e.currentTarget));
}
