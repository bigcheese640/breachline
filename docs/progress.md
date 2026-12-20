# Progress

- Version 1: browser-tested relay defence prototype, preserved in Git history.
- Version 2: 19-by-19 mirrored arena, best-of-five bot duel, floor and wall detailing, round HUD and replay.
- Chrome checked: map rendering, bot movement, pointer lock, shooting and pause. Node VM confirmed symmetrical map, movement, AI pursuit, kills and round progression.
- Local multiplayer server groundwork added for later, currently stopped. Its API smoke test passed.
- Version 3 (polish pass, 2026-12-20): bot reaction time, bot magazine and reload ("RIVAL RELOADING — PUSH"), bot accuracy drops when you move or sprint, rival only on minimap when seen or after firing, hit markers and kill marker, red arc showing where you were shot from, bot muzzle flash, panned and distance-based bot gunshot/footstep sounds, big round-won/lost banner with match point, end-of-match stats, saved mouse sensitivity, difficulty and win/loss record, low-ammo hint. Post-match menu now has difficulty select.
- Checked: Node sim of full matches at all three difficulties (win and loss paths, record saved), Chrome check of menu, HUD, hit marker, damage arc, muzzle flash, round banner, no console errors.
