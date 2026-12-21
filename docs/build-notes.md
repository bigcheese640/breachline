# Build notes (3D rebuild, stages A + B)

Done: 5 maps (Industrial, Night Docks, Snow Outpost, Rooftops, Underground Lab), 5 guns with real ADS poses + sniper scope, bot with 4 difficulties (swaps to its pistol), body collision, map + weapon gallery sliders, three.js render, HUD, menus, audio, headless sim over every map x difficulty.

## File map
- `index.html` Vite entry. `src/main.js` wires input, game loop, menus, `window.__bl` (dev only).
- `src/logic/` (no three.js, no DOM):
  - `maps/util.js` `quarterMap()` (write a top-left quarter, it is mirrored left-right and top-bottom), `maps/{industrial,docks,snow,roof,lab}.js`.
  - `rng.js` seeded RNG. `weapons.js` the one gun table + `falloff()`. `world.js` grid, heights, ramps, collision, 3D ray march, LOS, BFS.
  - `bot.js` bot AI + `DIFFICULTIES`. `game.js` `Game`: player rules, shooting, round/match flow, `events` queue.
  - `maps/industrial.js` map data + theme, `maps/index.js` the list (`MAP_LIST`).
- `src/render/`: `renderer.js` (scene, camera, events->visuals), `mapbuild.js` (map -> meshes, cover damage/debris, `themeScene()` sky/fog/lights), `decor.js` (per-theme scenery: cranes, snow flakes, skyline, ceiling), `previews.js` (renders each map + gun once to an image for the galleries), `botmodel.js`, `viewmodel.js` (5 guns), `fx.js` (tracers/sparks), `textures.js` (canvas textures).
- `src/ui/`: `hud.js` (HUD DOM + minimap + damage arc), `gallery.js` (the slider component), `menus.js` (menu, map gallery, weapon gallery, pause, report), `style.css`.
- `src/audio.js`, `src/settings.js` (localStorage `breachline3d`, validated).
- `test/sim.mjs` = `npm test [matches-per-cell, default 200]` (about 16 s). Env: `MAPS=snow,roof` subset, `GUN=shotgun` forces the player's gun, `LOG=1` one line per round, `VERBOSE=1` per-gun detail per cell. It asserts: spawns reach each other, 3 routes walkable (BFS), no bot idle > 5 s, no exceptions, win rate per difficulty inside a band, no gun dominant (spread <= 35 points), bodies push apart, bot swaps to pistol.

