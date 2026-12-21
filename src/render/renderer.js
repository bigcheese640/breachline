import * as THREE from 'three';
import { buildMap, themeScene } from './mapbuild.js';
import { makeBotModel } from './botmodel.js';
import { makeViewModel } from './viewmodel.js';
import { Fx } from './fx.js';
import { EYE } from '../logic/world.js';

const BASE_FOV = 78;
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.autoClear = false;
    this.gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.05, 220); this.camera.rotation.order = 'YXZ';
    this.fov = BASE_FOV; this.flashT = 0;
    this.fx = new Fx(this.scene);
    this.bot = makeBotModel(); this.bot.group.visible = false; this.scene.add(this.bot.group);
    // View-model lives in its own scene/camera, drawn after clearing depth so it never clips into walls
    this.vmScene = new THREE.Scene(); this.vmCam = new THREE.PerspectiveCamera(58, 1, 0.02, 10);
    this.vm = makeViewModel(); this.vmScene.add(this.vm.root);
    this.vmScene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.6)); const k = new THREE.DirectionalLight(0xffffff, 2.2); k.position.set(-1, 2, 1); this.vmScene.add(k);
    this.lastBot = { x: 0, y: 0 };
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.gl.setSize(w, h, false);
    this.camera.aspect = this.vmCam.aspect = w / h; this.camera.updateProjectionMatrix(); this.vmCam.updateProjectionMatrix();
  }
  setMap(world, theme) {
    if (this.mapGroup) { this.scene.remove(this.mapGroup.group); for (const l of this.lights || []) this.scene.remove(l); this.mapGroup.group.traverse(o => { o.geometry?.dispose(); }); }
    this.world = world; this.theme = theme;
    this.lights = themeScene(this.scene, world, theme);
    this.mapGroup = buildMap(world, theme); this.scene.add(this.mapGroup.group);
    this.lastBot = null; this.bot.group.visible = false;
  }
  newRound() { this.mapGroup.rebuildCover(); this.fx.clear(); this.lastBot = null; }
  // Feed a game event to the visuals.
  onEvent(e, game) {
    const p = game.player;
    if (e.type === 'shot') this.flashT = 0.06;
    else if (e.type === 'impact') {
      const to = new THREE.Vector3(e.x, e.z, e.y), from = new THREE.Vector3(p.x, p.z + EYE - 0.12, p.y);
      const dir = new THREE.Vector3(Math.cos(p.yaw), 0, Math.sin(p.yaw)).multiplyScalar(0.6); from.add(dir);
      this.fx.tracer(from, to, 0xffe7a8, 0.01);
      this.fx.sparks(to, e.kind === 'bot' ? 0xff4a3a : e.kind === 'floor' ? 0xcbbf9d : 0xffd9a0, e.kind === 'bot' ? 7 : 4);
    } else if (e.type === 'coverHit') this.mapGroup.coverChanged(e.i, e.broke);
    else if (e.type === 'deployed') this.mapGroup.rebuildCover();
    else if (e.type === 'sound' && e.kind === 'botShot') {
      const from = this.bot.gunPos().clone(), to = new THREE.Vector3(p.x, p.z + EYE, p.y);
      if (!e.hit) to.add(new THREE.Vector3((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 2));
      this.fx.tracer(from, to, 0xff8a5a, 0.014, 0.09);
    }
  }
  frame(game, dt) {
    const p = game.player, b = game.bot, w = game.weapon;
    this.flashT = Math.max(0, this.flashT - dt);
    // camera
    const targetFov = 2 * Math.atan(Math.tan(BASE_FOV * Math.PI / 360) / (p.ads ? w.adsZoom : 1)) * 180 / Math.PI;
    this.fov += (targetFov - this.fov) * Math.min(1, dt * 14);
    if (Math.abs(this.camera.fov - this.fov) > 0.01) { this.camera.fov = this.fov; this.camera.updateProjectionMatrix(); }
    const bob = p.moving ? Math.sin(p.walk * 0.5 * 2) * 0.025 * (p.sprint ? 1.5 : 1) : 0;
    this.camera.position.set(p.x, p.z + EYE + bob, p.y);
    this.camera.rotation.set(p.pitch + p.recoil * 0.012, -p.yaw - Math.PI / 2, 0);
    // bot
    if (b && game.phase !== 'pick') {
      const m = this.bot, moved = this.lastBot ? Math.hypot(b.x - this.lastBot.x, b.y - this.lastBot.y) : 0; this.lastBot = { x: b.x, y: b.y };
      if (m.fall && b.hp > 0) m.fall = 0;
      m.group.position.set(b.x, b.z, b.y); m.group.rotation.y = -b.yaw; m.update(b, moved, dt);
    } else this.bot.group.visible = false;
    this.mapGroup.updateDebris(dt); this.fx.update(dt);
    this.vm.update(p, w, dt, this.flashT);
    this.gl.clear(); this.gl.render(this.scene, this.camera); this.gl.clearDepth(); this.gl.render(this.vmScene, this.vmCam);
  }
}
