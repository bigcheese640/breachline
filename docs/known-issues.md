# Known issues

- Balance comes from a scripted sim player (sees farther than the bot), so it needs a real hand playtest. Sim: Rookie 100% everywhere (target 90%+), Lab Veteran 60% (a bit easy).
- Not checked by automation: mouse aiming / pointer lock, audio, reload and swap animations, opening `dist/index.html` by double-click, touch swipe on a touch screen.
- Gallery previews come from a second WebGL renderer at load; on a machine that can't make one the cards stay blank (no fallback).
- Look: gun images in the gun gallery are small and dark, SMG red-dot frame is chunky, the HUD shows faintly behind the galleries.
- Bot doesn't use deployable cover or go for the raised deck on purpose.
- LAN/online multiplayer not ported to 3D (`server.js` kept). Old retro game in `legacy/retro.html`.
- Flicker was fixed from the code (z-fight offsets, static shadows, smoothing), but flicker cannot be seen in still screenshots or measured by the sim: needs a hand playtest on all five maps. Gun tip still pokes ~0.3 into a crate when the bot stands pressed against it facing it.
- Headless benchmark still shows occasional 100-500 ms frames (also on Low); cause not pinned down.
- Graphics change reloads the page (antialias is fixed at context creation).
- Balance after the bot fixes (sim, rookie/standard/veteran/elite win %): Industrial 100/85/60/27, Docks 100/82/52/28, Snow 100/59/52/23, Rooftops 100/69/39/20, Lab 100/75/51/12. Rookie is too easy everywhere; Lab Elite (12%) and Rooftops Veteran (39%) are on the hard side.
