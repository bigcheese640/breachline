// Online sync test: two Games joined by an in-memory "network" through netsync.js. `npm test` runs it after the sim.
import { Game } from '../src/logic/game.js';
import { MAPS } from '../src/logic/maps/index.js';
import { NetSync, parse, MAX_BYTES } from '../src/logic/netsync.js';

let fails = 0;
const check = (name, cond) => { if (!cond) { fails++; console.log('FAIL:', name); } else console.log('ok:', name); };
const def = MAPS.industrial;
const A = new Game({ mapDef: def, seed: 1 }), B = new Game({ mapDef: def, seed: 2 });
const wire = []; // [{to, raw}] delivered by flush(), like a reliable ordered channel
let sa, sb;
sa = new NetSync(A, true, raw => wire.push([() => sb, raw]), {});
sb = new NetSync(B, false, raw => wire.push([() => sa, raw]), {});
const flush = () => { while (wire.length) { const [to, raw] = wire.shift(); to().receive(raw); } };
const tick = (n = 1, dt = 0.05) => { for (let i = 0; i < n; i++) { for (const [g, s] of [[A, sa], [B, sb]]) { g.update(dt); s.onEvents(g.events); g.events.length = 0; s.update(dt); } flush(); } };

// --- round start: both pick, host says go, scores/round agree, spawns differ
sa.pickLocal('rifle'); flush(); check('host alone does not start the round', A.phase === 'pick');
sb.pickLocal('smg'); flush();
check('both live after both picked', A.phase === 'live' && B.phase === 'live');
check('host at spawn 0, guest at spawn 1', A.player.x === def.spawns[0].x && B.player.x === def.spawns[1].x);
check('opponent avatars at the other spawn with the right gun', A.bot.x === def.spawns[1].x && A.bot.wid === 'smg' && B.bot.wid === 'rifle');

// --- A moves, B sees it (100 ms interpolation delay)
A.player.x += 2; A.player.yaw = 1; tick(10);
check('B sees A move', Math.abs(B.bot.x - A.player.x) < 0.05 && Math.abs(B.bot.yaw - 1) < 0.05);

// --- A fires: B sees the flash event; A claims a hit; B's hp drops
A.player.x = B.player.x - 3; A.player.y = B.player.y; A.player.z = B.player.z; tick(10); // stand 3 m from B and let B's avatar settle
A.player.yaw = 0; A.player.pitch = 0.0; B.player.hp = 100;
A.aimAt = () => { A.player.yaw = Math.atan2(A.bot.y - A.player.y, A.bot.x - A.player.x); A.player.pitch = Math.atan2(A.bot.z + 1.1 - (A.player.z + 1.6), Math.hypot(A.bot.x - A.player.x, A.bot.y - A.player.y)); };
A.aimAt(); const shotsBefore = A.stats.shots; A.input.fire = true; tick(2); A.input.fire = false;
check('A fired', A.stats.shots > shotsBefore);
tick(10);
check('B lost hp from A\'s hit claim', B.player.hp < 100);
check('A did not decide the round alone', A.phase === 'live');

// --- B dies: both finish the round with the same result
B.player.hp = 1; A.aimAt(); A.input.fire = true; tick(40); A.input.fire = false;
check('B is dead and lost round 1', B.player.hp <= 0 && B.phase === 'roundEnd' && !B.roundWon);
check('A won round 1 (told by died)', A.phase === 'roundEnd' && A.roundWon);
check('scores agree', A.wins === 1 && A.losses === 0 && B.wins === 0 && B.losses === 1);

// --- next round: host's round number and score are the truth
tick(60); check('both back in pick, round 2', A.phase === 'pick' && B.phase === 'pick' && A.round === 2 && B.round === 2);
B.wins = 5; sb.pickLocal('sniper'); sa.pickLocal('shotgun'); flush();
check('round 2 started, guest took host score', B.phase === 'live' && B.wins === 0 && B.losses === 1 && B.round === 2);

