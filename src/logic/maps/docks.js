// Night docks: shipping containers (stacked = tall walls), cranes as dressing, dark with floodlights and coloured lamps.
import { quarterMap } from './util.js';
export const docks = quarterMap({
  id: 'docks', name: 'Night Docks', blurb: 'Container yard under floodlights. Stacked boxes make tall walls, lanes run along both quays.', tag: 'Medium · Tall cover',
  botAim: 1.22, // tall walls and long lanes give you more free shots than other maps: the bot aims a bit better here (keeps win rates in line)
  q: [
    '##########',
    '#.........',
    '#..CC...b.',
    '#.........',
    '#.TT.UUb..',
    '#.TT......',
    '#....b.C..',
    '#......C..',
    '#...UU....',
  ],
  mid: '#.....b..',
  routeYs: [1, 8, 15],
  legend: {
    C: { kind: 'container', look: 'container', solid: 2.6, colors: [0xa3392f] },
    U: { kind: 'container', look: 'container', solid: 2.6, colors: [0x2f5f8f] },
    T: { kind: 'container', look: 'container', solid: 5.2, colors: [0x4c6b4e, 0xc2922e] },
  },
  lamps: [{ x: 5, y: 3.5, z: 3.4, color: 0xffa24a, intensity: 14, distance: 13 }, { x: 8, y: 7, z: 3.4, color: 0x5ad2ff, intensity: 11, distance: 12 }],
  theme: {
    decor: 'docks', sky: 0x04070f, fog: [0x0a1220, 7, 36], ambient: [0x6c88c0, 0x1a1c24, 0.75], key: { color: 0x9ab4e8, intensity: 1.2, dir: [-0.4, 1, 0.5] },
    floor: 0x454b52, floorAlt: 0x3d4349, platform: 0x555a60, wall: 0x2f3a46, wallTrim: 0x151b24, container: 0xa3392f, crate: 0x9a7444, crateBand: 0x2a2018,
    accent: 0xd9a441, lampColor: 0xffc27a, minimap: { wall: '#34424f', cover: '#a07a46', platform: '#555a60' },
  },
});
