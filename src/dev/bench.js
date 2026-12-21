// Dev-only frame-time benchmark: http://localhost:5173/#bench=docks[&gfx=medium]. Plays a scripted 20 s fight and leaves the numbers in window.__benchResult.
import { mulberry32 } from '../logic/rng.js';

export function runBench(bl, mapId, seconds = 20) {
  const { game, renderer, mouse, keys } = bl;
  game.rng = mulberry32(7);
  bl.startMatch('veteran', mapId); bl.pick('rifle');
  const W = game.world, p = game.player, b = game.bot;
  bl.nearBot(8);
  const dts = [], cpu = [], t0 = performance.now(); let prev = t0, shotsT = 0, target = null, tgtT = 0;
  const f = renderer.frame.bind(renderer);
  renderer.gl.info.autoReset = false; let calls = 0, tris = 0, progN = -1; const progLog = [], slow = [];
  renderer.frame = (...a) => { renderer.gl.info.reset(); const sd = renderer.shadowDirty; const s = performance.now(); f(...a); const ms = performance.now() - s; cpu.push(ms); if (ms > 40) slow.push(`${cpu.length}:${ms.toFixed(0)}${sd ? 'S' : ''}`); const np = renderer.gl.info.programs?.length; if (np !== progN) { progLog.push(`frame ${cpu.length}: programs ${progN}->${np} ${(renderer.gl.info.programs.slice(-1)[0].cacheKey || '').replace(/\s+/g, ' ').slice(0, 260)}`); progN = np; } calls = renderer.gl.info.render.calls; tris = renderer.gl.info.render.triangles; };
  const coverNear = () => { // nearest cover cell with a clear line from the eye
    let best = null;
    for (let y = 0; y < W.H; y++) for (let x = 0; x < W.W; x++) if (W.isCover(x, y)) {
      const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y); if (d < 2 || d > 9) continue;
      const h = W.solid[y * W.W + x] * 0.5 + W.base[y * W.W + x]; if (W.los(p.x, p.y, p.z + 1.6, x + 0.5, y + 0.5, h) && (!best || d < best.d)) best = { x: x + 0.5, y: y + 0.5, h, d };
    }
    return best;
  };
  const tick = now => {
    const t = (now - t0) / 1000; dts.push(now - prev); prev = now;
    p.hp = 100; b.hp = 100; p.guns.main.ammo = 24; p.guns.main.reserve = 99;
    const seg = Math.floor(t / 3.5) % 2; // alternate: fight the bot / chew through cover
    keys.KeyA = Math.sin(t * 1.7) > 0.3; keys.KeyD = Math.sin(t * 1.7) < -0.3; keys.KeyW = Math.sin(t * 0.9) > 0.6; keys.KeyS = false;
    mouse.ads = (Math.floor(t / 2) % 3) === 1;
    if (seg === 0 || !(target = (tgtT > t ? target : coverNear()))) { // bot fight
      if (b.hp > 0) { const dz = b.z + 1.2; p.yaw = Math.atan2(b.y - p.y, b.x - p.x) + Math.sin(t * 5) * 0.02; p.pitch = Math.atan2(dz - (p.z + 1.6), Math.hypot(b.x - p.x, b.y - p.y)); }
      mouse.fire = Math.sin(t * 6) > -0.4;
    } else { tgtT = Math.max(tgtT, t + 1); p.yaw = Math.atan2(target.y - p.y, target.x - p.x); p.pitch = Math.atan2(target.h - (p.z + 1.6), Math.hypot(target.x - p.x, target.y - p.y)); mouse.fire = true; }
    if (t < seconds) requestAnimationFrame(tick);
    else {
      mouse.fire = mouse.ads = false; for (const k in keys) keys[k] = false; renderer.frame = f;
      const st = [...dts.slice(60)].sort((x, y) => x - y), s = [...dts.slice(2)].sort((x, y) => x - y), mean = s.reduce((x, y) => x + y, 0) / s.length, c = [...cpu].sort((x, y) => x - y), inf = renderer.gl.info;
      window.__benchResult = { map: mapId, gfx: renderer.gfx || 'old', frames: s.length, avgFps: 1000 / mean, p99: s[Math.floor(s.length * 0.99)], max: s[s.length - 1], steadyMax: st[st.length - 1], steadyP99: st[Math.floor(st.length * 0.99)], over33: s.filter(x => x > 33.4).length, over50: s.filter(x => x > 50).length,
        cpuAvg: c.reduce((x, y) => x + y, 0) / c.length, cpuP99: c[Math.floor(c.length * 0.99)], cpuMax: c[c.length - 1], calls, tris, programs: inf.programs?.length, geoms: inf.memory.geometries, tex: inf.memory.textures,
        progLog: progLog.join('; ').slice(0, 120), slow: slow.slice(0, 60).join(' '), worst: dts.map((d, i) => [d, i]).sort((x, y) => y[0] - x[0]).slice(0, 5).map(([d, i]) => `#${i}:${d.toFixed(0)}ms`).join(' ') };
    }
  };
  requestAnimationFrame(tick);
}
