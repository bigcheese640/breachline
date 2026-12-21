# Stage A notes (3D rebuild)

Done: Industrial map, 5 guns, bot with 4 difficulties, three.js render, HUD, menus, audio, headless sim. Stage B = gallery sliders, 4 more maps.

## File map
- `index.html` Vite entry. `src/main.js` wires input, game loop, menus, `window.__bl` (dev only).
- `src/logic/` (no three.js, no DOM):
  - `rng.js` seeded RNG. `weapons.js` the one gun table + `falloff()`. `world.js` grid, heights, ramps, collision, 3D ray march, LOS, BFS.
  - `bot.js` bot AI + `DIFFICULTIES`. `game.js` `Game`: player rules, shooting, round/match flow, `events` queue.
  - `maps/industrial.js` map data + theme, `maps/index.js` the list (`MAP_LIST`).
- `src/render/`: `renderer.js` (scene, lights, camera, events->visuals), `mapbuild.js` (map -> meshes, cover damage/debris), `botmodel.js`, `viewmodel.js` (5 guns), `fx.js` (tracers/sparks), `textures.js` (canvas textures).
- `src/ui/`: `hud.js` (HUD DOM + minimap + damage arc), `menus.js` (menu, weapon pick, pause, report), `style.css`.
- `src/audio.js`, `src/settings.js` (localStorage `breachline3d`, validated).
- `test/sim.mjs` = `npm test [matches-per-difficulty, default 150]`. Env: `GUN=shotgun` forces the player's gun, `LOG=1` prints one line per round.

## Map format (how to add a map)
A map def (see `maps/industrial.js`):
```
{ id, name, blurb, tag,
  rows:   ['#####', '#..b#', ...]   // equal-length strings, one char per cell, 1 cell = 1 unit
  floors: ['00000', '0220<', ...]    // optional, same size. digit = floor height * 0.5 (2 = 1.0, negative not supported yet)
                                     //   > < ^ v = ramp rising toward +x / -x / -y(up the rows) / +y
  legend: { 'x': { kind, solid, hp?, round? } },   // optional extra/overridden cell types
  spawns: [{x,y,yaw},{x,y,yaw}],     // yaw 0 = looking +x
  theme:  { sky, fog:[c,near,far], ambient:[sky,ground,intensity], key:{color,intensity,dir}, floor, floorAlt, platform, wall, wallTrim, sheet, drum, crate, crateBand, accent, lamps:[{x,y,z,color,intensity,distance}], minimap:{wall,cover,platform} } }
```
- Default legend: `#` wall (solid 3), `.` floor, `b` destructible cover (solid 2, hp 65), `s` sheet wall (3), `d` drum (2.2, drawn round). `kind` picks the theme colour (`theme[kind]`), so a new kind (e.g. `container`) needs a `theme.container` colour, otherwise it falls back to `theme.wall`. `kind:'cover'` = destructible; anything else solid is permanent.
- A run of the same ramp char in a line is ONE long ramp (e.g. `<<` rises over 2 cells); the low end is the neighbour cell behind the run, the high end the neighbour ahead, so those must be flat cells at the right heights. Keep slope <= 0.5 per cell (the 0.35 step-up limit applies at 30 fps).
- Solid height is measured from the cell's floor. Walking: step up <= 0.35, drop down <= 1.25 (bots too). Edge rule: both cells' floors at the shared edge must match, so a platform edge without a ramp is a one-way drop.
- To add: create `maps/<id>.js`, add it to `MAP_LIST` in `maps/index.js`. `npm test` loops over `MAP_LIST` (reachability + win rates per map). The renderer takes `theme` from the def; `main.js` currently always uses `MAP_LIST[0]` (stage B: map gallery).
- Mirroring: Industrial writes the left half and mirrors in code (swapping `<` and `>`). Do the same for fairness.
- Things the format can't do yet: negative floors (trench cells: `base` is fine, but only digits >= 0 are parsed), glass walls (see-through but solid), skyline/prop meshes, lights inside walls. Props = add to `mapbuild.js` keyed on a theme field.

## Game API (for the gallery UI in stage B)
`new Game({mapDef, difficulty, seed})`, `game.newMatch(diff)` -> phase `pick`; `game.pick(gunId)` starts the round; `game.update(dt, input)`; read `game.player/bot/phase/wins/losses/stats`; drain `game.events`. Phases: pick -> live -> roundEnd -> (pick | matchEnd). `showPick` in `ui/menus.js` is the placeholder list to replace; it already has the 10 s auto-pick and remembers the last gun in settings.

## Balance (see the table in the stage A report; numbers live in `bot.js` DIFFICULTIES and `weapons.js`)
Bot fire rate = `shotDelay x weapon.botDelay`; hit chance = aim x range factor x far penalty - player move penalty (-0.08 moving, -0.2 sprinting); per-hit head chance per difficulty. Sim player is a script (0.3 s reaction, ~0.035 rad aim error, sprints the gap with SMG/shotgun), so gun win rates are indicative only.

## Unfinished / shaky
- Weapon and map galleries: stage B (placeholder list for guns; map is fixed to Industrial).
- No Chrome click-through done by me, only headless screenshots of menu + a round (render, HUD, gun models, bot, tracers, sparks all appeared, no console errors). Not checked by eye: ADS/scope overlay, reload/swap animations, cover breaking visuals, damage arc, pause/report screens, pointer lock.
- Cover cracks/debris and the bot's death topple are simple. No ceiling or skybox props. Shadows use one 2048 map (fine for a 19x19 arena, would need tuning for bigger maps).
- Bot never swaps to a pistol, never uses deployable cover, doesn't use the platform on purpose (only if BFS routes over it).
- Sound is the legacy beep set plus per-gun variants; no real samples.
- Shotgun/SMG players in the sim have to cross open lanes under fire, so they are weaker there than a human using cover would be.
- LAN mode not ported (as planned).
