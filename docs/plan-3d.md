# Breachline 3D rebuild — spec

Source of truth for the v4 rebuild. The retro v3 game is in `legacy/retro.html` and is the reference for every gameplay rule not changed here.

## Tech
- three.js (npm), Vite, `vite-plugin-singlefile`. `npm run build` → one `dist/index.html` that works opened by double-click (file://). No other runtime dependencies, no network loads, no image files: all models, textures and previews are made in code.
- `npm run dev` for development. `npm test` runs the headless sim (below).
- Code in `src/`, split by job. **Game logic must not import three.js** (so it runs in Node for the sim):
  - `src/logic/` — map grid + collision + ray tests, weapons table, player rules, bot AI, round/match flow. Plain JS, deterministic given a seeded RNG.
  - `src/render/` — three.js scene built from logic state (maps, bot model, view-model gun, effects).
  - `src/ui/` — DOM menus, galleries, HUD (DOM + CSS over the canvas; minimap on a small 2D canvas).
  - `src/audio.js` — WebAudio sounds (port `beep`/`soundFrom` from legacy: panned, distance-attenuated).
  - `src/main.js` — wires it together, game loop.

## World model (logic)
- Maps are grids like legacy (`#` wall, `.` floor, `b` destructible cover, plus theme cell types). 1 cell = 1 unit. Each cell has a floor height (0 normal, 1.0 platform) and a solid height (walls 3.0, cover 2.0, so cover always hides a standing player). Ramp cells slope between floor heights so the player and bot can walk up.
- Movement: 2D collision on the grid (as legacy) + player/bot y = floor height under them. Can walk onto a cell if its floor is within 0.35 of the current floor, or via a ramp.
- Shots and line of sight: 3D ray marched in small steps (≈0.05) against cell solid heights and floor heights. Shots from eye height 1.6 above floor.
- Players have yaw and pitch (pitch clamp ±1.3 rad). Hitboxes: cylinder r=0.3, body from feet to 1.45, head 1.45–1.8. Headshot = weapon head multiplier.
- Mirrored maps, two spawns, best of five (first to 3), destructible + deployable cover (E, 3 plates), sprint, ADS, reload, pause — all as legacy.

## Weapons (logic/weapons.js — one table, tuned by sim)
Main gun picked before every round; pistol always carried. Keys: 1 main, 2 pistol, Q swap, mouse wheel swap.
| Gun | Feel |
|---|---|
| Rifle | Current gun. All-rounder. |
| SMG | Very fast fire, small mag, weak past ~8 units, +10% move speed. |
| Shotgun | 8 pellets, deadly under ~4 units, useless past ~10, slow pump. |
| Sniper | Body ~90, head kill, bolt action, big ADS zoom, heavy spread when not ADS, −10% move speed. |
| Pistol | Sidearm, semi-auto, quick swap. |
Fields: damage, headMult, pellets, fireDelay, auto, mag, reserve, reload, spreadHip, spreadAds, adsZoom, falloffStart, falloffEnd, minDamageMult, moveMult, swapTime.

## Bot (logic/bot.js)
Port everything from legacy: reaction time on first sight, magazine + reload ("RIVAL RELOADING — PUSH"), accuracy lower when the player moves/sprints, strafing, BFS route on the grid (respecting floor heights/ramps), breaks cover in its way, footsteps. Bot picks a random main gun each round (same table as the player) and uses it: its hit chance per shot comes from difficulty × weapon range; head-hit chance per difficulty.
Four difficulties: Rookie, Standard, Veteran, **Elite**. Targets (from `npm test`, scripted human-like player): Rookie ≈ player wins 90%+, Standard ≈ 70%, Veteran ≈ 50%, Elite ≈ 20–30%.

## Maps (5) — all mirrored, three routes, fair cover
1. **Industrial** — the legacy 19×19 layout, rebuilt in 3D.
2. **Night docks** — shipping containers (stacked = tall walls), cranes as set dressing, dark with floodlights and coloured lamps.
3. **Snow outpost** — bunkers, sandbag cover, trenches (lower floor channels), long sightlines, snow fog.
4. **Rooftops** — city rooftops, platforms at two heights with ramps, AC units/vents as cover, skyline backdrop.
5. **Underground lab** — tight corridors, glass-looking walls (still solid), bright clean lighting, close fights.
Each map: name, short blurb, grid, theme (palette, fog, lights, skybox colour, prop styles).

## Look
Clean low-poly: flat-shaded materials, soft shadows from one key light, hemisphere/ambient fill, fog per theme, simple procedural details (stripes, rivets, panel lines via geometry or tiny canvas textures). Bot = low-poly soldier (head, torso, arms, legs, gun) with hit flash and muzzle flash. First-person gun model per weapon with recoil, bob, reload animation, muzzle flash.

## Menus — gallery sliders
- Flow: Main menu → **Map gallery** → difficulty + START → before each round **Weapon gallery** (pick main gun, ~10 s timer, Enter/click to confirm, last pick pre-selected) → round.
- Gallery = horizontal slider of cards, centred card larger, others peeking at the sides. Move with ← → keys, A/D, arrow buttons, mouse wheel / trackpad sideways scroll, click-drag and touch swipe. Snap to a card. Enter or click the centre card selects.
- Map card: rendered preview image of that map (render each map once to an image at load), name, blurb, size/sightline tag.
- Weapon card: rendered 3D image of the gun, name, stat bars (damage, fire rate, range, mobility, mag size).
- Main menu keeps: difficulty select (4 levels), mouse sensitivity slider, record per difficulty, controls list.

## HUD (port from legacy)
Crosshair (spreads with movement/firing), hit marker + kill marker (+ headshot marker in a different colour), damage direction arc, vitals, ammo + current weapon, cover plates, round/score, minimap (rival shown only when seen or just after firing/being hit), round banner with MATCH POINT, low-ammo hint, toasts, end-of-match stats (accuracy, headshots, damage dealt/taken), saved settings + record in localStorage key `breachline3d`.

## Checks
- `npm test` — headless sim (Node, no three.js): plays full matches on every map × difficulty with a scripted human-like player (reaction delay, aim error, moves), prints win rates and asserts no crashes, bot never stuck > 5 s, every map's routes reachable from both spawns.
- `npm run build` succeeds; `dist/index.html` loads with no console errors; menus, galleries and a round work in Chrome.
