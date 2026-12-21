# Progress

- Version 1: browser-tested relay defence prototype, preserved in Git history.
- Version 2: 19-by-19 mirrored arena, best-of-five bot duel, floor and wall detailing, round HUD and replay.
- Chrome checked: map rendering, bot movement, pointer lock, shooting and pause. Node VM confirmed symmetrical map, movement, AI pursuit, kills and round progression.
- Local multiplayer server groundwork added for later, currently stopped. Its API smoke test passed.
- Version 3 (polish pass, 2026-12-20): bot reaction time, bot magazine and reload ("RIVAL RELOADING — PUSH"), bot accuracy drops when you move or sprint, rival only on minimap when seen or after firing, hit markers and kill marker, red arc showing where you were shot from, bot muzzle flash, panned and distance-based bot gunshot/footstep sounds, big round-won/lost banner with match point, end-of-match stats, saved mouse sensitivity, difficulty and win/loss record, low-ammo hint. Post-match menu now has difficulty select.
- Checked: Node sim of full matches at all three difficulties (win and loss paths, record saved), Chrome check of menu, HUD, hit marker, damage arc, muzzle flash, round banner, no console errors.
- 2026-12-21 v4 stage A: three.js + Vite rebuild, 5 guns, 4-level bot (incl. Elite), Industrial map with ramps/platforms, DOM HUD, headless sim.
- 2026-12-21 v4 stage B: map gallery + weapon gallery sliders, 4 new maps (Night Docks, Snow Outpost, Rooftops, Underground Lab), real ADS sights + sniper scope, player/bot body collision, bot swaps to pistol, negative floors (trenches), `npm test` runs every map x difficulty (200 matches per cell, ~16 s). See `docs/build-notes.md`.
- v4 checked by main session: `npm test` passes (all maps inside win-rate bands), build 615 KB single file, Chrome: map gallery → gun gallery → live round on Rooftops, pause, match report, no console errors.
- Next: hand playtest with a real mouse (feel, balance, sounds), then fix what comes up.
- Performance + bot fixes done (see build-notes). Win-rate table retuned; bot never stuck > 2.5 s in sim.
- 21 Dec: Codex second-opinion review. Fixed: Snow strips behind the trenches unreachable for the bot, bot drawn at the wrong height on raised/sunken floors, Lab row too wide, dead bot firing after the round ended, cover deploying on top of a body, bot never firing when strafing at a crate edge (reaction timer kept restarting), bad saved map name crashing the start. Sim now checks every walkable cell is reachable by the bot and every map row is the same width. Leftovers in known-issues.
- 21 Dec second-review fixes (11): frame cap 0.1 s + fire-timer carry, shots use the camera kick, real-movement accuracy penalty, bot reserve ammo + scrounge, per-gun bot model/sound, map-switch GPU frees, previews follow graphics setting, CLICK TO DEPLOY hold, rookie retuned (~90%), Lab doorway, `legacy/server.cjs` hardened.