## Map format (how to add a map)
A map def (see `maps/industrial.js`):
```
{ id, name, blurb, tag,
  rows:   ['#####', '#..b#', ...]   // equal-length strings, one char per cell, 1 cell = 1 unit
  floors: ['00000', '0220<', ...]    // optional, same size. digit = floor height * 0.5 (2 = 1.0); m = -0.5, n = -1.0 (trenches)
                                     //   > < ^ v = ramp rising toward +x / -x / -y(up the rows) / +y
  legend: { 'x': { kind, solid, hp?, round? } },   // optional extra/overridden cell types
  routes: [[x,y],[x,y],[x,y]],       // one open cell per route (north/middle/south on the centre column); the test checks each is walkable from both spawns
  spawns: [{x,y,yaw},{x,y,yaw}],     // yaw 0 = looking +x
  theme:  { decor:'docks|snow|roof|lab', skyGrad:[top,bottom] (optional gradient sky), coverStyle:'sand|vent' (default crate), sky, fog:[c,near,far], ambient:[sky,ground,intensity], key:{color,intensity,dir}, floor, floorAlt, platform, wall, wallTrim, sheet, drum, crate, crateBand, accent, lamps:[{x,y,z,color,intensity,distance}], minimap:{wall,cover,platform} } }
```
- Default legend: `#` wall (solid 3), `.` floor, `b` destructible cover (solid 2, hp 65), `s` sheet wall (3), `d` drum (2.2, drawn round). `kind` picks the theme colour (`theme[kind]`), so a new kind (e.g. `container`) needs a `theme.container` colour, otherwise it falls back to `theme.wall`. `kind:'cover'` = destructible; anything else solid is permanent.
- A run of the same ramp char in a line is ONE long ramp (e.g. `<<` rises over 2 cells); the low end is the neighbour cell behind the run, the high end the neighbour ahead, so those must be flat cells at the right heights. Keep slope <= 0.5 per cell (the 0.35 step-up limit applies at 30 fps).
- Solid height is measured from the cell's floor. Walking: step up <= 0.35, drop down <= 1.25 (bots too). Edge rule: both cells' floors at the shared edge must match, so a platform edge without a ramp is a one-way drop.
- Legend entry extras: `look: 'container'|'ac'|'glass'|'round'`, `colors:[hex,...]` (container: one box per colour = stacked). `lamps` are `{x,y,z,color,intensity,distance}` (x,y grid, z height). Keep to <= ~8 lights.
- To add: create `maps/<id>.js`, add it to `MAP_LIST` in `maps/index.js`. The map gallery, previews, settings (`lastMap`) and `npm test` all loop over `MAP_LIST`, nothing else to wire.
- Mirroring: use `quarterMap()` (util.js) like the four new maps: you write the top-left quarter + centre column, it mirrors both ways (swapping `<` `>` and `^` `v`) and mirrors lamps. Industrial still writes its left half by hand.
- Not in the format: truly see-through glass (the lab glass is frosted and blocks shots and sight, so it is fair), lights inside walls. New props = a `look` in `mapbuild.js` or a scenery builder in `decor.js`.
- Ramps are checked at both edge ends inset by body radius (a ramp entered from its side is steeper than at its middle); `settle()` never drops a body below the ramp it overlaps (this fixed a real stuck bug on Rooftops).

## Game API
`new Game({mapDef, difficulty, seed})`, `game.loadMap(mapDef, difficulty)` (new world, new match), `game.newMatch(diff)` -> phase `pick`; `game.pick(gunId)` starts the round; `game.update(dt, input)`; read `game.player/bot/phase/wins/losses/stats`; drain `game.events`. Phases: pick -> live -> roundEnd -> (pick | matchEnd). `game.separate()` keeps the two bodies apart (called every update).
Bot has `cur: 'main'|'pistol'`, `mag`, `pmag`; it draws the pistol when the main mag is empty and you are within 9 cells, and reloads the main gun when nobody is close.

## Gallery API (`src/ui/gallery.js`)
`createGallery(rootEl, { items, render(item, i) -> html, index, label, noun, onChange(item, i), onSelect(item, i) })` -> `{ index, go(i), select(), destroy() }`. Call `destroy()` when the screen goes away (menus.js does this through its `cleanup` hook). Cards get `data-d` = distance from the centre (0..3) and class `on` for the centre one; the look is all CSS (`.gal-*`, `.gcard` in style.css). Input: arrows / A D / Home End, on-screen buttons, wheel + sideways trackpad (debounced: one flick = one card), drag/swipe, click a side card to go to it, Enter / click centre = `onSelect`. Dots + "2 / 5" counter under it, focus outline on the centre card, buttons have aria-labels.
- Map gallery: `showMaps(S, {onBack, onPlay(mapDef)})` in menus.js. Weapon gallery: `showPick(S, game, {onPick(gunId)})` (10 s auto-pick with a bar, last gun pre-selected). Stat bars come from `gunStats(weapon)` (menus.js), pictures from `render/previews.js` via `setPreview(kind, id, url)`.
- Dev (npm run dev only): `window.__bl.startMatch(diff, mapId).pick(gun)`, `__bl.nearBot(d)`, `__bl.mouse.ads = true`; URL `#play&gun=sniper&map=docks&near=7&ads&fire`.

