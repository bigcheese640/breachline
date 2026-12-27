// Calls onChange(true) when the player leaves the game (tab hidden, or the window/iframe loses focus) and onChange(false) when they are back.
// A click, tap or key press also counts as back: some phones send no focus event after a tab switch, and the game must not stay silent.
export function watchAway(onChange, win = window, doc = document) {
  let away = false;
  const set = v => { if (v !== away) onChange(away = v); };
  win.addEventListener('blur', () => set(true));
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) set(true); });
  win.addEventListener('focus', () => set(false));
  for (const e of ['pointerdown', 'keydown']) win.addEventListener(e, () => set(false), true);
}
