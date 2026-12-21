// Office tower: desks, frosted glass partitions (solid, like the Lab) and a mezzanine deck in the middle, reached by four stairwells. Close range.
import { quarterMap } from './util.js';
export const office = quarterMap({
  id: 'office', name: 'Office Tower', blurb: 'Open-plan floor with glass partitions. Take the stairs up to the mezzanine or fight between the desks.', tag: 'Close range · Vertical',
  q: [
    '#########',
    '#........',
    '#.DD..D..',
    '#........',
    '#.g...rrr',
    '#..D..r..',
    '#.g...r.D',
    '#.D.##r..',
    '#........',
  ],
  mid: '#..bb....',
  f: [
    '000000000', '000000000', '000000000', '000000000',
    '000000222', '000000222', '000000222', '000000222', '0000>>222',
  ],
  fmid: '00vv22222',
  gunSpread: 40, // close-quarters map: the sniper is meant to be the weak pick here (sim check allows a wider gap)
  botAim: 0.87, // retuned after the new guns; lower lets snipers fall too far behind smgs indoors
  routeYs: [1, 8, 15],
  legend: {
    '#': { kind: 'wall', solid: 3.6 },
    D: { kind: 'desk', look: 'desk', solid: 1.1 },
    g: { kind: 'glass', look: 'glass', solid: 3.6 },
    r: { kind: 'glass', look: 'glass', solid: 1.0 }, // mezzanine railing
    b: { kind: 'cover', solid: 1.3, hp: 65 },
  },
  lamps: [],
  theme: {
    decor: 'office', sky: 0x10151a, fog: [0xe8eef2, 16, 50], ambient: [0xffffff, 0xd8dde2, 1.3], key: { color: 0xffffff, intensity: 0.9, dir: [-0.2, 1, 0.1] },
    floor: 0x5f6c7a, floorAlt: 0x566371, platform: 0x8a96a2, accent: 0x7fa6c0, wall: 0xe4e8ec, wallTrim: 0x8a96a0, glass: 0x9fd4ea, desk: 0x8b6a4a,
    crate: 0x9aa4ac, crateBand: 0x4a545c, coverStyle: 'vent', minimap: { wall: '#9aa6b0', cover: '#6a747c', platform: '#8a96a2' },
  },
});