// --- cover: break on A's side is mirrored; deploy mirrors too
const ci = A.world.hp.findIndex((h, i) => h > 0 && A.world.isCover(i % A.world.W, (i / A.world.W) | 0));
sb.receive(JSON.stringify({ t: 'cover', i: ci, dmg: 1000 })); // clamped to 100
check('cover claim damages (and breaks) cover', !B.world.isCover(ci % B.world.W, (ci / B.world.W) | 0));
const ox = Math.floor(B.player.x) + 4, oy = Math.floor(B.player.y);
let spot = null; for (let y = 0; y < B.world.H && !spot; y++) for (let x = 0; x < B.world.W; x++) if (B.world.isOpen(x, y) && Math.hypot(x - B.player.x, y - B.player.y) > 3) { spot = [x, y]; break; }
sb.receive(JSON.stringify({ t: 'deploy', x: spot[0], y: spot[1] }));
check('deploy applied', B.world.isCover(spot[0], spot[1]));
const evs = B.events.filter(e => e.remote).length; B.events.length = 0;
check('remote events were flagged (never echoed)', evs >= 2 && (() => { const n = wire.length; sb.onEvents([{ type: 'deployed', x: 1, y: 1, remote: true }]); return wire.length === n; })());

// --- double KO: guest flips to a win only if the host also died
A.finishRound(false); B.finishRound(false); flush(); sb.receive(JSON.stringify({ t: 'died' }));
check('double KO: the host\'s loss counts on both sides', A.wins === B.losses && A.losses === B.wins && A.losses === 1 && B.roundWon === true);

// --- garbage is ignored without throwing
const bad = ['', 'x', '{', '[]', 'null', '42', '"s"', '{"t":"nope"}', '{"t":"s"}', '{"t":"s","x":"1","y":1,"yaw":0,"pitch":0,"hp":1,"cur":"main","ads":true,"mv":true,"n":1}',
  JSON.stringify({ t: 's', x: 1e9, y: 1, yaw: 0, pitch: 0, hp: 50, cur: 'main', ads: false, mv: false, n: 1 }), // out of the map
  JSON.stringify({ t: 's', x: 1, y: 1, yaw: 0, pitch: 0, hp: 500, cur: 'main', ads: false, mv: false, n: 1 }),
  JSON.stringify({ t: 's', x: 1, y: 1, yaw: 0, pitch: 0, hp: 50, cur: 'bazooka', ads: false, mv: false, n: 1 }),
  JSON.stringify({ t: 's', x: null, y: 1, yaw: 0, pitch: 0, hp: 50, cur: 'main', ads: false, mv: false, n: 1 }),
  JSON.stringify({ t: 'pick', gun: 'pistol', round: 1 }), JSON.stringify({ t: 'pick', gun: '__proto__', round: 1 }), JSON.stringify({ t: 'hello', v: 1, map: '__proto__' }),
  JSON.stringify({ t: 'hit', dmg: -5, head: true }), JSON.stringify({ t: 'hit', dmg: 5 }), JSON.stringify({ t: 'cover', i: 99999, dmg: 5 }), JSON.stringify({ t: 'deploy', x: -1, y: 0 }),
  JSON.stringify({ t: 'start', round: 1, w: 9, l: 0 }), '{"t":"died","pad":"' + 'x'.repeat(MAX_BYTES) + '"}', { t: 'died' }, null, undefined, 123];
let threw = false; const snap = JSON.stringify([B.player.hp, B.wins, B.losses, B.round, B.phase]);
try { for (const m of bad) { check('parse rejects ' + String(typeof m === 'string' ? m : JSON.stringify(m)).slice(0, 40), parse(m, B) === null); sb.receive(m); } } catch (e) { threw = true; console.log(e); }
check('garbage did not throw or change the game', !threw && JSON.stringify([B.player.hp, B.wins, B.losses, B.round, B.phase]) === snap);
B.phase = 'live'; B.player.hp = 100;
sb.receive(JSON.stringify({ t: 'hit', dmg: 1000, head: true })); // a huge claim is capped to what the friend's gun can do (rifle/shotgun/pistol max)
check('hit claim is clamped to the friend\'s gun (shotgun max 190)', 100 - B.player.hp <= 8 * 17 * 1.4 + 0.01);
// flood: only MAX_PER_S per second get through
B.player.hp = 100; sb.rate = { t: sb.t, n: 0 }; for (let i = 0; i < 1000; i++) sb.receive(JSON.stringify({ t: 'hit', dmg: 1, head: false }));
check('flood is rate limited', 100 - B.player.hp <= 150 + 0.01);

console.log(fails ? `\nNET TEST: ${fails} FAILED` : '\nNET TEST OK');
process.exit(fails ? 1 : 0);
