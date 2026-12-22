// Renders each map and each gun once to an image (data URL) with a throw-away offscreen renderer. No image files anywhere.
import * as THREE from 'three';
import { World } from '../logic/world.js';
import { buildMap, themeScene } from './mapbuild.js';
import { gunModel } from './viewmodel.js';

const tick = () => new Promise(r => setTimeout(r, 0)); // let the menu stay responsive between renders
function makeGl(w, h, alpha, q) { // q = the graphics preset (GFX in renderer.js): Low gets no antialias and no shadows here either
  const gl = new THREE.WebGLRenderer({ antialias: q.aa, alpha, preserveDrawingBuffer: true });
  gl.setPixelRatio(1); gl.setSize(w, h, false); gl.shadowMap.enabled = q.shadow > 0; gl.shadowMap.type = THREE.PCFShadowMap;
  if (alpha) gl.setClearColor(0x000000, 0);
  return gl;
}
// High 3/4 view of the real map scene (walls, cover, theme lights, decor).
export async function renderMapPreviews(maps, onImage, q) {
  const gl = makeGl(640, 400, false, q);
  for (const def of maps) {
    const world = new World(def), scene = new THREE.Scene(), lights = themeScene(scene, world, def.theme, 2.4, q.shadow), built = buildMap(world, def.theme);
    scene.add(built.group); built.rebuildCover?.();
    const cam = new THREE.PerspectiveCamera(36, 640 / 400, 1, 400), cx = world.W / 2, cz = world.H / 2, s = Math.max(world.W, world.H * 1.25);
    cam.position.set(cx, s * 0.98, cz + s * 0.78); cam.lookAt(cx, 0, cz + 0.4);
    gl.render(scene, cam);
    onImage(def.id, gl.domElement.toDataURL('image/jpeg', 0.86));
    scene.remove(...lights); lights.forEach(l => l.dispose?.()); built.dispose(); scene.background?.dispose?.();
    await tick();
  }
  gl.dispose(); gl.forceContextLoss();
}
// Side-on 3/4 view of each gun on a transparent background.
export async function renderGunPreviews(ids, onImage, q, skins = {}) { // skins: equipped skin id per gun
  const gl = makeGl(640, 300, true, q);
  for (const id of ids) {
    const scene = new THREE.Scene(), g = gunModel(id, skins[id]); scene.add(g);
    scene.add(new THREE.HemisphereLight(0xdfeeff, 0x3a3f4a, 1.7));
    const key = new THREE.DirectionalLight(0xffffff, 3); key.position.set(2, 3, 2); scene.add(key);
    const rim = new THREE.DirectionalLight(0x7fd0ff, 2.2); rim.position.set(-3, 1.5, -2); scene.add(rim);
    const box = new THREE.Box3().setFromObject(g), sph = box.getBoundingSphere(new THREE.Sphere()), cam = new THREE.PerspectiveCamera(26, 640 / 300, 0.1, 50);
    const dir = new THREE.Vector3(1.0, 0.42, 0.78).normalize(); cam.position.copy(sph.center).addScaledVector(dir, sph.radius / Math.sin(13 * Math.PI / 180) * 0.78); cam.lookAt(sph.center);
    gl.render(scene, cam);
    onImage(id, gl.domElement.toDataURL('image/png'));
    await tick();
  }
  gl.dispose(); gl.forceContextLoss();
}
