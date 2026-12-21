// Desert market: mud-brick alleys, stalls with striped awnings, low walls and crates under a bright sun. Medium range.
import { quarterMap } from './util.js';
export const desert = quarterMap({
  id: 'desert', name: 'Desert Market', blurb: 'Noon bazaar. Stalls and low walls break up the lanes, so most fights start at medium range.', tag: 'Medium · Stalls',
  q: [
    '##########',
    '#.........',
    '#..SS...b.',
    '#.........',
    '#.b..ww...',
    '#.....b.S.',
    '#.SS......',
    '#....b....',
    '#..w..S...',
  ],
  mid: '#..b...b.',
  botAim: 0.7, // retuned after the 4 new guns joined the bot pool
  routeYs: [1, 8, 15],
  legend: {
    S: { kind: 'stall', look: 'stall', solid: 2.2 },
    w: { kind: 'lowwall', solid: 1.1 },
    b: { kind: 'cover', solid: 1.3, hp: 65 }, // waist-high crates: you can see and shoot over them
  },
  lamps: [],
  theme: {
    decor: 'desert', skyGrad: [0x3f93dc, 0xf4e6c2], sky: 0xa8cfe8, fog: [0xe9d9b2, 20, 80], ambient: [0xfff4dc, 0xb89868, 1.15], key: { color: 0xfff0c8, intensity: 2.8, dir: [-0.5, 1, 0.4] },
    floor: 0xdcc28c, floorAlt: 0xd0b57e, platform: 0xb99a68, accent: 0xb08850, wall: 0xc89a68, wallTrim: 0x7a5a3a, stall: 0x9a6a3e, awning: [0xc4452f, 0xf0e2c0], lowwall: 0xb99a68,
    crate: 0xa8794a, crateBand: 0x5a3c22, minimap: { wall: '#a07a50', cover: '#8a5a36', platform: '#b99a68' },
  },
});
