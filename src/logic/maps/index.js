// Add a map: create maps/<id>.js exporting a def (see industrial.js) and list it here.
import { industrial } from './industrial.js';
export const MAP_LIST = [industrial];
export const MAPS = Object.fromEntries(MAP_LIST.map(m => [m.id, m]));
