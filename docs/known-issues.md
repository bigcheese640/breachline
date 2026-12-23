# Known issues

- Balance comes from a scripted sim player (sees farther than the bot), so it needs a real hand playtest.
- Not checked by automation: mouse aiming / pointer lock, audio, reload and swap animations, opening `dist/index.html` by double-click, touch swipe on a touch screen.
- Gallery previews come from a second WebGL renderer at load; on a machine that can't make one the cards stay blank (no fallback).
- Look: gun images in the gun gallery are small and dark, SMG red-dot frame is chunky, the HUD shows faintly behind the galleries.
- Bot doesn't use deployable cover or go for the raised deck on purpose.
- LAN/online multiplayer not ported to 3D. Old retro game `legacy/retro.html` + its 2-player server `legacy/server.cjs` (localhost only unless `LAN=1`).
- Flicker was fixed from the code (z-fight offsets, static shadows, smoothing), but flicker cannot be seen in still screenshots or measured by the sim: needs a hand playtest on all five maps. Gun tip still pokes ~0.3 into a crate when the bot stands pressed against it facing it.
- Headless benchmark still shows occasional 100-500 ms frames (also on Low); cause not pinned down.
- Graphics change reloads the page (antialias is fixed at context creation).
- Balance (sim, 200 matches, human-pitched sim player, rookie/standard/veteran/elite win %, 21 Dec playtest retune): Industrial 100/77/38/21, Docks 100/76/42/15 (`botAim 1.22`), Snow 99/74/62/25 (`0.95`), Rooftops 98/63/50/17 (`0.75`), Lab 100/81/55/13 (`0.92`). Sniper is the weakest gun for the sim player (38-45% rounds). Noise about +-3 points per cell.
- Bot hit chance is a dice roll, not a real aim direction.
- Shot origin is the eye (`p.z + EYE`), the camera also has a small walking bob and a smoothed height on ramps, so the shot starts up to ~0.03-0.2 off the camera centre (parallel, not angular).
- The bot's cover shots do a fixed 26 damage whatever gun it holds (but cost a bullet).

- New maps (Desert, Yard, Office, Jungle): balance is from the sim only, no hand playtest yet. Bot weakness found while testing: standing in a pocket it can only see through a 1-cell gap, it strafes past the gap and its reaction timer keeps restarting, so it never fires (worked around in the layouts, bot not changed). Bot body can't step sideways off a sloped ramp (BFS says yes, collision says no): ramps are walled on the sides. Bench (medium, headless, noisy): Industrial 36 fps / 72 calls, Jungle 39 / 111, Desert 56 / 65, Yard 50 / 80, Office 55 / 56.
- Online damage is trust-based (the shooter says what it hit, capped at what the gun can do per shot): fine between friends, not cheat-proof. Cover deploys that land on the other player's body are ignored on that side (tiny chance of a cover mismatch).
- Online: the guest's/host's gun-pick click can't give mouse lock (the round starts when both have picked), so you usually get CLICK TO DEPLOY and the round is already running while it shows. Hidden-tab/backgrounded players stop sending state (rAF pauses).
- Online not tested: `file://` in Safari/Firefox (only the built file over http://127.0.0.1 in Chrome), two different networks, packet loss.
- Revolver has no bot use. Sidearm choice is a button on the pick screen only (no keyboard shortcut).
- 21 Dec merge (guns + maps + online): the 4 new bot guns made the new maps harder, so botAim was retuned (Desert 0.7, Yard 0.82, Office 0.87, Jungle 0.85). Office Tower is allowed a 40-point gun gap in the sim (`gunSpread: 40`) because the sniper is meant to be weak indoors. Industrial has `botAim 0.9` (from the guns branch).
- Online always uses the pistol as sidearm (the revolver choice is ignored online), because the other player only learns your main gun.
- Online: Alex confirmed a real online match works (22 Dec). Previously only tested between two Chrome tabs on one Mac, served over http; untested on Safari, on file:// (double-click), and across two real home networks. Strict networks (school/work) may block the connection (no relay server).
- Touch is untested on a real phone. Watch on iOS Safari: pointer events/`touch-action` quirks (touchmove preventDefault is added as a backup), 100vw/100vh vs the address bar, no fullscreen API on iPhone, audio needs a first tap (initAudio runs on deploy), notch safe areas (only `viewport-fit=cover` set, no insets), WebGL load on old phones. Look sensitivity (x1.6 in main.js) and button positions are guesses.
- Touch: the in-round hint/tip and the keyboard controls list are hidden in touch mode. Short screens (under 540 px tall) get a compact menu layout (picture left, text right); checked in an 844x340 frame in Chrome and by Alex on an iPhone in Safari (22 Dec, "fine now").
- Skins: online always uses the pistol, so a revolver skin choice does nothing online.
- Skins: camo is UV-mapped per box face, so it stretches on long thin parts. FPS on medium not measured with numbers.
- Kill feed/report: the bot's headshots are not tracked (its damage is a dice roll), so rival kills never show HEADSHOT. Online headshots come from the friend's claim. Only checked in a narrow (500 px) Chrome viewport; the window resize did not apply, so 1280x720 is unchecked.
- CrazyGames build (`npm run build:cg`, `src/crazygames.js`): invites done via the SDK (room report, invite link, join listener, instant multiplayer); all green in their QA checker on 23 Dec. Not done: showing CrazyGames usernames in game and SDK mute (both Full Launch). Joining via a live invite between two real CrazyGames accounts is untested (only simulated locally with `?room=CODE`).
