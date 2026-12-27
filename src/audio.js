// WebAudio beeps (ported from legacy). soundFrom() = quieter with distance, panned left/right by where it is.
let ctx = null, muted = false;
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
export function initAudio() { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch { /* no audio */ } }
export function muteAudio(on) { muted = on; } // Y8 build only, while the player is away
export function beep(freq, duration = 0.06, volume = 0.045, type = 'triangle', pan = 0) {
  if (!ctx || muted) return;
  try {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, freq / 3), t + duration);
    g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    o.connect(g); const p = pan && ctx.createStereoPanner?.();
    if (p) { p.pan.value = pan; g.connect(p); p.connect(ctx.destination); } else g.connect(ctx.destination);
    o.start(); o.stop(t + duration);
  } catch { /* ignore */ }
}
export function soundFrom(player, src, freq, duration, volume, type) {
  const d = Math.hypot(src.x - player.x, src.y - player.y), rel = angle(Math.atan2(src.y - player.y, src.x - player.x) - player.yaw);
  beep(freq, duration, volume / (1 + d * 0.18), type, Math.sin(rel) * 0.8);
}
const SHOT = { rifle: [130, 0.1, 0.12, 'sawtooth'], smg: [165, 0.06, 0.09, 'sawtooth'], shotgun: [85, 0.24, 0.2, 'sawtooth'], sniper: [70, 0.38, 0.22, 'square'], burst: [145, 0.07, 0.1, 'sawtooth'], marksman: [100, 0.18, 0.17, 'sawtooth'], lmg: [110, 0.09, 0.13, 'sawtooth'], revolver: [75, 0.3, 0.2, 'square'], pistol: [190, 0.08, 0.1, 'sawtooth'] };
export function playEvent(e, game) {
  const p = game.player;
  switch (e.type) {
    case 'shot': { const s = SHOT[e.id]; beep(...s); if (e.id === 'shotgun' || e.id === 'sniper' || e.id === 'revolver') beep(s[0] * 2.2, 0.05, 0.06, 'square'); break; }
    case 'hit': e.kill ? beep(880, 0.14, 0.06) : beep(e.head ? 980 : 650, 0.07, 0.045); break;
    case 'hurt': beep(90, 0.08, 0.05); break;
    case 'reload': beep(150, 0.16, 0.035); break;
    case 'reloaded': beep(320, 0.08); break;
    case 'deployed': beep(95, 0.18); break;
    case 'swap': beep(240, 0.05, 0.04, 'square'); break;
    case 'roundStart': beep(410, 0.2, 0.055); break;
    case 'roundEnd': beep(e.won ? 660 : 180, 0.3, 0.06); break;
    case 'coverHit': beep(e.broke ? 70 : 200, e.broke ? 0.2 : 0.05, 0.05, 'square'); break;
    case 'sound': {
      const src = e.src, k = e.kind;
      if (k === 'botShot') { const q = SHOT[e.id] || SHOT.rifle; soundFrom(p, src, q[0], q[1], q[2], q[3]); if (e.id === 'shotgun' || e.id === 'sniper' || e.id === 'revolver') soundFrom(p, src, q[0] * 2.2, 0.05, 0.06, 'square'); } // same per-gun sound as the player's gun, quieter/panned by distance
      else if (k === 'botStep') soundFrom(p, src, 70, 0.05, 0.07, 'square');
      else if (k === 'botReload') soundFrom(p, src, 150, 0.2, 0.05);
      else if (k === 'botReloaded') soundFrom(p, src, 260, 0.08, 0.05);
      break;
    }
  }
}
