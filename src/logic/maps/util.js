// Helpers for writing maps as a quarter (top-left) that is mirrored left-right and top-bottom: fair by construction.
const SWAP_X = { '<': '>', '>': '<' }, SWAP_Y = { '^': 'v', v: '^' };
const flipRow = (row, swap) => [...row].reverse().map(c => swap[c] || c).join('');
// q: rows y0..yc (yc = centre row), each hw chars (x0..hw-1). mid: one char per row for the centre column. f/fmid: same for floors.
// routeYs: three y cells on the centre column, one per route (north / middle / south).
export function quarterMap({ q, mid, f, fmid, routeYs, lamps = [], theme, ...rest }) {
  const hw = q[0].length, W = hw * 2 + 1, n = q.length, H = n * 2 - 1;
  const top = q.map((r, y) => r + mid[y] + flipRow(r, SWAP_X));
  const ftop = (f || q.map(() => '0'.repeat(hw))).map((r, y) => r + (fmid ? fmid[y] : '0') + flipRow(r, SWAP_X));
  const rows = [...top, ...top.slice(0, -1).reverse()];
  const floors = [...ftop, ...ftop.slice(0, -1).reverse().map(r => [...r].map(c => SWAP_Y[c] || c).join(''))];
  const seen = new Set(), L = [];
  for (const l of lamps) for (const [x, y] of [[l.x, l.y], [W - l.x, l.y], [l.x, H - l.y], [W - l.x, H - l.y]]) { const k = x + ',' + y; if (!seen.has(k)) { seen.add(k); L.push({ ...l, x, y }); } }
  const cy = (n - 1) + 0.5;
  return { ...rest, rows, floors, legend: rest.legend || {}, spawns: [{ x: 1.5, y: cy, yaw: 0 }, { x: W - 1.5, y: cy, yaw: Math.PI }],
    routes: routeYs.map(y => [hw, y]), theme: { ...theme, lamps: L } };
}
