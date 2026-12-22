// Touch aim help (vs the bot only, never online). Pure maths: no DOM, no three.js, and the sim never calls it.
// All the tuning numbers live here.
export const AIM = {
  cone: 0.14,     // rad (~8°): help only applies when the crosshair is this close to the bot's body
  minLook: 0.55,  // look-speed multiplier right on the bot (1 at the cone edge): light friction
  pullRate: 2.2,  // per second: share of the remaining angle error closed while firing (at the cone centre; fades to 0 at the edge)
};
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// p = player {x,y,z,yaw,pitch}, b = bot {x,y,z}. Returns the aim error to the bot's body (rad) or Infinity if there's nothing to help with.
export function aimError(p, b) {
  const dyaw = wrap(Math.atan2(b.y - p.y, b.x - p.x) - p.yaw), dpitch = Math.atan2(b.z + 1.1 - (p.z + 1.6), Math.hypot(b.x - p.x, b.y - p.y)) - p.pitch;
  return { dyaw, dpitch, err: Math.hypot(dyaw, dpitch) };
}
// Look-speed multiplier for a given error.
export const lookScale = err => err >= AIM.cone ? 1 : AIM.minLook + (1 - AIM.minLook) * (err / AIM.cone);
// Small yaw/pitch nudge toward the body for this frame while firing.
export function pullStep(e, dt) {
  if (e.err >= AIM.cone) return { yaw: 0, pitch: 0 };
  const k = Math.min(1, AIM.pullRate * dt * (1 - e.err / AIM.cone));
  return { yaw: e.dyaw * k, pitch: e.dpitch * k };
}
