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