## Balance (see the table in the stage A report; numbers live in `bot.js` DIFFICULTIES and `weapons.js`)
Bot fire rate = `shotDelay x weapon.botDelay`; hit chance = aim x range factor x far penalty - player move penalty (-0.08 moving, -0.2 sprinting); per-hit head chance per difficulty. Sim player is a script (0.3 s reaction, ~0.035 rad aim error, sprints the gap with SMG/shotgun), so gun win rates are indicative only.

## Unfinished / shaky
- Win rates are from the scripted sim player (0.3 s reaction, sees the bot up to 30 cells, the bot only 16), so they are indicative. Last run: see `docs/progress.md`. Lab Veteran is the highest (60%), Industrial Veteran 55%.
- Checked by driving headless Chrome (Metal GPU): menu, map gallery (keys, buttons, wheel flick, sideways flick, drag, side-card click), weapon gallery + 10 s auto-pick, a live round on all 5 maps, ADS on rifle/SMG/shotgun/pistol, sniper scope, built `dist/` serving. NOT checked: touch swipe on a real touch screen (only mouse drag, same code path via pointer events), pointer lock/mouse aim (impossible under automation), real GPU frame rate on other machines, audio, reload/swap animations by eye, the `file://` double-click path (Chrome automation refuses it; the build is a single file with no external loads).
- Preview images are rendered at load by a throw-away WebGL renderer (~1 s on an M4 GPU; under software GL it is slow and blocks the page). If a machine cannot make a second WebGL context the gallery cards would stay blank (no fallback image).
- Bot never uses deployable cover or the raised deck on purpose (only if BFS routes over it). Bot still breaks cover in its way.
- Lab glass is frosted and solid (blocks sight and bullets), not clear.
- Weapon gallery pictures are small and dark steel on a dark card; the HUD is faintly visible behind the galleries.
- Sniper ADS hides the view-model (scope overlay in `hud.js`); the other four have real sight lines (`ADS` table + sight parts in `viewmodel.js`). The SMG red-dot frame is chunky.
- Snow trench: only one sandbag per trench (more made the sim too hard). Falling snow is 800 points, no collision.
- Sound is the legacy beep set plus per-gun variants. LAN mode not ported (as planned).

## Performance + bot fixes (playtest: stutters, flicker, bot stuck on crates)
Root causes found (measured with `#bench=<map>` on the old build: 48-71 fps, worst frames 0.4-1.1 s):
- **Stutters**: shaders compiled on first use (first bot muzzle flash / PointLight, first spark, first gun swap, first debris) = 100-500 ms frames mid-round; new Mesh+Material per tracer/spark/debris/crack; every material shaded with 3-5 PointLights; 2048 PCF shadow map redrawn every frame (bot + all decor casting); pixel ratio 2; HUD rewrote ~25 DOM nodes and the minimap every frame.
- **Flicker/shaking**: the bot's heading flipped every frame between waypoints / strafe; camera height followed `settle()` exactly (jumps at ramp sides and drops); bob and gun bob snapped on/off when you start/stop moving; crack slabs sat exactly on the crate face (z-fight); the bot's real shadow swam on the shadow map.
- **Bot stuck**: model was wider than its 0.23 radius; the sees-you branch walked straight at/away from you and strafed into crates; LOS flickering around corners made it dither between "fight" and "route"; BFS and the body disagreed on ramp side entries (radius 0.19 edge check, 0.23/0.3 body), so it stood at a ramp side for ever; `walkLine` guessed the body height wrong on a descending ramp; nothing noticed it was stuck.

