// First-match tips: short how-to-play hints that pop up when they matter, each shown once. On by default (first launch); the main menu's Tips box turns them back on.
const TIPS = [
  ['move', () => true, 'WASD to move · SHIFT to sprint · mouse to look around'],
  ['shoot', g => g.time > 5, 'LEFT CLICK to shoot · hold RIGHT CLICK to aim down sights (tighter shots)'],
  ['spotted', g => g.bot.inView, 'Rival ahead! Head shots do double damage'],
  ['still', g => g.input.fire && g.player.movedNow, 'Stop moving to shoot straight: running spreads your shots wide'],
  ['hurt', g => g.player.hp < 100, 'Hit! The red arc points to where the shots came from'],
  ['cover', g => g.player.hp < 60 || g.time > 25, 'Press E to drop a cover plate in front of you'],
  ['pistol', g => g.player.reloadT > 0, 'Reloading is slow. Press 2 or Q (or scroll) for your pistol instead'],
  ['map', g => g.botRevealed && !g.bot.inView, 'The rival shows up red on the minimap (top right) when it fires'],
];

export class Tips {
  constructor(root) { this.el = document.createElement('div'); this.el.id = 'tip'; root.append(this.el); this.reset(); }
  reset() { this.done = new Set(); this.t = 0; this.gap = 0; this.el.style.opacity = 0; }
  update(game, dt, on) {
    this.t -= dt; this.gap -= dt;
    if (game.phase !== 'live') this.t = 0; // never over the ROUND WON / LOST banner
    if (this.t <= 0) this.el.style.opacity = 0;
    if (!on || game.phase !== 'live' || this.t > 0 || this.gap > 0) return;
    const tip = TIPS.find(([id, when]) => !this.done.has(id) && when(game));
    if (!tip) return;
    this.done.add(tip[0]); this.el.textContent = tip[2]; this.el.style.opacity = 1; this.t = 5; this.gap = 6.5; // 5 s on screen, then 1.5 s quiet before the next one
  }
}
