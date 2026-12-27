# itch.io page (Alex uploads it)

## Settings
- **Title:** Breachline
- **Kind of project:** HTML (played in browser)
- **Upload:** `itch/breachline-web.zip` (just `index.html` inside), tick "This file will be played in the browser"
- **Viewport:** 1280 × 720, tick "Fullscreen button" and "Mobile friendly" (landscape)
- **Pricing:** $0 or donate, $2 suggested (as set on the live page, seen 26 Dec)
- **Genre:** Shooter
- **Tags (10, the maximum; changed 26 Dec):** 1v1, arena-shooter, fast-paced, first-person, fps, low-poly, multiplayer, online-multiplayer, pvp, threejs. Left out on purpose: shooter and browser (itch says not to repeat the genre or platform) and singleplayer (about 199,000 web games on that page, so nobody would find it there)
- **Metadata tab:** engine Three.js (added 26 Dec); keyboard, mouse, touchscreen; 1-2 players; English
- **Cover image:** `itch/cover.png` (630 × 500)
- **Screenshots:** `itch/shot-*.jpg` (desert, jungle, gun pick with skins)
- **Short description (changed 26 Dec):** Free 1v1 FPS in your browser, no download. Duel 4 levels of bot or a friend online with a room code. 9 maps, 7 guns.

## Description (paste this)

Breachline is a 1v1 shooter that runs in your browser, with nothing to download and no account needed. You pick a gun each round. Against a bot you choose how long the match is: first to 3, 5 or 10 round wins. Online matches are first to 3.

You can play against a bot on Rookie, Standard, Veteran or Elite. To play a friend online, one of you hosts and gets a 4-character room code, and the other types it in. There's also a practice mode with endless rounds against a bot that barely hurts, for learning the maps.

There are 9 maps: Industrial, Night Docks, Snow Outpost, Rooftops, Underground Lab, Desert Market, Train Yard, Office Tower and Jungle Temple.

You get 7 main guns (Rifle, SMG, Shotgun, Sniper, Burst Rifle, Marksman and LMG) and a sidearm, either a Pistol or a Revolver.

Winning rounds with a gun unlocks camo skins for it, up to Gold and Glow.

Controls
- WASD move, Shift sprint, mouse to look, left click to fire, right click to aim
- R reload, 1 / 2 / Q / mouse wheel to switch guns, E to deploy cover, Esc to pause
- On phones and tablets there are on-screen controls (play in landscape)

Made with three.js. The source code is on GitHub: https://github.com/bigcheese640/breachline

You can also play it on its GitHub page: bigcheese640.github.io/breachline

## Live now (27 Dec 2026)
- Page: https://bigcheese640.itch.io/breachline (changed 27 Dec; the old breachline.itch.io links forward to it)
- Build with the rival's arms fixed (same as commit `b2771dc`), the 3 screenshots from `itch/`, the description and the second devlog are up: https://bigcheese640.itch.io/breachline/devlog/1917460/longer-matches-and-a-next-bot-button
- Theme (changed 27 Dec): BG #0d1620, BG2 #152331, text #ece6d8, link #f5a83c, headers #fff3d6, buttons #d9362b. Embed BG picture: `store/gamejolt/itch-embed-1280.jpg` (not in git), which must be exactly 1280 x 720 because itch doesn't scale it.
- Screenshots setting: Sidebar (Auto hides them).
- Not checked: how the page looks on a phone.

## Updating the build
- Uploading a new `breachline-web.zip` with the same name replaces the old file, but it comes in with "This file will be played in the browser" unticked: tick it and Save straight away, or the page has no Run game button. itch can take ~1 min to show "Run game" again.