What changed:
- `fx.js`: pooled tracers/sparks (48/192), shared materials per colour, fade by scaling. `mapbuild.js`: 7 shared crate tint materials, shared geometries, 54 pooled debris chunks, crack slabs offset 0.485, lamps are glow sprites + floor light pools (no PointLights; no light is ever added/removed). Bot muzzle light and gun-flash light removed. Decor no longer casts shadows.
- `renderer.js`: graphics presets (`GFX`: high = ratio 1.5 / 2048 shadows / AA, medium = 1.25 / 1024 / no AA, low = 1 / no shadows / no AA), static shadow map (`shadowMap.autoUpdate=false`, redrawn only when cover breaks / new round / deploy), bot blob shadow, `prewarm()` renders everything once (bot, flash, pools, every gun) when a map loads so no shader compiles mid-round, smoothed camera height / bob / bot yaw, no per-shot allocations. Map switch disposes old materials + textures.
- `main.js`: logic runs in equal steps of at most 1/50 s (a slow frame no longer makes bigger collision steps). Graphics select on the main menu (saved in settings, page reloads because antialias is fixed at context creation). Default: Medium on screens with devicePixelRatio > 1.5 (Retina), High otherwise. Dev: `?gfx=low#bench=docks`.
- `hud.js`: DOM writes only when a value changed; minimap static layer cached (redrawn when `world.ver` changes); arc canvas cleared only after it drew.
- Bot (`bot.js`, `world.js`, `game.js`, `botmodel.js`): `BOT_R` 0.3 (= hit radius) used everywhere (`PLAYER_R` 0.19); model narrowed + gun shortened to fit; sees-you branch uses `walkLine` and falls back to the BFS waypoint when blocked, flips strafe when blocked, stops retreating when backed against something, walks the path for 1 s when boxed in; keeps fighting 0.5 s after losing LOS (no dithering); route re-centres on the cell before a segment that would clip a corner; `path/_bfs/edgeOk` take the body radius (the bot's ramp side entries are now judged with its real width); `walkLine` uses `lowestZ` (same rule as `settle`); two watchdogs (0.4 s low movement, 2 s low net progress) re-path, flip strafe and step to the cell centre.
- Retuned for the stronger bot: standard `aim .91 / shotDelay .15`, veteran `.95 / .135 / speed 2.8`, elite `.97 / .105`.
- Test: `npm test` now asserts the bot is never stuck (tried to move on every tick of 2 s with < 0.3 net progress, in any state; it must recover within 0.5 s) and checks routes with the bot's radius. `STUCKDBG=1` prints the last 2 s of the first stuck spell. Pure strafing at the preferred range (fwd = 0) is not counted as "trying to move" (it is an intended standoff); blocked strafes are handled by the flip/watchdog code instead.
- Benchmark: `http://localhost:5173/#bench=docks` (dev only, `src/dev/bench.js`) plays 20 s (bot fight, cover breaking, ADS, strafing) and leaves `window.__benchResult` (fps, p99, max, CPU time per frame, draw calls). Headless Chrome numbers below used `--use-angle=metal --disable-frame-rate-limit --disable-gpu-vsync`, 1280x720 at devicePixelRatio 2.

Numbers (fps / p99 frame ms / worst frame after the first 60 frames ms): old build vs new High vs new Medium
| map | old | High | Medium |
|---|---|---|---|
| Industrial | 71 / 39 / 559 | 142 / 29 / 79 | 223 / 16 / 26 |
| Night Docks | 49 / 88 / 105 | 131 / 26 / 72 | 215 / 22 / 540* |
| Underground Lab | 50 / 121 / 1149 | 128 / 26 / 79 | 293 / 12 / 31 |
| Snow Outpost | 62 / 58 / 74 | 109 / 31 / 123 | 310 / 10 / 21 |
| Rooftops | 48 / 195 / 685 | 111 / 56 / 230 | 294 / 11 / 29 |
*one-off; 3 re-runs of Docks/Medium gave 322 / 51 / 101 ms worst. Spikes of 100-500 ms still appear now and then in headless Chrome (also on Low), and they are not in `renderer.frame` CPU time, so they look like GPU/headless noise, not game code. Not confirmed on a real window.

## Notes from the 21 Dec second-review fixes
- Frame loop (`main.js`): a frame is capped at 0.1 s (5 x 1/50 s) and split in equal steps of <= 1/50 s, so it runs real-time down to 10 fps; a longer stall (hidden tab) is dropped, not replayed. Equal split instead of a fixed 50 Hz accumulator because a fixed step judders on 60 Hz screens. Player fire timer (`fireT`) may go down to `-dt` and `shoot()` does `fireT += delay`, so the overshoot carries over (rate no longer depends on fps) but idling can't bank a burst.
- Aim: the camera pitch is `p.pitch + p.recoil * KICK` (`KICK` exported from `game.js`); `shoot()` uses the same value, so what you see is where it goes (including the sniper scope). The kick still builds up in sustained fire like before.
- Bot accuracy penalty uses `player.movedNow / sprintNow` (really moved > half the intended distance this tick), not held keys. `moving/sprint` stay key-based for the bob/view-model.
- Bot ammo: `res` (main reserve, `WEAPONS[id].reserve`) and `pres` (pistol reserve). Cover shots cost a bullet. `botRearm()` after every shot: empty main -> pistol if close or no main reserve; reload from reserve otherwise; pistol dry -> main if it has ammo, else reload pistol, else reload main, else "scrounge" (4 s, finds one pistol magazine, then fights on with it). Never idle. Sim has a dry-bot check.
- Bot gun look/sound: `botmodel.js` reuses `gunModel()` from the view-model (half size, shows `bot.cur === 'pistol' ? pistol : bot.wid`); `botShot` events carry the gun `id` and `audio.js` plays the same per-gun sound as the player's.
- Map switch frees: `mapGroup.dispose()` (tree + damage tints + cached crate geometry), lights (`dispose()` frees the shadow map), sky texture. The old map is disposed AFTER the prewarm render of the new one: disposing before left one cover texture behind per Snow visit (shadow pass). Check: `__bl.renderer.gl.info.memory` stays flat over 20 switches.
- Gallery previews take the graphics preset (`renderer.q`): Low = no antialias, no shadows.
- Pointer lock: after a gun pick the state is `hold` (round built, loop doesn't run it). Lock arrives within ~200 ms (LOCK IN click) -> play; else the CLICK TO DEPLOY card shows and the round waits for the click. Dev helpers (`__bl.pick`, `#play`) skip the hold.
- Rookie row: aim 0.88, shotDelay 0.22, react 0.5, speed 1.9, sight 24 (a short sight made rookie passive vs rifle and inflated the rifle-vs-shotgun gap on Rooftops).
- Lab: west glass cell of the glass room is open (`'#......g.'` row), mirrored to all four rooms.
- Old LAN server: `node legacy/server.cjs` (127.0.0.1:8787; `LAN=1` for the Wi-Fi, `PORT=` to change). Serves `legacy/retro.html`. State fields x,y,a,hp,round (clamped numbers) + ready,alive (booleans); events shot{x,y,a,damage} cover{x,y,hp} round{winner,round}; everything else dropped. 64 KB body cap, 64 events per request, 60 requests/s per IP (429).

## Online play (test it)
- `npm test` also runs `test/net.mjs` (two `Game`s joined by an in-memory channel through `netsync.js`: round start, movement, hit claims, kill, scores, cover/deploy, garbage/oversized/out-of-range messages, flood limit).
- Two-tab test: `npx vite --host 127.0.0.1 --port 5193 --strictPort`; tab 1 ONLINE > HOST > pick map, note the code; tab 2 ONLINE > JOIN > code. Uses the public PeerJS broker. Drive from the console: `__bl.keys.KeyW = true`, `__bl.nearBot(5); __bl.mouse.fire = true`, `__bl.net.sync`, `__bl.game`. In dev a hidden tab is stepped by a timer (no animation frames there), so both tabs keep playing. Editing `src/` reloads the pages and drops the match.
- Messages (JSON strings, max 400 bytes, type in `t`): hello, pick, start, s (state), hit, cover, deploy, died, again, restart, bye.
