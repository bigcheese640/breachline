# Breachline on Roblox: research (22 Dec 2026)

Research only. No code or purchases. "UNVERIFIED" = I couldn't confirm it from a source.

## 1. Market: what's out there

Player counts below were read from Roblox's own public search and games API on **22 Dec 2026** (a snapshot; they move all day, and many games get a Christmas bump).
Source: `apis.roblox.com/search-api/omni-search` and `games.roblox.com/v1/games?universeIds=...` (same data as the game pages).

| Game | Link | Playing now | Total visits | Core loop |
|---|---|---|---|---|
| RIVALS | https://www.roblox.com/games/17625359962 | ~225,000 | ~19.97 B | Quick 1v1 up to 5v5, first to 5 rounds ([lootbar](https://www.lootbar.com/blog/en/best-roblox-shooter-games-2026-rivals-phantom-forces-and-more.html)), pick a weapon each round, ranked + casual |
| One Tap | https://www.roblox.com/games/90568084448279 | ~26,000 | ~772 M | Fast round-based shooter, 8 players max, launched Dec 2025 |
| Hypershot | https://www.roblox.com/games/17516596118 | ~20,800 | ~1.50 B | Arena shooter, 17 players max |
| BloxStrike | https://www.roblox.com/games/114234929420007 | ~18,900 | ~389 M | 5v5 tactical (Counter-Strike style) |
| Sniper Duels | https://www.roblox.com/games/109397169461300 | ~4,100 | ~455 M | 1v1 sniper duels (closest to Breachline's format) |
| Arsenal | https://www.roblox.com/games/286090429 | ~3,900 | ~6.35 B | Old arena FFA, gun-game style |
| Pistol Arena | https://www.roblox.com/games/87018676608089 | ~710 | ~217 M | Pistol-only duels, made Jan 2026 |
| Deadeye | https://www.roblox.com/games/93482986347670 | ~100 | ~35 M | Sniper arena, 8 players, made Jan 2026 |

