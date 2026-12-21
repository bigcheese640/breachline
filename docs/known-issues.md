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
- Balance (sim, rookie/standard/veteran/elite win %, after the 21 Dec review fixes): Industrial 100/70/47/31, Docks 100/68/40/15, Snow 100/59/51/22, Rooftops 100/60/41/15 (map has `botAim: 0.88`), Lab 100/66/44/26. Rookie is too easy everywhere.
- From the Codex review (21 Dec), not fixed yet:
  - `server.js` (old LAN mode) can't start any more (CommonJS in an ES-module package, and it serves an index.html that moved). If LAN play comes back it needs rebuilding: localhost by default or room codes, input checks, rate limits. It listens on the whole Wi-Fi as written.
  - Map switching doesn't free all GPU memory (shadow maps, instanced meshes, backgrounds). Only matters after many map changes.
  - Frames over 50 ms drop the extra time, so on a very slow machine the game runs in slow motion; gun cooldowns also drop leftover time.
  - Bot hit chance is a dice roll, not a real aim direction; bot's gun model and sound are the same for every gun; holding a key against a wall counts as "moving" for the bot's accuracy penalty; bot has unlimited reserve ammo.
  - Gallery previews always render on High quality, even on Low.
  - Gun auto-pick after 10 s can start the round without mouse lock (browser needs a click).
  - Lab has a sealed glass room nobody can enter (wasted space, harmless).
