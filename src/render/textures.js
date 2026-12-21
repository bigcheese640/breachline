import * as THREE from 'three';
// Tiny procedural canvas textures. No image files anywhere.
export function canvasTex(size, draw, repeat) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const hex = n => '#' + n.toString(16).padStart(6, '0');
// Wall panel: lighter body, dark seams, rivets, darker foot band.
export const panelTex = (color, trim) => canvasTex(128, (g, s) => {
  g.fillStyle = hex(color); g.fillRect(0, 0, s, s);
  g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, 0, s, s / 2);
  g.fillStyle = hex(trim); g.globalAlpha = 0.55; g.fillRect(0, s - 18, s, 18); g.fillRect(0, 0, s, 6); g.globalAlpha = 1;
  g.strokeStyle = hex(trim); g.lineWidth = 3; g.strokeRect(1.5, 1.5, s - 3, s - 3);
  g.beginPath(); g.moveTo(s / 2, 6); g.lineTo(s / 2, s - 18); g.stroke();
  g.fillStyle = hex(trim); for (const [x, y] of [[10, 14], [s - 10, 14], [10, s - 28], [s - 10, s - 28], [s / 2 - 8, 14], [s / 2 + 8, 14]]) { g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
});
export const floorTex = (a, b) => canvasTex(128, (g, s) => {
  g.fillStyle = hex(a); g.fillRect(0, 0, s, s);
  g.strokeStyle = hex(b); g.lineWidth = 3; g.strokeRect(1.5, 1.5, s - 3, s - 3);
  g.globalAlpha = 0.25; g.beginPath(); g.moveTo(0, s / 2); g.lineTo(s, s / 2); g.moveTo(s / 2, 0); g.lineTo(s / 2, s); g.stroke();
});
export const stripeTex = (c1, c2) => canvasTex(64, (g, s) => {
  g.fillStyle = hex(c1); g.fillRect(0, 0, s, s); g.fillStyle = hex(c2);
  for (let i = -2; i < 6; i++) { g.beginPath(); g.moveTo(i * 16, s); g.lineTo(i * 16 + 8, s); g.lineTo(i * 16 + 8 + s, 0); g.lineTo(i * 16 + s, 0); g.fill(); }
}, [1, 1]);
export const crateTex = (color, band) => canvasTex(64, (g, s) => {
  g.fillStyle = hex(color); g.fillRect(0, 0, s, s);
  g.strokeStyle = hex(band); g.lineWidth = 6; g.strokeRect(3, 3, s - 6, s - 6);
  g.lineWidth = 4; g.beginPath(); g.moveTo(3, 3); g.lineTo(s - 3, s - 3); g.moveTo(s - 3, 3); g.lineTo(3, s - 3); g.stroke();
});

// Corrugated shipping container side: vertical ribs, top/bottom rails, door seam.
export const containerTex = color => canvasTex(128, (g, s) => {
  g.fillStyle = hex(color); g.fillRect(0, 0, s, s);
  g.fillStyle = 'rgba(0,0,0,.28)'; for (let x = 4; x < s; x += 8) g.fillRect(x, 10, 3, s - 20);
  g.fillStyle = 'rgba(255,255,255,.12)'; for (let x = 7; x < s; x += 8) g.fillRect(x, 10, 1.5, s - 20);
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, s, 9); g.fillRect(0, s - 9, s, 9); g.fillRect(s / 2 - 1.5, 9, 3, s - 18);
  g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(14, 28, 22, 4); g.fillRect(14, 36, 14, 3);
});
// Sandbags: two courses of rounded bags.
export const sandTex = (color, line) => canvasTex(64, (g, s) => {
  g.fillStyle = hex(line); g.fillRect(0, 0, s, s);
  for (let r = 0; r < 4; r++) for (let c = -1; c < 3; c++) {
    const x = c * 24 + (r % 2 ? 12 : 0) + 2, y = r * 16 + 2; g.fillStyle = hex(color); g.beginPath(); g.roundRect(x, y, 22, 13, 5); g.fill();
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 4, y + 2, 12, 2);
  }
});
// Vent / AC unit: horizontal louvres in a frame.
export const ventTex = (color, band) => canvasTex(64, (g, s) => {
  g.fillStyle = hex(color); g.fillRect(0, 0, s, s); g.fillStyle = hex(band);
  for (let y = 10; y < s - 8; y += 6) g.fillRect(8, y, s - 16, 3);
  g.strokeStyle = hex(band); g.lineWidth = 4; g.strokeRect(2, 2, s - 4, s - 4);
});
// Frosted glass: pale tint, soft diagonal sheen, bright frame lines.
export const glassTex = color => canvasTex(64, (g, s) => {
  g.fillStyle = hex(color); g.fillRect(0, 0, s, s);
  g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(8, s - 4); g.lineTo(26, s - 4); g.lineTo(s - 6, 4); g.lineTo(s - 24, 4); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 4; g.strokeRect(2, 2, s - 4, s - 4);
});
// Skyline windows: dark facade with randomly lit windows.
export const windowTex = (base, seed = 1, repeat) => canvasTex(128, (g, s) => {
  let r = seed * 9301 + 49297; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  g.fillStyle = hex(base); g.fillRect(0, 0, s, s);
  for (let y = 4; y < s; y += 10) for (let x = 4; x < s; x += 10) { g.fillStyle = rnd() < 0.35 ? (rnd() < 0.5 ? '#ffd88a' : '#9fd8ff') : 'rgba(0,0,0,.35)'; g.fillRect(x, y, 5, 6); }
}, repeat);
export const gradientTex = (top, bottom) => canvasTex(256, (g, s) => {
  const gr = g.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, hex(top)); gr.addColorStop(0.62, hex(bottom)); gr.addColorStop(1, hex(bottom)); g.fillStyle = gr; g.fillRect(0, 0, s, s);
});
