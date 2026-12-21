// Underground lab: tight corridors, frosted-glass walls (still solid), bright clean light. Close fights.
import { quarterMap } from './util.js';
export const lab = quarterMap({
  id: 'lab', name: 'Underground Lab', blurb: 'Bright corridors and frosted glass. Doors are tight, fights are close.', tag: 'Close range',
  botAim: 0.92, // close fights favour the bot's quick reactions: it aims a bit worse here
  q: [
    '#########',
    '#........',
    '#...b....',
    '#.gggg#g.',
    '#......g.',  // doorway in the west glass: the glass room is playable space (mirrored to all four rooms)
    '#.g.b#.#.',
    '#.#gg.g..',
    '#........',
    '#....b...',
  ],
  mid: '#...g.g..',
  routeYs: [1, 8, 15],
  legend: {
    g: { kind: 'glass', look: 'glass', solid: 3 },
  },
  lamps: [{ x: 4.5, y: 4.5, z: 2.8, color: 0xdff8ff, intensity: 5, distance: 10 }],
  theme: {
    decor: 'lab', sky: 0x10151a, fog: [0xdce8ee, 14, 44], ambient: [0xffffff, 0xcfdde4, 1.35], key: { color: 0xffffff, intensity: 1.0, dir: [-0.2, 1, 0.1] },
    floor: 0xdde4e8, floorAlt: 0xcfd8de, platform: 0x9fb2c0, accent: 0x36c4b8, wall: 0xe6ecef, wallTrim: 0x8a98a2, glass: 0x8fe0ee,
    crate: 0xc4ced4, crateBand: 0x56666f, minimap: { wall: '#9aa8b0', cover: '#5a6a74', platform: '#9fb2c0' },
  },
});
