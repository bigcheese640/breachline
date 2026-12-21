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