Monetisation, as far as I could confirm:
- **RIVALS:** skin cases bought with Robux (Festive/Summer case = 249 Robux), in-game "keys" earned by playing and codes, seasonal chests bought with a separate currency, skin tickets as the free route ([Sportskeeda](https://sportskeeda.com/roblox-news/how-get-festive-skin-case-rivals), [bloxodes](https://bloxodes.com/wiki/rivals/loot-boxes), [allthings.how](https://allthings.how/rivals-how-to-get-and-use-skin-tickets-for-free-skins/)). PCGamesN reports FPS skins are where Roblox players spend most ([PCGamesN, Jan 2026](https://www.pcgamesn.com/roblox/highest-revenue-jan-2026); I only saw the headline, not the figures: UNVERIFIED).
- **Everyone else:** UNVERIFIED. I couldn't read their store pages (the passes endpoint needs a login). Check each game's Store tab by hand before relying on it.

What the top ones share:
1. Matches are short (a few minutes), queue time is seconds, and you can always rematch.
2. Guns and skins are the product. Gameplay stays fair; money buys looks.
3. Free progression (keys, tickets, codes) next to paid options.
4. Works on phone and controller, not just keyboard/mouse. Roblox's audience is mostly young and mobile.
5. Ranked/leaderboard to give regulars a reason to stay.
6. Frequent updates and seasonal events (every game above has a Christmas event right now).

Reality check: RIVALS is a giant (20 B visits). Sniper Duels, the closest cousin, has ~4k players. A 1v1 shooter lives or dies on having enough players online to match instantly.

## 2. Monetisation that fits Breachline

**Good fits (in order):**
1. **Gun skins / camos (direct purchase).** Breachline already has camos earned by wins per gun. Keep those as free unlocks and sell extra skins for Robux, shown with the price. A straight "buy this skin" needs no random-item rules at all. Easiest and safest.
2. **Private servers** for friend duels (replaces the room-code idea; Roblox has a built-in paid private server feature). Payout percentage: UNVERIFIED, check the Creator Hub page.
3. **Gamepasses**: only things that don't change fairness: extra loadout slots, a custom killfeed/crosshair, "VIP" name tag, double XP. No pay-to-win damage or ammo.
4. **Battle pass / seasons** (developer product or pass + free track). Good for retention but a lot of content work. Later, not v1.
5. **Crates (random skins).** Works for RIVALS but adds the rules below. Skip at launch.

**Roblox rules that apply:**
- Anything random you pay Robux for, directly or via currency bought with Robux (crates, spins, keys), is a "paid random item". ([Paid random items policy](https://create.roblox.com/docs/production/monetization/paid-random-items))
  - Check `PolicyService:GetPolicyInfoForPlayerAsync()` for each player. If `ArePaidRandomItemsRestricted` is true, they can't use it and you must give them an alternative treatment (the docs list the options).
  - Show the numeric % odds for every outcome before purchase, including when a key or luck boost is bought first; odds must update if a boost is active.
  - Trading paid items is only allowed where `IsPaidItemTradingAllowed` is true.
  - A random pull can't give a skin for a weapon the player doesn't own (zero benefit is not allowed). Same page.
  - Randomness earned with no payment (win a match, get a drop) needs no odds disclosure. Same page.
  - Roblox Studio's own best-practices tool (updated 2026-12-15) says the same, and says to enforce it on the server.
- **Roblox's cut:** you keep 70% of Robux from your own passes/products; Roblox keeps 30% ([monetization docs](https://create.roblox.com/docs/production/monetization), via search summary; read the page to double-check before relying on it).
- **Cash-out (DevEx):** standard rate **$0.0038 per Earned Robux** ($114 per 30,000). Higher **$0.0054** for certain purchases by US players verified 18+. Minimum **30,000 Earned Robux**, age 13+, verified email, tax form on file. ([DevEx page](https://create.roblox.com/docs/production/monetization/developer-exchange))
- Rough maths: 100 Robux a player spends ≈ 70 to you ≈ $0.27 at the standard rate. To reach the 30,000 minimum you need ~43,000 Robux spent by players. Plan on this being slow.

## 3. Tech: what to use

Studio was open (3 instances), so I ran `get_best_practices`. It returned entries for Server Authority, Input Action System, paid random items, Character Controller Library and others (updated 2026-12-15). The "shooter" search returned only the generic list.

- **Server Authority** ([docs](https://create.roblox.com/docs/projects/server-authority)): the server is the single source of truth and clients only send inputs; stops fly/speed hacks. The client predicts so it feels instant. Switching it on (`Workspace.AuthorityMode = Server`) automatically turns on NextGenerationReplication, Input Action System for player scripts, and Deferred signals. This is the right base for a duel game. Open question: how it handles hit detection for guns. I did not find a shooter-specific page, so test with a tiny prototype first.
- **Input Action System** (`InputContext`, `InputAction`, `InputBinding`; [docs](https://create.roblox.com/docs/input/input-action-system)): one set of actions (fire, aim, reload, swap) bound to mouse, touch buttons and gamepad. Needed anyway for Server Authority, and it gives you phone support.
- **Hit checks:** use raycasts from the server ([raycasting docs](https://create.roblox.com/docs/workspace/raycasting)). Shooter on the client sends "I fired" + direction; server traces the ray against the other player's position and applies damage. Lag compensation specifics for Server Authority: UNVERIFIED.
- **Matchmaking:**
  - Friends: Roblox private servers / reserved servers ([TeleportService docs](https://create.roblox.com/docs/projects/teleport)): `ReservedServerId` makes a fresh server, `VipServerId` joins a private one.
  - Random opponent: put players in a **MemoryStore queue** ([docs](https://create.roblox.com/docs/cloud-services/memory-stores/queue)), pair two, then TeleportAsync both to a reserved match server. Simpler v1: no teleport, run several duel arenas inside one server and pair players in the lobby.
- **Saving:** DataStore for owned skins, win counts per gun, settings. Key as `"User_" .. player.UserId` so Roblox's data-deletion tool can work ([best practices note](https://create.roblox.com/docs/cloud-services/data-stores/right-to-be-forgotten)).
- **Character movement:** the best-practices list says to use the Character Controller Library, not tweaking Humanoid speed. Worth reading before building movement.
- **Bots:** server-side Luau script with pathfinding (PathfindingService) or waypoint routes per map.
- Per `_roblox-studio.md`: all numbers in a Config module, UI in Scale, test with fake players that never write to DataStores, never publish or spend Robux myself.

## 4. What carries over vs what is rebuilt

**Rebuilt (Luau, no copy-paste):** all code. three.js rendering, HTML menus/HUD, networking (`src/net.js`), the grid collision/ray code (Roblox has its own physics and raycast), and the bot's movement.

**Reusable as design data (read from `src/logic/`):**
- `weapons.js`: damage, head multiplier, pellets, fire delay, mag, reserve, reload, spread, falloff, move speed, swap time. Copy straight into a Roblox Config table. Re-tune because Roblox studs/character speed differ.
- `skins.js`: the camo list and the "wins per gun" unlock rules.
- `maps/*`: the 9 grids are mirrored, three-route, fair-cover layouts. Use them as blueprints for blockout (per your rule: plain placeholder parts first, screenshot, get your OK, then real build).
- `bot.js`: the logic of the 4 difficulties (reaction delay, aim error, route choice) as a spec. Rewrite, keep the numbers.
- Round/match rules (first to N, weapon pick each round, deployable cover with 3 plates) from `game.js` and `docs/plan-3d.md`.
- `npm test`'s balance sim idea: write a small Luau unit test for weapon TTK (time to kill).

**Must be original on Roblox:** art style and names (your rule: no other game's art or names). Breachline is already original.

## 5. Smallest useful first version and build order

**MVP:** 1v1 on **2 maps**, **4 guns** (rifle, SMG, shotgun, sniper) + pistol, vs **bot only** first, then vs a friend via private server. First to 3. Skins: 3 camos, earned by wins (free). Saves wins. No shop yet.

Build order:
1. Tiny prototype: Server Authority on, one map blockout, move + shoot one gun, hit validation on the server. Playtest with the 2-player test mode. (If this feels bad, stop here: cheap to learn.)
2. Config module with gun stats from `weapons.js`; the other 3 guns.
3. Round/match flow (spawn, score, first to 3, reset).
4. Bot (easy + hard first).
5. Lobby + friend duel via private server; then random queue with MemoryStore.
6. Phone controls (Input Action System touch buttons) and a phone UI check. Do this before launch, not after: many Roblox players are on phones.
7. DataStore save, win-unlocked camos.
8. Analytics, first-10-minutes check (your rule), then monetisation: direct-purchase skins + private server.
9. More maps/guns, ranked, battle pass.

**3 biggest risks:**
1. **Discoverability / empty lobbies.** Even Sniper Duels has only ~4k players against RIVALS' 225k. A 1v1 game with few players means long queues, so people leave. The bot mode is what rescues this (always someone to play). Mitigation: bot first-class, plus friend invites.
2. **Netcode and cheating.** Hit detection and feel under lag is the hardest part and the new Server Authority system is the thing most likely to surprise you. Prototype it first. Exploiters appear in every Roblox shooter.
3. **Competing with RIVALS-level polish and phone play.** Players will compare. Mitigation: do fewer things well (2 maps, tight feel); bot quality gets harder than the web version because Roblox pathfinding isn't your grid; and your web bot was only balanced against a simulated human. Ask for a real playtest.

Also: you're still learning Luau, so a game this size is a long project. Worker help will be needed for most of the code.

## 6. Recommendation

Worth a **small, time-boxed test**, not a full port. Do step 1 (one-map shooting prototype, a few evenings) and see if the feel is good under Server Authority. Money is possible (skins sell well in this genre) but realistic income is low unless the game gets found: DevEx needs 30,000 Earned Robux, about 43,000 Robux spent by players. If the prototype feels good and friends enjoy it, build the MVP; otherwise keep Breachline as the web game.

## 7. Checked later (22 Dec, main session)
- **70% on passes: confirmed** on [Monetize your games](https://create.roblox.com/docs/en-us/monetize-experiences): "you earn 70% of the Robux spent" on your own passes.
- **Creator Rewards (money with no shop):** 5 Robux a day for each "Active Spender" whose first three games that day include yours for 10+ minutes ([Creator Rewards](https://create.roblox.com/docs/creator-rewards.md)). Small, but it pays for playtime alone.
- **Private servers:** you set a monthly Robux price; Roblox Plus subscribers get paid servers free and you still earn up to 100 Robux a month each, based on their time in them ([Private servers](https://create.roblox.com/docs/production/monetization/private-servers)). The % you keep per sale: still not found on the page.
- **How games get found:** the Recommended for You sort ranks mainly on play-through rate (people who see the icon and click it), first-play bounce rate, play days per user and playtime per user ([Discovery FAQ](https://create.roblox.com/docs/discovery-faq)). So the icon/thumbnail and the first 2 minutes matter more than content count. Search ads and Ads Manager exist for paid promotion ([Monetize page](https://create.roblox.com/docs/en-us/monetize-experiences)).
- **Lag and hits:** the Server Authority page's "latency compensation" is prediction + rollback of your own movement ([Server authority](https://create.roblox.com/docs/projects/server-authority)). I found nothing there on rewinding the other player for hit checks, so plan on building fair hit checks yourself. This is the main tech risk.
