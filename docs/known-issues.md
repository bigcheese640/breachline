# Known issues

- Balance comes from a scripted sim player (sees farther than the bot), so it needs a real hand playtest.
- Not checked by automation: mouse aiming / pointer lock, audio, reload and swap animations, opening `dist/index.html` by double-click, touch swipe on a touch screen.
- Gallery previews come from a second WebGL renderer at load; on a machine that can't make one the cards stay blank (no fallback).
- Look: gun images in the gun gallery are small and dark, SMG red-dot frame is chunky, the HUD shows faintly behind the galleries.
- Bot doesn't use deployable cover or go for the raised deck on purpose.
- LAN/online multiplayer not ported to 3D. Old retro game `legacy/retro.html` + its 2-player server `legacy/server.cjs` (localhost only unless `LAN=1`).
- Flicker was fixed from the code (z-fight offsets, static shadows, smoothing), but flicker cannot be seen in still screenshots or measured by the sim: needs a hand playtest on all five maps. Gun tip still pokes ~0.3 into a crate when the bot stands pressed against it facing it.
- Headless benchmark still shows occasional 100-500 ms frames (also on Low); cause not pinned down.
- Graphics change reloads the page (antialias is fixed at context creation).
- Balance (sim, 200 matches, rookie/standard/veteran/elite win %, after the 21 Dec second-review fixes): Industrial 88/68/50/28, Docks 95/69/45/16, Snow 95/68/58/22 (`botAim: 0.95`), Rooftops 89/66/50/15 (`botAim: 0.88`), Lab 96/62/48/30. Rookie is now ~90%.
- Rooftops "no dominant gun" check passes by a hair (rifle 71 vs shotgun 36 = spread 35, limit 35); any bot/gun change there can tip it. The sim has noise of about +-3 points per cell.
- Bot hit chance is a dice roll, not a real aim direction.
- Bot's gun can poke into a crate/wall when it stands against it (sniper longest, ~0.7 past the body). Visual only.
- Shot origin is the eye (`p.z + EYE`), the camera also has a small walking bob and a smoothed height on ramps, so the shot starts up to ~0.03-0.2 off the camera centre (parallel, not angular).
- The bot's cover shots do a fixed 26 damage whatever gun it holds (but cost a bullet).
