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
- 2026-12-21 guns: burst = `burst: 3, burstGap` fields (a started burst finishes by itself; the full `fireDelay` comes after the 3rd round, reload/swap cancels it). LMG spread growth = `bloom`/`bloomMax` on the weapon (adds to spread per shot, decays 0.15/s). Marksman adsZoom 2.2 so no scope overlay (that starts at 3). Sidearm slot key stays `pistol`; its `id` is the chosen sidearm (`SIDEARMS` in weapons.js). The bot keeps the normal pistol and does not use burst/bloom (it only reads damage/botDelay/falloff). Balance was done only on the new guns' stats + bot fields (botDelay/botPref); falloff of the new guns is short on purpose because the sim's sniper loses to long-range bot guns.
- 2026-12-21 guns balance: the 3 new main guns dilute the bot's gun pool, which made Industrial/veteran too hard (23% vs 35-65 band) and no new-gun-only tuning fixed it (~60 sim runs), so Industrial got `botAim: 0.9` (the one existing-map change). Bot-side strength of new guns is set by botDelay (burst 1.22, marksman 3.6, lmg 0.91); the bot's speed also uses moveMult, so the LMG bot is slow.
