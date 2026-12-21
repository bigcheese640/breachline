# Known issues

- Balance comes from a scripted sim player (sees farther than the bot), so it needs a real hand playtest. Sim: Rookie 100% everywhere (target 90%+), Lab Veteran 60% (a bit easy).
- Not checked by automation: mouse aiming / pointer lock, audio, reload and swap animations, opening `dist/index.html` by double-click, touch swipe on a touch screen.
- Gallery previews come from a second WebGL renderer at load; on a machine that can't make one the cards stay blank (no fallback).
- Look: gun images in the gun gallery are small and dark, SMG red-dot frame is chunky, the HUD shows faintly behind the galleries.
- Bot doesn't use deployable cover or go for the raised deck on purpose.
- LAN/online multiplayer not ported to 3D (`server.js` kept). Old retro game in `legacy/retro.html`.
