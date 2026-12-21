// Jungle temple: mossy ruins, bushes, and a raised central platform reached by stone steps from all four sides. Mixed range.
import { quarterMap } from './util.js';
export const jungle = quarterMap({
  id: 'jungle', name: 'Jungle Temple', blurb: 'Overgrown ruins around a raised stone platform. Dense bushes up close, open clearings further out.', tag: 'Mixed range · Vertical',
  q: [
    '##########',
    '#.........',
    '#..RR..b..',
    '#.........',
    '#.b....rrr',
    '#..b.....r',
    '#.rr.rrR..',
    '#.........',
    '#..b......',
  ],
  mid: '#..b.....',
  f: [
    '0000000000', '0000000000', '0000000000', '0000000000', '0000000000', '0000000000',
    '0000000222', '00000>>222', '00000>>222',
  ],
  fmid: '0000vv222',
  botAim: 0.85, // retuned after the new guns
  routeYs: [1, 8, 15],
  legend: {
    R: { kind: 'ruin', solid: 2.4 },
    r: { kind: 'ruin', solid: 1.1 },
    b: { kind: 'cover', solid: 1.3, hp: 65 }, // bushes
  },
  lamps: [],
  theme: {
    decor: 'jungle', skyGrad: [0x4f9fc8, 0xd2e8c4], sky: 0xa0cfc0, fog: [0x9fc4a0, 12, 54], ambient: [0xdff5d0, 0x2a3a28, 1.0], key: { color: 0xfff0c0, intensity: 2.2, dir: [-0.3, 1, 0.6] },
    floor: 0x628048, floorAlt: 0x58763f, platform: 0x8a8f80, accent: 0x7a9a5a, wall: 0x6f7a68, wallTrim: 0x3c4a38, ruin: 0x8a8f80,
    crate: 0x3f7a3c, crateBand: 0x2a5a2c, coverStyle: 'sand', minimap: { wall: '#5f6a58', cover: '#3f7a3c', platform: '#8a8f80' },
  },
});
