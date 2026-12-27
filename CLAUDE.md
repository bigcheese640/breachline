# Breachline

Browser FPS. v4 is a three.js + Vite rebuild in `src/` (spec: `docs/plan-3d.md`). The old one-file retro game is `legacy/retro.html`. Project state lives in `docs/`.

## Commands
- `npm run dev` — dev server on localhost (use this for Chrome checks).
- `npm run build` — single self-contained `dist/index.html` (opens by double-click).
- `npm test` — headless sim: full matches per map × difficulty (~16 s), win-rate table, route/stuck/crash checks. Notes: `docs/build-notes.md`.

## Testing
- Chrome automation can't open `file://` pages. Use `npm run dev` (background, stop when done) or serve `dist/` with `python3 -m http.server --bind 127.0.0.1`.
- Mouse lock doesn't work under automation. Drive the game from the console (expose a debug handle on `window.__bl` in dev builds).
- The game keeps running between automation steps, so rounds play out while you inspect. Freeze it with `__bl.pause()` (dev build) before screenshots, and resume only for the step you're testing.
- Game logic in `src/logic/` must not import three.js, so the sim can run it in Node.
- The sim's player is pitched at an ordinary human. After any big bot change, ask Alex for a short playtest before calling balance done.

## Public repo and store pages
- This repo is public: notes about accounts, money or submissions go in `private/`, never in `docs/`.
- Before making store pictures or video, reread the site's media rules and look at the rival up close.
