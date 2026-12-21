import * as THREE from 'three';
import { buildMap, themeScene, disposeTree } from './mapbuild.js';
import { makeBotModel } from './botmodel.js';
import { makeViewModel } from './viewmodel.js';
import { Fx } from './fx.js';
import { EYE } from '../logic/world.js';
import { KICK } from '../logic/game.js';

const BASE_FOV = 78;
// Graphics presets (menu setting). ratio = max pixel ratio, shadow = shadow map size (0 = off), aa = antialias (needs a reload to change).
export const GFX = { high: { ratio: 1.5, shadow: 2048, aa: true }, medium: { ratio: 1.25, shadow: 1024, aa: false }, low: { ratio: 1, shadow: 0, aa: false } };
const _to = new THREE.Vector3(), _from = new THREE.Vector3(), _dir = new THREE.Vector3(), _jit = new THREE.Vector3();
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Renderer {
  constructor(canvas, gfx = 'high') {
    this.canvas = canvas; this.gfx = GFX[gfx] ? gfx : 'high'; this.q = GFX[this.gfx];
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: this.q.aa, powerPreference: 'high-performance' });
    // The shadow map is static (the map only changes when cover breaks): it is redrawn on demand, not every frame. The bot gets a blob shadow instead.
    this.gl.shadowMap.enabled = this.q.shadow > 0; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.shadowMap.autoUpdate = false; this.gl.autoClear = false;
    this.gl.setPixelRatio(Math.min(devicePixelRatio || 1, this.q.ratio));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.05, 220); this.camera.rotation.order = 'YXZ';
    this.fov = BASE_FOV; this.flashT = 0;
    this.fx = new Fx(this.scene);
    this.bot = makeBotModel(); this.bot.group.visible = false; this.scene.add(this.bot.group, this.bot.blob); this.botYaw = 0; this.camZ = 0; this.bob = 0;
    // View-model lives in its own scene/camera, drawn after clearing depth so it never clips into walls
    this.vmScene = new THREE.Scene(); this.vmCam = new THREE.PerspectiveCamera(58, 1, 0.02, 10);
    this.vm = makeViewModel(); this.vmScene.add(this.vm.root);
    this.vmScene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.6)); const k = new THREE.DirectionalLight(0xffffff, 2.2); k.position.set(-1, 2, 1); this.vmScene.add(k);
    this.lastBot = null; this._lb = { x: 0, y: 0 };
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.gl.setSize(w, h, false);
    this.camera.aspect = this.vmCam.aspect = w / h; this.camera.updateProjectionMatrix(); this.vmCam.updateProjectionMatrix();
  }
  setMap(world, theme) {
    let old = null;
    if (this.mapGroup) { // free everything the old map owns on the GPU (meshes, textures, instance buffers, shadow map, sky)
      this.scene.remove(this.mapGroup.group); old = this.mapGroup; for (const l of this.lights || []) { this.scene.remove(l); l.dispose?.(); }
    }
    this.world = world; this.theme = theme;
    this.lights = themeScene(this.scene, world, theme, 1, this.q.shadow);
    this.mapGroup = buildMap(world, theme); this.scene.add(this.mapGroup.group);
    this.lastBot = null; this.bot.group.visible = false; this.bot.blob.visible = false; this.camZ = world.floorAt(world.def.spawns[0].x, world.def.spawns[0].y);
    this.prewarm();
    old?.dispose(); // after the prewarm render: the shadow pass still touches the old cover textures once (disposing earlier left one texture behind per switch)
  }
  // Compile every shader and upload every buffer/texture NOW (while a menu is up), so nothing hitches on the first shot, the first break or the bot's first appearance.
  // Everything that is normally hidden until used (bot, tracers, debris, every gun, muzzle flash) is shown for one throw-away render.
  prewarm() {
    const g = this.mapGroup, bot = this.bot, vms = this.vmScene.visible; let hid = [];
    this.bot.group.visible = true; this.bot.blob.visible = true; this.bot.flash.visible = true; this.bot.showAllGuns(true); this.fx.setAllVisible(true); for (const d of g.freeDebris) d.m.visible = true;
    this.vmScene.visible = true; this.vm.root.visible = true; this.vm.flash.visible = true; for (const o of Object.values(this.vm.guns)) { hid.push(o.visible); o.visible = true; }
    this.shadowDirty = true; this.camera.position.set(this.world.W / 2, 1.6, this.world.H / 2);
    this.gl.shadowMap.needsUpdate = true; this.gl.clear(); this.gl.render(this.scene, this.camera); this.gl.clearDepth(); this.gl.render(this.vmScene, this.vmCam);
    this.bot.group.visible = false; this.bot.blob.visible = false; this.bot.flash.visible = false; this.bot.showAllGuns(false); this.fx.setAllVisible(false); for (const d of g.freeDebris) d.m.visible = false;
    this.vmScene.visible = vms; this.vm.flash.visible = false; Object.values(this.vm.guns).forEach((o, i) => { o.visible = hid[i]; });
    this.gl.shadowMap.needsUpdate = true; this.shadowDirty = false;
  }
  newRound() { this.mapGroup.rebuildCover(); this.fx.clear(); this.lastBot = null; this.shadowDirty = true; }
  // Feed a game event to the visuals.
  onEvent(e, game) {
    const p = game.player;
    if (e.type === 'shot') this.flashT = 0.06;
    else if (e.type === 'impact') {
      _to.set(e.x, e.z, e.y); _from.set(p.x, p.z + EYE - 0.12, p.y); _dir.set(Math.cos(p.yaw) * 0.6, 0, Math.sin(p.yaw) * 0.6); _from.add(_dir);
      this.fx.tracer(_from, _to, 0xffe7a8, 0.01);
      this.fx.sparks(_to, e.kind === 'bot' ? 0xff4a3a : e.kind === 'floor' ? 0xcbbf9d : 0xffd9a0, e.kind === 'bot' ? 7 : 4);
    } else if (e.type === 'coverHit') { this.mapGroup.coverChanged(e.i, e.broke); if (e.broke) this.shadowDirty = true; }
    else if (e.type === 'deployed') { this.mapGroup.setCover(e.y * this.world.W + e.x); this.shadowDirty = true; }
    else if (e.type === 'sound' && e.kind === 'botShot') {
      _from.copy(this.bot.gunPos()); _to.set(p.x, p.z + EYE, p.y);
      if (!e.hit) { _jit.set((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 2); _to.add(_jit); }
      this.fx.tracer(_from, _to, 0xff8a5a, 0.014, 0.09);
    }
  }
  frame(game, dt) {
    const p = game.player, b = game.bot, w = game.weapon;
    this.flashT = Math.max(0, this.flashT - dt);
    // camera
    const targetFov = 2 * Math.atan(Math.tan(BASE_FOV * Math.PI / 360) / (p.ads ? w.adsZoom : 1)) * 180 / Math.PI;
    this.fov += (targetFov - this.fov) * Math.min(1, dt * 14);
    if (Math.abs(this.camera.fov - this.fov) > 0.01) { this.camera.fov = this.fov; this.camera.updateProjectionMatrix(); }
    // camera: bob eases in/out, and the eye height follows the floor smoothly (a ramp edge or a drop must not make the picture jump)
    this.bob += ((p.moving ? (p.sprint ? 1.5 : 1) : 0) - this.bob) * Math.min(1, dt * 10);
    const bob = Math.sin(p.walk) * 0.025 * this.bob, dz = p.z - this.camZ;
    this.camZ = Math.abs(dz) > 1.2 ? p.z : this.camZ + dz * Math.min(1, dt * 22);
    this.camera.position.set(p.x, this.camZ + EYE + bob, p.y);
    this.camera.rotation.set(p.pitch + p.recoil * KICK, -p.yaw - Math.PI / 2, 0);
    // bot (its facing is eased: the AI changes heading in jumps between waypoints, strafing and aiming)
    if (b && game.phase !== 'pick') {
      const m = this.bot, lb = this._lb, fresh = !this.lastBot, moved = fresh ? 0 : Math.hypot(b.x - lb.x, b.y - lb.y); lb.x = b.x; lb.y = b.y; this.lastBot = lb;
      if (m.fall && b.hp > 0) m.fall = 0;
      const want = -b.yaw; this.botYaw = fresh ? want : this.botYaw + wrapA(want - this.botYaw) * Math.min(1, dt * 14);
      m.group.position.set(b.x, b.z, b.y); m.group.rotation.y = this.botYaw; m.update(b, moved, dt, game.world.march(b.x, b.y, b.z + 1.18, Math.cos(this.botYaw), -Math.sin(this.botYaw), 0, 1.2).t);
      m.blob.visible = b.hp > 0; m.blob.position.set(b.x, b.z + 0.03, b.y);
    } else { this.bot.group.visible = false; this.bot.blob.visible = false; }
    this.mapGroup.updateDebris(dt); this.fx.update(dt);
    this.vm.update(p, w, dt, this.flashT);
    if (this.shadowDirty) { this.gl.shadowMap.needsUpdate = true; this.shadowDirty = false; } // static shadows: only redrawn after cover broke / a new round
    this.gl.clear(); this.gl.render(this.scene, this.camera); this.gl.clearDepth(); this.gl.render(this.vmScene, this.vmCam);
  }
}
