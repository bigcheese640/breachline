// Runs inside the game iframe (dev build). Plays like the sim's human player, records the WebGL canvas, posts clips to the receiver.
(() => {
  const bl = window.__bl, { game, mouse, keys, renderer } = bl, EYE = 1.6, r = Math.random;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const turn = (cur, want, m) => cur + Math.max(-m, Math.min(m, wrap(want - cur)));
  const gauss = () => (r() + r() + r() - 1.5) * 1.4;
  const H = { react: 0.3, reactVar: 0.15, aimErr: 0.03, turn: 6 }; // a touch sharper than the sim's human, so clips have hits
  let B;
  const newBrain = () => ({ seen: 0, react: H.react, ex: 0, ey: 0, errT: 0, strafe: 1, strafeT: 0, head: false, wasVis: false, par: 0, wp: null, wpT: 0 });
  function brain(DT) { // same rules as test/sim.mjs brain(), output to o
    const g = game, p = g.player, b = g.bot, W = g.world, w = g.weapon, gun = g.gun, o = { f: 0, s: 0, sprint: false, fire: false, ads: false, slot: null, reload: false };
    const d = Math.hypot(b.x - p.x, b.y - p.y), vis = b.hp > 0 && d < 30 && W.los(p.x, p.y, p.z + EYE, b.x, b.y, b.z + 1.3);
    if (vis && !B.wasVis) { B.seen = 0; B.react = H.react + (r() - 0.5) * H.reactVar; B.head = r() < 0.35; }
    B.wasVis = vis; if (vis) B.seen += DT;
    B.errT -= DT; if (B.errT <= 0) { B.errT = 0.3; B.ex = gauss() * H.aimErr; B.ey = gauss() * H.aimErr; }
    B.strafeT -= DT; if (B.strafeT <= 0) { B.strafeT = 0.6 + r() * 0.7; B.strafe = r() < 0.5 ? 1 : -1; }
    B.par ^= 1;
    const pref = { rifle: 7, smg: 4.5, shotgun: 2.2, sniper: 13, burst: 7, marksman: 10, lmg: 7, pistol: 6, revolver: 6 }[w.id];
    B.wpT -= DT; if (B.wpT <= 0 || !B.wp) { B.wp = W.path(p.x, p.y, b.x, b.y); B.wpT = 0.25; }
    if (vis && B.seen >= B.react) {
      const toBot = Math.atan2(b.y - p.y, b.x - p.x), dz = b.z + (B.head ? 1.62 : 1.15) - (p.z + EYE);
      p.yaw = turn(p.yaw, toBot + B.ex, H.turn * DT); p.pitch = turn(p.pitch, Math.atan2(dz, d) + B.ey, H.turn * 0.7 * DT);
      const aimed = Math.abs(wrap(p.yaw - toBot)) < 0.08;
      o.ads = w.adsZoom >= 2.5 ? d > 5 : ((w.id === 'rifle' || w.id === 'lmg') && d > 10) || (w.id === 'marksman' && d > 7);
      const reach = { shotgun: 9, smg: 13 }[w.id] || 40, close = (w.id === 'shotgun' || w.id === 'smg') && d > pref + 3;
      o.fire = aimed && gun.ammo > 0 && d < reach && (w.auto || B.par === 1);
      if (!o.ads) { o.s = close ? 0.5 : B.strafe; o.f = d > pref + 1.5 ? 1 : d < pref * 0.5 ? -1 : 0; o.sprint = close; }
      if (gun.ammo === 0) o.reload = true;
    } else {
      const path = B.wp;
      if (path) {
        const [wx, wy] = path.len === 0 ? [b.x, b.y] : path.first, head = Math.atan2(wy - p.y, wx - p.x);
        const toB = Math.atan2(b.y - p.y, b.x - p.x), look = Math.abs(wrap(toB - head)) < 1.2 ? toB : head; p.yaw = turn(p.yaw, look, 5 * DT); p.pitch = turn(p.pitch, 0, 5 * DT);
        const rel = head - p.yaw; o.f = Math.cos(rel); o.s = Math.sin(rel); o.sprint = !vis;
      }
    }
    return o;
  }
  let raf = 0, last = 0;
  const tick = now => {
    const DT = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    game.player.hp = 100; const o = brain(DT);
    keys.KeyW = o.f > 0.35; keys.KeyS = o.f < -0.35; keys.KeyD = o.s > 0.35; keys.KeyA = o.s < -0.35; keys.ShiftLeft = o.sprint;
    mouse.fire = o.fire; mouse.ads = o.ads; if (o.reload) game.input.reload = true;
    raf = requestAnimationFrame(tick);
  };
  const stopPilot = () => { cancelAnimationFrame(raf); mouse.fire = mouse.ads = false; for (const k in keys) keys[k] = false; };
  const wait = ms => new Promise(f => setTimeout(f, ms));
  // setup(map, gun, skin, diff, near): fresh round, gun skin on, stand `near` from the bot facing it
  function spot(minD, maxD, wantLos) {
    const W = game.world, b = game.bot, c = [];
    for (let y = 2; y < W.H - 2; y++) for (let x = 2; x < W.W - 2; x++) {
      if (!W.isOpen(x, y) || Math.abs(W.base[y * W.W + x] - b.z) > 0.3) continue;
      const dd = Math.hypot(x + 0.5 - b.x, y + 0.5 - b.y); if (dd < minD || dd > maxD) continue;
      if (W.los(x + 0.5, y + 0.5, 1.6, b.x, b.y, b.z + 1.3) !== wantLos) continue;
      let open = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) open += W.isOpen(x + i, y + j) ? 1 : 0;
      c.push({ x: x + 0.5, y: y + 0.5, open });
    }
    c.sort((a, z) => z.open - a.open); return c[Math.floor(r() * Math.min(4, c.length))];
  }
  window.__demo = {
    setup(map, gun, skin, near = 10, diff = 'rookie') {
      stopPilot(); bl.startMatch(diff, map).pick(gun); if (skin) renderer.vm.setSkin(gun, skin);
      const sp = near && spot(near[0], near[1], near[2]); if (sp) { bl.teleport(sp.x, sp.y); bl.aimAtBot(); } B = newBrain(); return { map, gun, spot: sp };
    },
    // record(name, maxS): autopilot + canvas recording until the bot dies (+1.2 s) or maxS; then posts the webm
    async record(name, maxS = 7, deploy = false) {
      const c = renderer.gl.domElement, st = c.captureStream(30);
      const mr = new MediaRecorder(st, { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 20e6 }), chunks = [];
      mr.ondataavailable = e => e.data.size && chunks.push(e.data); mr.start(250);
      last = performance.now(); raf = requestAnimationFrame(tick); if (deploy) game.input.deploy = true;
      const t0 = performance.now(); let deadAt = 0;
      while (performance.now() - t0 < maxS * 1000) { await wait(50); if (game.bot.hp <= 0 && !deadAt) deadAt = performance.now(); if (deadAt && performance.now() - deadAt > 1200) break; }
      stopPilot(); const done = new Promise(f => mr.onstop = f); mr.stop(); await done;
      const blob = new Blob(chunks, { type: 'video/webm' });
      await fetch('http://127.0.0.1:8791/save?name=' + name, { method: 'POST', mode: 'no-cors', body: blob });
      return { name, bytes: blob.size, secs: +((performance.now() - t0) / 1000).toFixed(1), killed: !!deadAt, canvas: c.width + 'x' + c.height };
    },
  };
  return 'demo ready';
})();
