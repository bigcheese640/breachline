// DOM HUD over the canvas (crosshair, markers, vitals, ammo, banner...) + the minimap canvas.
import { DIFFICULTIES } from '../logic/bot.js';
import { WEAPONS } from '../logic/weapons.js';

const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
// DOM writes are expensive when done 60x a second: these only touch the DOM when the value actually changed.
const txt = (el, v) => { if (el._t !== v) { el._t = v; el.textContent = v; } };
const sty = (el, k, v) => { const c = el._s ||= {}; if (c[k] !== v) { c[k] = v; el.style[k] = v; } };
export class Hud {
  constructor(root) {
    this.root = root;
    root.innerHTML = `<canvas id="arc"></canvas><div id="vig"></div><div id="scope"></div>
<div id="xh"><i></i><i></i><i></i><i></i></div><div id="hm"></div>
<div id="score" class="box"><b></b><small></small></div>
<div id="round" class="box"><b></b><small></small></div><canvas id="map"></canvas>
<div id="vitals" class="box"><b></b><div id="bar"><i></i></div></div>
<div id="ammo" class="box"><em></em><b></b><span></span></div>
<div id="feed"></div><div id="hint"></div><div id="toast"></div><div id="banner"><h2></h2><p></p></div>`;
    const $ = s => root.querySelector(s);
    this.el = { arc: $('#arc'), vig: $('#vig'), scope: $('#scope'), xh: [...root.querySelectorAll('#xh i')], hm: $('#hm'), score: $('#score b'), ssub: $('#score small'), round: $('#round b'), rsub: $('#round small'), map: $('#map'),
      vit: $('#vitals b'), bar: $('#bar i'), wname: $('#ammo em'), ammo: $('#ammo b'), cover: $('#ammo span'), hint: $('#hint'), feed: $('#feed'), toast: $('#toast'), banner: $('#banner'), bh: $('#banner h2'), bp: $('#banner p') };
    this.hurt = { a: 0, t: 0 }; this.vig = 0; this.toastT = 0; this.lowFov = 78; this.arcDirty = false; this.mapLayer = null; this.mapVer = -1;
    this.el.map.width = this.el.map.height = 160;
    addEventListener('resize', () => { this.el.arc.width = innerWidth; this.el.arc.height = innerHeight; }); this.el.arc.width = innerWidth; this.el.arc.height = innerHeight;
  }
  show(on) { this.root.classList.toggle('off', !on); }
  reset() { this.el.feed.replaceChildren(); this.hurt.t = 0; this.vig = 0; this.toastT = 0; sty(this.el.toast, 'opacity', 0); this.el.hm.className = ''; }
  event(e) {
    const hm = this.el.hm;
    if (e.type === 'hit') { hm.className = ''; void hm.offsetWidth; hm.className = e.kill ? 'kill' : e.head ? 'head' : 'hit'; }
    else if (e.type === 'hurt') { this.hurt = { a: e.angle, t: 1 }; this.vig = 0.7; }
    else if (e.type === 'toast') { txt(this.el.toast, e.text); sty(this.el.toast, 'opacity', 1); this.toastT = 2.2; }
    else if (e.type === 'roundEnd' && e.killGun) { // the game is read here, not stored: the HUD is the only thing that knows YOU / RIVAL / FRIEND
      const them = this.game?.remote ? 'FRIEND' : 'RIVAL', gun = WEAPONS[e.killGun]?.name.toUpperCase() ?? '';
      this.feed(e.won ? `YOU  [${gun}]  ${them}${e.head ? '  · HEADSHOT' : ''}` : `${them}  [${gun}]  YOU${e.head ? '  · HEADSHOT' : ''}`, e.won);
    } else if (e.type === 'coverHit' && e.broke) this.feed(`COVER BREACHED · ${e.by === 'player' ? 'YOU' : this.game?.remote ? 'FRIEND' : 'RIVAL'}`, null);
    else if (e.type === 'roundStart') { this.hurt.t = 0; }
  }
  feed(text, mine) { // one line, fades after ~4 s (CSS), at most 3 on screen
    const f = this.el.feed, d = document.createElement('div'); d.textContent = text; if (mine !== null) d.className = mine ? 'w' : 'l';
    d.onanimationend = () => d.remove(); f.append(d); while (f.children.length > 3) f.firstChild.remove();
  }
  update(game, dt, fovDeg) {
    this.game = game;
    const el = this.el, p = game.player, w = game.weapon, g = game.gun, live = game.phase === 'live';
    this.toastT -= dt; if (this.toastT <= 0) sty(el.toast, 'opacity', 0);
    this.vig = Math.max(0, this.vig - dt * 2.8); sty(el.vig, 'opacity', this.vig > 0.01 ? Math.round(this.vig * 50) / 50 : 0);
    // crosshair: gap grows with the actual spread angle (whole pixels, so it only changes when it visibly moves)
    const scoped = p.ads && w.adsZoom >= 3, H = innerHeight, half = Math.tan(fovDeg * Math.PI / 360);
    const gap = Math.round(3 + (Math.tan(p.spread / 2) * (H / 2)) / half);
    const [t, b, l, r] = el.xh;
    sty(t, 'transform', `translateY(${-gap - 6}px)`); sty(b, 'transform', `translateY(${gap}px)`); sty(l, 'transform', `translateX(${-gap - 6}px)`); sty(r, 'transform', `translateX(${gap}px)`);
    const xd = p.ads ? 'none' : 'block'; el.xh.forEach(i => sty(i, 'display', xd)); sty(el.scope, 'display', scoped ? 'block' : 'none');
    txt(el.score, `YOU ${game.wins}  —  ${game.losses} ${game.remote ? 'FRIEND' : 'RIVAL'}`); txt(el.ssub, game.practice ? 'ENDLESS' : 'FIRST TO ' + game.firstTo);
    txt(el.round, game.practice ? `ROUND ${game.round}` : `ROUND ${game.round} / ${game.firstTo * 2 - 1}`); txt(el.rsub, game.practice ? 'PRACTICE · ESC TO LEAVE' : game.remote ? 'ONLINE · 1V1' : 'VS ' + DIFFICULTIES[game.difficulty].label.toUpperCase());
    const hp = Math.max(0, Math.ceil(p.hp)); txt(el.vit, 'VITALS ' + hp); sty(el.vit, 'color', p.hp < 30 ? '#ff896e' : '#e7e8db');
    sty(el.bar, 'width', hp + '%'); sty(el.bar, 'background', p.hp < 30 ? '#f9755d' : '#a8dfc8');
    txt(el.wname, w.name.toUpperCase() + (p.swapT > 0 ? ' · SWAP' : ''));
    txt(el.ammo, p.reloadT > 0 ? 'RELOAD' : String(g.ammo).padStart(2, '0') + ' / ' + g.reserve);
    txt(el.cover, `COVER ${p.plates}  [E]   ·   [1] ${p.guns.main.id.toUpperCase()}  [2] ${WEAPONS[p.guns.pistol.id].name.toUpperCase()}`);
    txt(el.hint, live && !p.reloadT && g.ammo <= Math.max(1, Math.floor(w.mag * 0.25)) ? (g.ammo || g.reserve ? 'PRESS R TO RELOAD' : 'OUT OF AMMO') : '');
    sty(el.hint, 'color', g.ammo ? '#ffe0a1' : '#ff896e');
    // round banner
    const over = game.phase === 'roundEnd' || game.phase === 'matchEnd';
    sty(el.banner, 'display', over ? 'block' : 'none');
    if (over) {
      const m = game.matchOver;
      txt(el.bh, game.roundWon ? 'ROUND WON' : 'ROUND LOST'); sty(el.bh, 'color', game.roundWon ? '#a7e1ca' : '#ff896e');
      txt(el.bp, m ? (game.won ?'MATCH WON' : 'MATCH LOST') : (game.matchPoint ? 'MATCH POINT · ' : '') + 'NEXT ROUND IN ' + Math.max(0, Math.ceil(game.timer)));
    }
    this.drawArc(dt, H); this.drawMap(game);
  }
  drawArc(dt, H) {
    const c = this.el.arc, x = c.getContext('2d'); this.hurt.t = Math.max(0, this.hurt.t - dt);
    if (this.hurt.t <= 0 || !this.game) { if (this.arcDirty) { x.clearRect(0, 0, c.width, c.height); this.arcDirty = false; } return; }
    x.clearRect(0, 0, c.width, c.height); this.arcDirty = true;
    const r = angle(this.hurt.a - this.game.player.yaw) - Math.PI / 2; // arc points toward whoever shot you
    x.strokeStyle = `rgba(255,92,64,${this.hurt.t})`; x.lineWidth = Math.max(5, H * 0.014); x.beginPath(); x.arc(c.width / 2, c.height / 2, H * 0.16, r - 0.35, r + 0.35); x.stroke();
  }
  drawMap(game) {
    const c = this.el.map, x = c.getContext('2d'), W = game.world, n = c.width / W.W, T = game.mapDef.theme.minimap;
    if (!this.mapLayer || this.mapLayer.world !== W || this.mapVer !== W.ver) { // walls/cover only change when cover breaks: draw them once into a cached layer
      const L = this.mapLayer?.world === W ? this.mapLayer : { world: W, cv: document.createElement('canvas') }; L.cv.width = c.width; L.cv.height = c.height;
      const g = L.cv.getContext('2d');
      for (let j = 0; j < W.H; j++) for (let i = 0; i < W.W; i++) {
        const k = j * W.W + i, kind = W.legend[W.ch[k]].kind;
        if (kind === 'floor') { if (Math.abs(W.base[k]) > 0.2 || W.ramp[k]) { g.fillStyle = T.platform; g.fillRect(i * n, j * n, n - 0.5, n - 0.5); } continue; }
        g.fillStyle = kind === 'cover' ? T.cover : T.wall; g.fillRect(i * n, j * n, n - 0.5, n - 0.5);
      }
      this.mapLayer = L; this.mapVer = W.ver;
    }
    x.clearRect(0, 0, c.width, c.height); x.drawImage(this.mapLayer.cv, 0, 0);
    const b = game.bot;
    if (b && b.hp > 0 && game.botRevealed) { x.fillStyle = '#f27b5f'; x.fillRect(b.x * n - 3, b.y * n - 3, 6, 6); }
    const p = game.player; x.save(); x.translate(p.x * n, p.y * n); x.rotate(p.yaw); x.fillStyle = '#fff2bf'; x.beginPath(); x.moveTo(7, 0); x.lineTo(-4, -4); x.lineTo(-4, 4); x.fill(); x.restore();
  }
}
