// Rooftops: two floor heights (a raised central deck with ramps), AC units and vents as cover, a city skyline all around.
import { quarterMap } from './util.js';
export const roof = quarterMap({
  id: 'roof', name: 'Rooftops', blurb: 'Dusk over the city. Take the ramps to the raised deck or fight round the AC units on the lower roof.', tag: 'Vertical',
  q: [
    '##########',
    '#....b....',
    '#.AA...b..',
    '#.......b.',
    '#..b..AA..',
    '#.....b...',
    '#...b.....',
    '#......A..',
    '#.........',
    '#..b..A...',
  ],
  mid: '#....b.b..',
  f: [
    '0000000000', '0000000000', '0000000000', '0000000000', '0000000000', '0000000000',
    '0000000222', '0000000222', '00000>>222', '00000>>222',
  ],
  fmid: '0000002222',
  routeYs: [1, 9, 17],
  botAim: 0.88, // open roofs with few hiding spots: the bot hits more here than anywhere else, so it aims a bit worse (keeps win rates in line with the other maps)
  legend: {
    A: { kind: 'ac', look: 'ac', solid: 2.0 },
  },
  lamps: [{ x: 5, y: 4, z: 3.2, color: 0xffb070, intensity: 8, distance: 12 }],
  theme: {
    decor: 'roof', skyGrad: [0x1b2348, 0xe58f60], sky: 0x6a5a78, fog: [0x7a6a86, 16, 80], ambient: [0xc4ccec, 0x5a5458, 0.85], key: { color: 0xffc890, intensity: 2.0, dir: [-0.7, 0.8, 0.4] },
    floor: 0x6c7074, floorAlt: 0x62666a, platform: 0x8c9196, accent: 0xd6a24a, wall: 0x7a7e84, wallTrim: 0x40444a, ac: 0xb4bcc0,
    crate: 0x8c9296, crateBand: 0x4a4e52, coverStyle: 'vent', minimap: { wall: '#6a6e74', cover: '#9aa0a4', platform: '#8c9196' },
  },
});
