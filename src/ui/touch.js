// On-screen touch controls: floating move stick (left), drag-to-look (right), action buttons. Pointer Events only, so synthetic events can drive it.
// It never touches the game: it fills `t` (held state), and main.js folds that into game.input next to the keyboard and mouse.
const R = 56, DEAD = 0.15, SPRINT_AT = 0.92; // stick radius px, dead zone, push this far (0..1) to sprint
export function initTouch({ onLook, onTap, onPause, active }) {
  const t = { f: 0, s: 0, sprint: false, fire: false, ads: false };
  const root = document.createElement('div'); root.id = 'touch';
  root.innerHTML = `<div class="tz" id="tz-move"></div><div class="tz" id="tz-look"></div><div id="stick"><i></i></div>
<button class="tb" id="tb-pause" aria-label="Pause">II</button>
<button class="tb" id="tb-fire">FIRE</button><button class="tb" id="tb-ads">AIM</button>
<button class="tb" id="tb-reload">RELOAD</button><button class="tb" id="tb-swap">SWAP</button><button class="tb" id="tb-cover">COVER</button>`;
  document.body.append(root);
  const $ = s => root.querySelector(s), stick = $('#stick'), knob = $('#stick i');
  let mv = null, lk = new Map(); // mv: {id, x, y} stick origin; lk: pointerId -> last {x, y}
  const live = e => e.pointerType === 'touch' && active();
  const cap = (el, id) => { try { el.setPointerCapture(id); } catch { /* synthetic events have no real pointer */ } };
  const prevent = e => { if (e.cancelable) e.preventDefault(); };

  const move = $('#tz-move');
  move.addEventListener('pointerdown', e => {
    if (!live(e) || mv) return; prevent(e); cap(move, e.pointerId);
    mv = { id: e.pointerId, x: e.clientX, y: e.clientY }; stick.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; knob.style.transform = '';
  });
  move.addEventListener('pointermove', e => {
    if (!mv || e.pointerId !== mv.id) return; prevent(e);
    let dx = e.clientX - mv.x, dy = e.clientY - mv.y; const m = Math.hypot(dx, dy) || 1, c = Math.min(1, m / R);
    dx = dx / m * c * R; dy = dy / m * c * R; knob.style.transform = `translate(${dx}px,${dy}px)`;
    const dead = c < DEAD; t.s = dead ? 0 : dx / R; t.f = dead ? 0 : -dy / R; t.sprint = c >= SPRINT_AT;
  });
  const endMove = e => { if (!mv || e.pointerId !== mv.id) return; mv = null; t.f = t.s = 0; t.sprint = false; stick.style.display = 'none'; };
  move.addEventListener('pointerup', endMove); move.addEventListener('pointercancel', endMove);

  // Look: any finger on the right zone, or a finger that started on FIRE (so you can fire and aim with one thumb).
  const lookStart = e => { if (live(e)) lk.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const lookMove = e => { const p = lk.get(e.pointerId); if (!p) return; prevent(e); onLook(e.clientX - p.x, e.clientY - p.y); p.x = e.clientX; p.y = e.clientY; };
  const lookEnd = e => lk.delete(e.pointerId);
  const look = $('#tz-look');
  look.addEventListener('pointerdown', e => { prevent(e); cap(look, e.pointerId); lookStart(e); });
  for (const [el, ev, fn] of [[look, 'pointermove', lookMove], [look, 'pointerup', lookEnd], [look, 'pointercancel', lookEnd]]) el.addEventListener(ev, fn);

  const hold = (sel, on, off, drag) => { // press-and-hold button
    const b = $(sel);
    b.addEventListener('pointerdown', e => { if (!live(e)) return; prevent(e); cap(b, e.pointerId); b.classList.add('down'); on(); if (drag) lookStart(e); });
    const up = e => { b.classList.remove('down'); off(); lookEnd(e); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    if (drag) b.addEventListener('pointermove', lookMove);
  };
  const tap = (sel, fn) => $(sel).addEventListener('pointerdown', e => { if (!live(e)) return; prevent(e); fn(); });
  hold('#tb-fire', () => { t.fire = true; }, () => { t.fire = false; }, true);
  tap('#tb-ads', () => { t.ads = !t.ads; $('#tb-ads').classList.toggle('on', t.ads); });
  tap('#tb-reload', () => onTap('reload')); tap('#tb-swap', () => onTap('swap')); tap('#tb-cover', () => onTap('deploy')); tap('#tb-pause', onPause);

  // Stop page scroll / pinch-zoom / double-tap zoom while playing (iOS ignores touch-action in some cases).
  for (const ev of ['touchmove', 'gesturestart']) document.addEventListener(ev, e => { if (active()) prevent(e); }, { passive: false });

  return { t, show(on) { root.classList.toggle('on', on); if (!on) { t.f = t.s = 0; t.sprint = t.fire = false; mv = null; lk.clear(); stick.style.display = 'none'; } },
    reset() { t.ads = false; $('#tb-ads').classList.remove('on'); } };
}
