// DOM HUD over the canvas (crosshair, markers, vitals, ammo, banner...) + the minimap canvas.
import { FIRST_TO } from '../logic/game.js';
import { DIFFICULTIES } from '../logic/bot.js';

const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Hud {
  constructor(root) {
    this.root = root;
    root.innerHTML = `<canvas id="arc"></canvas><div id="vig"></div><div id="scope"></div>
<div id="xh"><i></i><i></i><i></i><i></i></div><div id="hm"></div>
<div id="score" class="box"><b></b><small>FIRST TO THREE</small></div>
<div id="round" class="box"><b></b><small></small></div><canvas id="map"></canvas>
<div id="vitals" class="box"><b></b><div id="bar"><i></i></div></div>
<div id="ammo" class="box"><em></em><b></b><span></span></div>
<div id="hint"></div><div id="toast"></div><div id="banner"><h2></h2><p></p></div>`;
    const $ = s => root.querySelector(s);
    this.el = { arc: $('#arc'), vig: $('#vig'), scope: $('#scope'), xh: [...root.querySelectorAll('#xh i')], hm: $('#hm'), score: $('#score b'), round: $('#round b'), rsub: $('#round small'), map: $('#map'),
      vit: $('#vitals b'), bar: $('#bar i'), wname: $('#ammo em'), ammo: $('#ammo b'), cover: $('#ammo span'), hint: $('#hint'), toast: $('#toast'), banner: $('#banner'), bh: $('#banner h2'), bp: $('#banner p') };
    this.hurt = { a: 0, t: 0 }; this.vig = 0; this.toastT = 0; this.lowFov = 78;
    this.el.map.width = this.el.map.height = 160;
    addEventListener('resize', () => { this.el.arc.width = innerWidth; this.el.arc.height = innerHeight; }); this.el.arc.width = innerWidth; this.el.arc.height = innerHeight;
  }
  show(on) { this.root.classList.toggle('off', !on); }
  reset() { this.hurt.t = 0; this.vig = 0; this.toastT = 0; this.el.toast.style.opacity = 0; this.el.hm.className = ''; }
  event(e) {
    const hm = this.el.hm;
    if (e.type === 'hit') { hm.className = ''; void hm.offsetWidth; hm.className = e.kill ? 'kill' : e.head ? 'head' : 'hit'; }
    else if (e.type === 'hurt') { this.hurt = { a: e.angle, t: 1 }; this.vig = 0.7; }
    else if (e.type === 'toast') { this.el.toast.textContent = e.text; this.el.toast.style.opacity = 1; this.toastT = 2.2; }
    else if (e.type === 'roundStart') { this.hurt.t = 0; }
  }
  update(game, dt, fovDeg) {
    this.game = game;
    const el = this.el, p = game.player, w = game.weapon, g = game.gun, live = game.phase === 'live';
    this.toastT -= dt; if (this.toastT <= 0) el.toast.style.opacity = 0;
    this.vig = Math.max(0, this.vig - dt * 2.8); el.vig.style.opacity = this.vig;
    // crosshair: gap grows with the actual spread angle
    const scoped = p.ads && w.adsZoom >= 3, H = innerHeight, half = Math.tan(fovDeg * Math.PI / 360);
    const gap = 3 + (Math.tan(p.spread / 2) * (H / 2)) / half;
    const [t, b, l, r] = el.xh;
    t.style.transform = `translateY(${-gap - 6}px)`; b.style.transform = `translateY(${gap}px)`; l.style.transform = `translateX(${-gap - 6}px)`; r.style.transform = `translateX(${gap}px)`;
    el.xh.forEach(i => i.style.display = p.ads ? 'none' : 'block'); el.scope.style.display = scoped ? 'block' : 'none';
    el.score.textContent = `YOU ${game.wins}  —  ${game.losses} RIVAL`;
    el.round.textContent = `ROUND ${game.round} / ${FIRST_TO * 2 - 1}`; el.rsub.textContent = 'VS ' + DIFFICULTIES[game.difficulty].label.toUpperCase();
    const hp = Math.max(0, Math.ceil(p.hp)); el.vit.textContent = 'VITALS ' + hp; el.vit.style.color = p.hp < 30 ? '#ff896e' : '#e7e8db';
    el.bar.style.width = hp + '%'; el.bar.style.background = p.hp < 30 ? '#f9755d' : '#a8dfc8';
    el.wname.textContent = w.name.toUpperCase() + (p.swapT > 0 ? ' · SWAP' : '');
    el.ammo.textContent = p.reloadT > 0 ? 'RELOAD' : String(g.ammo).padStart(2, '0') + ' / ' + g.reserve;
    el.cover.textContent = `COVER ${p.plates}  [E]   ·   [1] ${p.guns.main.id.toUpperCase()}  [2] PISTOL`;
    el.hint.textContent = live && !p.reloadT && g.ammo <= Math.max(1, Math.floor(w.mag * 0.25)) ? (g.ammo || g.reserve ? 'PRESS R TO RELOAD' : 'OUT OF AMMO') : '';
    el.hint.style.color = g.ammo ? '#ffe0a1' : '#ff896e';
    // round banner
    const over = game.phase === 'roundEnd' || game.phase === 'matchEnd';
    el.banner.style.display = over ? 'block' : 'none';
    if (over) {
      const m = game.matchOver;
      el.bh.textContent = game.roundWon ? 'ROUND WON' : 'ROUND LOST'; el.bh.style.color = game.roundWon ? '#a7e1ca' : '#ff896e';
      el.bp.textContent = m ? (game.wins >= FIRST_TO ? 'MATCH WON' : 'MATCH LOST') : (game.matchPoint ? 'MATCH POINT · ' : '') + 'NEXT ROUND IN ' + Math.max(0, Math.ceil(game.timer));
    }
    this.drawArc(dt, H); this.drawMap(game);
  }
  drawArc(dt, H) {
    const c = this.el.arc, x = c.getContext('2d'); this.hurt.t = Math.max(0, this.hurt.t - dt);
    x.clearRect(0, 0, c.width, c.height);
    if (this.hurt.t <= 0 || !this.game) return;
    const r = angle(this.hurt.a - this.game.player.yaw) - Math.PI / 2; // arc points toward whoever shot you
    x.strokeStyle = `rgba(255,92,64,${this.hurt.t})`; x.lineWidth = Math.max(5, H * 0.014); x.beginPath(); x.arc(c.width / 2, c.height / 2, H * 0.16, r - 0.35, r + 0.35); x.stroke();
  }
  drawMap(game) {
    const c = this.el.map, x = c.getContext('2d'), W = game.world, n = c.width / W.W, T = game.mapDef.theme.minimap;
    x.clearRect(0, 0, c.width, c.height);
    for (let j = 0; j < W.H; j++) for (let i = 0; i < W.W; i++) {
      const k = j * W.W + i, kind = W.legend[W.ch[k]].kind;
      if (kind === 'floor') { if (Math.abs(W.base[k]) > 0.2 || W.ramp[k]) { x.fillStyle = T.platform; x.fillRect(i * n, j * n, n - 0.5, n - 0.5); } continue; }
      x.fillStyle = kind === 'cover' ? T.cover : T.wall; x.fillRect(i * n, j * n, n - 0.5, n - 0.5);
    }
    const b = game.bot;
    if (b && b.hp > 0 && game.botRevealed) { x.fillStyle = '#f27b5f'; x.fillRect(b.x * n - 3, b.y * n - 3, 6, 6); }
    const p = game.player; x.save(); x.translate(p.x * n, p.y * n); x.rotate(p.yaw); x.fillStyle = '#fff2bf'; x.beginPath(); x.moveTo(7, 0); x.lineTo(-4, -4); x.lineTo(-4, 4); x.fill(); x.restore();
  }
}
