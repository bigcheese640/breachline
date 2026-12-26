import { DIFF_IDS } from './logic/bot.js';
import { MATCH_LENGTHS } from './logic/game.js';
import { MAIN_GUNS, SIDEARMS } from './logic/weapons.js';
import { MAPS } from './logic/maps/index.js';
import { cleanProgress } from './logic/skins.js';
const KEY = 'breachline3d';
export const GFX_IDS = ['high', 'medium', 'low'];
// Read from localStorage and validate every field; anything odd falls back to a default.
export function loadSettings() {
  let raw = {}; try { raw = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* ignore */ }
  const record = {};
  if (raw.record && typeof raw.record === 'object') for (const d of DIFF_IDS) { const r = raw.record[d]; if (r && typeof r === 'object') record[d] = { w: Math.max(0, Math.floor(+r.w) || 0), l: Math.max(0, Math.floor(+r.l) || 0) }; }
  return {
    sens: Math.min(2.5, Math.max(0.3, +raw.sens || 1)),
    difficulty: DIFF_IDS.includes(raw.difficulty) ? raw.difficulty : 'standard',
    firstTo: MATCH_LENGTHS.includes(raw.firstTo) ? raw.firstTo : 5, // round wins per bot match
    lastGun: MAIN_GUNS.includes(raw.lastGun) ? raw.lastGun : 'rifle',
    lastSide: SIDEARMS.includes(raw.lastSide) ? raw.lastSide : 'pistol',
    lastMap: Object.hasOwn(MAPS, raw.lastMap) ? raw.lastMap : 'industrial',
    // Graphics default: touch devices start on Low; Retina/high-density screens start on Medium (half the pixels to shade), ordinary screens on High.
    gfx: GFX_IDS.includes(raw.gfx) ? raw.gfx : (matchMedia('(pointer: coarse)').matches ? 'low' : devicePixelRatio > 1.5 ? 'medium' : 'high'),
    tips: raw.tips !== false, // on for a first launch (nothing saved yet)
    record,
    ...cleanProgress(raw.wins, raw.skin), // wins: round wins per gun; skin: equipped skin per gun
  };
}
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify({ sens: s.sens, difficulty: s.difficulty, firstTo: s.firstTo, lastGun: s.lastGun, lastSide: s.lastSide, lastMap: s.lastMap, gfx: s.gfx, tips: s.tips, record: s.record, wins: s.wins, skin: s.skin })); } catch { /* ignore */ } }
