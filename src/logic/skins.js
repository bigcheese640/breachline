// Gun skins: earned by round wins per gun, saved in settings. Pure data + rules (no three.js, no DOM).
import { MAIN_GUNS, SIDEARMS } from './weapons.js';
export const SKINS = [['default', 'Default', 0], ['desert', 'Desert camo', 3], ['woodland', 'Woodland camo', 8], ['urban', 'Urban camo', 15], ['tiger', 'Tiger stripe', 25], ['gold', 'Gold', 40], ['glow', 'Glow', 60]].map(([id, name, wins]) => ({ id, name, wins }));
export const GUN_IDS = [...MAIN_GUNS, ...SIDEARMS];
const MAX_WINS = 9999;
export const unlockedSkins = (P, gun) => SKINS.filter(s => (P.wins[gun] || 0) >= s.wins);
// The next skin still locked for this gun, with how many more wins it needs (undefined when all are open).
export function nextLock(P, gun) { const w = P.wins[gun] || 0, s = SKINS.find(k => w < k.wins); return s && { skin: s, more: s.wins - w }; }
// localStorage may hold junk or hand-edited values: keep known guns only, clamp counts, and drop an equipped skin that isn't unlocked.
export function cleanProgress(rawWins, rawSkin) {
  const P = { wins: {}, skin: {} };
  for (const id of GUN_IDS) {
    const n = Math.min(MAX_WINS, Math.max(0, Math.floor(+rawWins?.[id]) || 0)); if (n) P.wins[id] = n;
  }
  for (const id of GUN_IDS) if (unlockedSkins(P, id).some(s => s.id === rawSkin?.[id])) P.skin[id] = rawSkin[id];
  return P;
}
// A round win: credit the main gun, and the sidearm too if it made the kill. Returns the skins this unlocked.
export function recordWin(P, main, kill) {
  const out = [];
  for (const id of new Set([main, kill])) {
    if (!GUN_IDS.includes(id)) continue;
    const before = unlockedSkins(P, id).length; P.wins[id] = Math.min(MAX_WINS, (P.wins[id] || 0) + 1);
    const now = unlockedSkins(P, id); if (now.length > before) out.push({ gun: id, skin: now[now.length - 1] });
  }
  return out;
}
