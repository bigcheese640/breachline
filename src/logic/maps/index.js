// Add a map: create maps/<id>.js exporting a def (see industrial.js / util.js) and list it here.
import { industrial } from './industrial.js';
import { docks } from './docks.js';
import { snow } from './snow.js';
import { roof } from './roof.js';
import { lab } from './lab.js';
import { desert } from './desert.js';
import { yard } from './yard.js';
import { office } from './office.js';
import { jungle } from './jungle.js';
export const MAP_LIST = [industrial, docks, snow, roof, lab, desert, yard, office, jungle];
export const MAPS = Object.fromEntries(MAP_LIST.map(m => [m.id, m]));
