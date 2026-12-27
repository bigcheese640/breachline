# CrazyGames submission (Basic Launch, no SDK)

Files in this folder:
- Game: `breachline-web.zip` (just `index.html`, 761 KB). This is the CrazyGames build: `npm run build:cg`, then re-zip `dist-cg/index.html`. It loads their SDK for invites; the normal `npm run build` (itch/GitHub) has none of it.
- Covers: `cover-landscape.png` 1920x1080, `cover-portrait.png` 800x1200, `cover-square.png` 800x800 (made by Codex from `prompt.txt`)
- Videos: `preview-landscape.mp4` 1920x1080 15.8 s, `preview-portrait.mp4` 1080x1620 17.5 s (silent, open on the cover). Filmed by `autopilot.js` (the sim's player brain driving the dev build) and cut with `make.sh`.
  To re-film: `npm run dev -- --port 5199`, `python3 recv.py` (saves clips here), load the game in a 1920x1080 iframe, eval `autopilot.js` in it, then `__demo.setup(map, gun, skin, [minDist, maxDist, startInSight])` and `await __demo.record(name)`.

## Form fields
- **Title:** Breachline
- **Category:** Shooting
- **Tags:** FPS, 1v1, Multiplayer, Low Poly, Gun, Sniper
- **Orientation / devices:** desktop and mobile (landscape)

## Description

Breachline is a 1v1 shooter. You pick a gun each round. Against a bot you choose how long the match is: first to 3, 5 or 10 round wins. Online matches are first to 3.

You can play against a bot on Rookie, Standard, Veteran or Elite. To play a friend online, one of you hosts and gets a 4-character room code, and the other types it in. There's also a practice mode with endless rounds against a bot that barely hurts, for learning the maps.

There are 9 maps: Industrial, Night Docks, Snow Outpost, Rooftops, Underground Lab, Desert Market, Train Yard, Office Tower and Jungle Temple.

You get 7 main guns (Rifle, SMG, Shotgun, Sniper, Burst Rifle, Marksman and LMG) and a sidearm, either a Pistol or a Revolver. Each round you also get three steel cover plates to drop in front of you.

Winning rounds with a gun unlocks camo skins for it, up to Gold and Glow.

## Controls

- WASD to move, Shift to sprint, mouse to look
- Left click to fire, right click to aim
- R to reload
- 1, 2, Q or mouse wheel to switch guns
- E to deploy cover
- Esc to pause
- On phones and tablets: on-screen controls (play in landscape)
