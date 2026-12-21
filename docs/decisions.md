# Decisions

- Desktop first-person, original offline prototype with simple raycast visuals.
- Replace wave defence with best-of-five bot duels at Alex’s request. Multiplayer over the internet deferred.
- Keep experimental same-Wi-Fi connection code for later development. Show bot play only when opening the HTML file directly.
- Minimap no longer shows the bot at all times (it was a free wallhack); it shows while in view and briefly after the bot fires or is hit.
- Settings (sensitivity, difficulty, record) are kept in browser localStorage under `breachline`.
- 2026-12-21: Rebuild in real 3D (three.js + Vite, single-file build) before adding content, so nothing is built twice. Clean low-poly look, everything made in code.
- Content for v4: 5 maps (Industrial, Night docks, Snow outpost, Rooftops, Underground lab), guns Rifle/SMG/Shotgun/Sniper + Pistol sidearm, picked before each round. Map and gun choice are scrolling gallery sliders (Alex's request).
- Bot: 4 levels, Veteran ≈ 50/50, new Elite above it. Tuned with the headless sim.
- LAN mode not ported to 3D yet; `legacy/server.cjs` and the retro game (`legacy/retro.html`) are kept.
- Full spec: `docs/plan-3d.md`.
- 2026-12-21: new maps are written as one mirrored quarter (`maps/util.js`) so they are fair by construction; balance is tuned by changing layouts (cover placement), never by special-casing the bot. Lab glass is frosted + solid. Map/gun previews are rendered in code at load (no image files).
- 2026-12-21 (after playtest): the sim's scripted player is pitched at an ordinary human, not a good one, and the win-rate bands are measured against it. Per-map `botAim` is the accepted knob for map-to-map balance (Docks 1.22, Snow 0.95, Rooftops 0.75, Lab 0.92); layout changes on Rooftops made the bot stronger. Tutorial = tips during the first match (shown once each, on by default, turned off after the first finished match), not a separate training mode.
<<<<<<< HEAD
- 21 Dec maps: Desert `botAim 0.75` (the floor of the allowed range; open and waist-high cover favour the bot), Train Yard 0.9, Office 1.0, Jungle 0.97. Ramps get walls/low walls on their sides (stairwells): the bot body (r 0.3) can't step off the side of a sloped ramp that BFS says is fine, and it got stuck. Don't leave 1-wide windows into dead-end pockets (a bot strafing past a gap sees you for under 0.5 s, so its reaction timer restarts and it never fires): keep openings 2+ cells wide. Office walls/glass are 3.6 high under a 3.6 ceiling so the mezzanine eye (2.6) fits.
=======
- 2026-12-21 Online 1v1: room code over PeerJS (peer id `breachline-<4 chars>`); the free public PeerJS broker only introduces the browsers, game data then goes peer-to-peer. Each side is authoritative for itself and sends its state 20x/s; the shooter claims `hit {dmg, head}` and the victim applies it (damage capped to the friend's gun); cover damage/deploys are sent too. Host picks the map and its score/round number is the truth (sent with each `start`); a double KO counts as the host's loss. Online the round never freezes (pause menu and the deploy prompt are overlays) and the bot AI is skipped (`game.remote`; `game.bot` is the friend's avatar, shown 100 ms in the past). Logic stays pure in `logic/netsync.js`; everything received is whitelisted/range-checked in `parse()`. PLAY AGAIN = rematch on the same map once both click.
>>>>>>> net
