// Train yard: parked carriages are long walls with gaps between them, so the lanes between the rows run a long way. Overcast, gravel, a couple of lamps.
import { quarterMap } from './util.js';
export const yard = quarterMap({
  id: 'yard', name: 'Train Yard', blurb: 'Rows of parked carriages. Long open lanes between them, and gaps to slip through.', tag: 'Long lanes · Tall cover',
  q: [
    '###########',
    '#..........',
    '#.RRRRR.GG.',
    '#..........',
    '#.b....BB..',
    '#..b.......',
    '#.GGGG..b..',
    '#..........',
    '#....b.....',
  ],
  mid: '#...b....',
  gunSpread: 40, // long open lanes: the shotgun is meant to be the weak pick here (sim check allows a wider gap)
  botAim: 0.88, // retuned after the new guns and bot bursts
  routeYs: [1, 8, 15],
  legend: {
    R: { kind: 'carriage', look: 'container', solid: 2.8, colors: [0x8a2f2a] },
    G: { kind: 'carriage', look: 'container', solid: 2.8, colors: [0x3f6a52] },
    B: { kind: 'carriage', look: 'container', solid: 2.8, colors: [0x46607a] },
    b: { kind: 'cover', solid: 1.3, hp: 65 },
  },
  lamps: [{ x: 5, y: 3.5, z: 3.4, color: 0xffc27a, intensity: 9, distance: 12 }, { x: 8, y: 7, z: 3.4, color: 0xffc27a, intensity: 9, distance: 12 }],
  theme: {
    decor: 'yard', sky: 0x9aa6ad, fog: [0xaeb8be, 16, 70], ambient: [0xd8e2ea, 0x585048, 1.0], key: { color: 0xffe2b8, intensity: 1.7, dir: [-0.6, 1, 0.3] },
    floor: 0x77716a, floorAlt: 0x6c665f, platform: 0x7a756c, accent: 0xd6a24a, wall: 0x4a4f55, wallTrim: 0x24282c, carriage: 0x8a2f2a,
    crate: 0x9a7444, crateBand: 0x2a2018, minimap: { wall: '#4a4f55', cover: '#9a7444', platform: '#7a756c' },
  },
});
