// Snow outpost: bunkers, sandbags and two sunken trenches. Long sightlines across open snow, snow fog and falling flakes.
import { quarterMap } from './util.js';
// Floors: n = trench (-1.0). < and v are ramps (a run of two = 0.5 slope per cell) up out of the trench.
export const snow = quarterMap({
  botAim: 0.95, // long open sightlines favour the bot more than the other maps: it aims a bit worse here (keeps standard inside its band)
  id: 'snow', name: 'Snow Outpost', blurb: 'Open snow with bunkers and sandbags. Two sunken trenches flank a long exposed middle.', tag: 'Long sightlines',
  q: [
    '###########',
    '#..........',
    '#..BB....b.',
    '#..........',
    '#...b......',
    '#..........',
    '#.B..B...b.',
    '#.B.....BB.',
    '#..b..b....',
    '#...BB.b...',
  ],
  mid: '#....b.b..',
  f: [
    '00000000000', '00000000000', '00000000000',
    '00<<nnnnnnn', '00<<nnnnnnn',
    '0000000v000', '0000000v000',
    '00000000000', '00000000000', '00000000000',
  ],
  fmid: '000nn00000',
  routeYs: [4, 9, 14],
  legend: {
    B: { kind: 'bunker', solid: 2.6 },
    b: { kind: 'cover', solid: 1.3, hp: 65 }, // waist-high sandbags: you can see and shoot over them (the default 2.0 boxed the map in)
  },
  lamps: [],
  theme: {
    decor: 'snow', sky: 0xd5dde3, fog: [0xe2e8ec, 9, 46], ambient: [0xf0f6ff, 0xaab4bd, 1.05], key: { color: 0xfff4e0, intensity: 2.1, dir: [-0.4, 1, 0.3] },
    floor: 0xf0f4f6, floorAlt: 0xe2e8ec, platform: 0x7a6e61, accent: 0x6c6155, wall: 0x8a7968, wallTrim: 0x4a3e33, bunker: 0x707c86,
    crate: 0xb6a47e, crateBand: 0x7d6c4a, coverStyle: 'sand', minimap: { wall: '#8a7968', cover: '#b6a47e', platform: '#7a6e61' },
  },
});
