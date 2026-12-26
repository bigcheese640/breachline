# Breachline

A small browser FPS made with three.js. You play 1v1 duels against a bot (4 difficulties), or online against a friend using a room code. First to 3, 5 or 10 rounds against the bot, first to 3 online.

- 9 maps: Industrial, Night Docks, Snow Outpost, Rooftops, Underground Lab, Desert Market, Train Yard, Office Tower, Jungle Temple
- 7 main guns, picked each round (Rifle, SMG, Shotgun, Sniper, Burst rifle, Marksman, LMG), plus a Pistol or Revolver sidearm
- Practice mode and first-match tips

## Play

Play in your browser: https://bigcheese640.github.io/breachline/

Or build it yourself:

```
npm install
npm run build
```

Then open `dist/index.html` in your browser. It's one file, so you can also send it to a friend.

Online: one player picks ONLINE → HOST and reads out the 4-letter code, the other picks ONLINE → JOIN and types it. Both players need the same version of the file.

## Develop

- `npm run dev`: dev server
- `npm test`: headless balance sim (every map × difficulty) plus online message tests
