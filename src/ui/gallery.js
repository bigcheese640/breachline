// Reusable gallery slider: a row of cards, the centred one big and bright, neighbours peeking at the sides.
// createGallery(root, { items, render(item, i) -> html, index, label, noun, onChange(item, i), onSelect(item, i) }) -> { index, go(i), destroy() }
// Input: arrows / A D / Home End, on-screen buttons, mouse wheel + trackpad sideways scroll (one flick = one card), drag or swipe,
// click a side card to move to it, Enter or click the centre card to select.
export function createGallery(root, { items, render, index = 0, label = 'Gallery', noun = 'item', onChange, onSelect }) {
  let idx = Math.max(0, Math.min(items.length - 1, index)), drag = null, wheelLock = false, acc = 0, wheelTimer = 0, destroyed = false;
  root.innerHTML = `<div class="gal" tabindex="0" role="group" aria-roledescription="carousel" aria-label="${label}">
<button type="button" class="gal-arrow prev" aria-label="Previous ${noun}">&#8249;</button>
<div class="gal-view"><div class="gal-track">${items.map((it, i) => `<div class="gcard" data-i="${i}" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${items.length}">${render(it, i)}</div>`).join('')}</div></div>
<button type="button" class="gal-arrow next" aria-label="Next ${noun}">&#8250;</button>
<div class="gal-foot"><span class="gal-dots">${items.map((_, i) => `<button type="button" tabindex="-1" class="gal-dot" data-i="${i}" aria-label="Show ${noun} ${i + 1} of ${items.length}"></button>`).join('')}</span><span class="gal-count" aria-live="polite"></span></div></div>`;
  const gal = root.querySelector('.gal'), view = root.querySelector('.gal-view'), track = root.querySelector('.gal-track');
  const cards = [...root.querySelectorAll('.gcard')], dots = [...root.querySelectorAll('.gal-dot')], prev = root.querySelector('.prev'), next = root.querySelector('.next'), count = root.querySelector('.gal-count');
  const step = () => (cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : cards[0].offsetWidth);
  function place(dragPx = 0) {
    const c = cards[idx];
    track.style.transform = `translateX(${view.clientWidth / 2 - (c.offsetLeft + c.offsetWidth / 2) + dragPx}px)`;
    cards.forEach((el, i) => { el.dataset.d = Math.min(3, Math.abs(i - idx)); el.classList.toggle('on', i === idx); el.setAttribute('aria-current', i === idx ? 'true' : 'false'); });
    dots.forEach((d, i) => d.classList.toggle('on', i === idx));
    prev.disabled = idx === 0; next.disabled = idx === items.length - 1; count.textContent = `${idx + 1} / ${items.length}`;
  }
  function go(i, quiet) {
    i = Math.max(0, Math.min(items.length - 1, i));
    const changed = i !== idx; idx = i; place();
    if (changed && !quiet) onChange?.(items[idx], idx);
  }
  const select = () => onSelect?.(items[idx], idx);
  prev.onclick = () => go(idx - 1); next.onclick = () => go(idx + 1);
  dots.forEach(d => { d.onclick = () => go(+d.dataset.i); });

  const key = e => {
    if (destroyed || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,select,textarea')) return;
    const onButton = !!e.target.closest?.('button');
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') go(idx - 1);
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') go(idx + 1);
    else if (e.code === 'Home') go(0); else if (e.code === 'End') go(items.length - 1);
    else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !onButton) select();
    else return;
    e.preventDefault();
  };
  addEventListener('keydown', key);

  gal.addEventListener('wheel', e => { // debounced: one flick = one card, even with trackpad inertia
    e.preventDefault();
    const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 16 : 1);
    clearTimeout(wheelTimer); wheelTimer = setTimeout(() => { wheelLock = false; acc = 0; }, 170);
    if (wheelLock) return;
    acc += d;
    if (Math.abs(acc) >= 40) { go(idx + Math.sign(acc)); wheelLock = true; acc = 0; }
  }, { passive: false });

  view.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button !== 0) return; drag = { x: e.clientX, id: e.pointerId, moved: false, t: performance.now() }; });
  view.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 8) { drag.moved = true; try { view.setPointerCapture(e.pointerId); } catch { /* ignore */ } track.classList.add('drag'); }
    if (drag.moved) place(dx);
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; track.classList.remove('drag');
    if (d.moved) { const dx = e.clientX - d.x, fast = Math.abs(dx) / Math.max(1, performance.now() - d.t) > 0.5; let n = Math.round(-dx / step()); if (n === 0 && (fast || Math.abs(dx) > step() * 0.18)) n = -Math.sign(dx); go(idx + n); return; }
    if (e.type === 'pointercancel') return;
    const c = e.target.closest?.('.gcard'); if (!c) return;
    const i = +c.dataset.i; if (i === idx) select(); else go(i);
  };
  view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
  const ro = () => place(); addEventListener('resize', ro);
  track.classList.add('drag'); place(); // no slide-in animation on first show
  requestAnimationFrame(() => { place(); track.classList.remove('drag'); gal.focus({ preventScroll: true }); });
  return { get index() { return idx; }, go, select, destroy() { destroyed = true; clearTimeout(wheelTimer); removeEventListener('keydown', key); removeEventListener('resize', ro); } };
}
