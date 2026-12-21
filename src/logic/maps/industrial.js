// Industrial: the legacy 19x19 arena. Left half is written out, the right half is mirrored from it.
const half = [
  '#########', '#........', '#..ss....', '#..s..b..', '#.....d..', '#...d.d..', '#.b.d....', '#...d..b.', '#........',
  '#..ss....', '#..s.....', '#..s..b..', '#..s.....', '#.....d..', '#...d.d..', '#.b......', '#...ss...', '#........', '#########'];
// Floor heights: digit * 0.5 (2 = 1.0). > < ^ v = ramp rising that way (chain of same char = one long ramp).
const halfFloors = [
  '000000000', '022<<0000', '022000000', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000',
  '000000000', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000'];
const SWAP = { '<': '>', '>': '<' };
const mirror = (row, mid) => row + mid + row.split('').reverse().map(c => SWAP[c] || c).join('');
export const industrial = {
  id: 'industrial',
  name: 'Industrial',
  botAim: 0.86, // the extra bot guns made veteran too hard here (balance pass, guns branch): it aims a bit worse
  blurb: 'Mirrored warehouse yard. Three lanes, breakable crates, a raised ledge on each flank.',
  tag: 'Medium arena · 3 routes',
  rows: half.map((r, y) => mirror(r, y === 0 || y === 18 ? '#' : [2, 5, 13, 16].includes(y) ? 'b' : '.')),
  floors: halfFloors.map(r => mirror(r, '0')),
  routes: [[9, 1], [9, 9], [9, 17]],
  legend: {}, // per-map overrides of the default cell types
  spawns: [{ x: 1.5, y: 8.5, yaw: 0 }, { x: 17.5, y: 8.5, yaw: Math.PI }],
  theme: {
    sky: 0x0b1920, fog: [0x1d2b30, 14, 46], ambient: [0xbfd6e0, 0x2a2a28, 0.85], key: { color: 0xfff0d6, intensity: 2.4, dir: [-0.5, 1, 0.35] },
    floor: 0x59605d, floorAlt: 0x4c5350, platform: 0x7a8580, wall: 0x53707a, wallTrim: 0x29383d, sheet: 0x5c7962, drum: 0x70675b, crate: 0xb07d44, crateBand: 0x2a2c2a,
    accent: 0xb79b5c, lamps: [], lampColor: 0xffd9a0, minimap: { wall: '#42565b', cover: '#a87c4b', platform: '#5b6f6a' },
  },
};
