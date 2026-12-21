// One table for every gun. Player and bot both use it. Tuned with `npm test`.
// Extra bot-only fields: botDelay (x the difficulty's shot delay), botPref (distance the bot likes to fight at).
export const WEAPONS = {
  rifle: { id: 'rifle', role: 'All-rounder. Solid at any range.', name: 'Rifle', main: true, damage: 25, headMult: 2, pellets: 1, fireDelay: 0.13, auto: true, mag: 24, reserve: 96, reload: 1.35, spreadHip: 0.045, spreadAds: 0.013, adsZoom: 1.5, falloffStart: 14, falloffEnd: 32, minDamageMult: 0.7, moveMult: 1, swapTime: 0.45, recoil: 0.7, botDelay: 1, botPref: 5.2 },
  smg: { id: 'smg', role: 'Fast and mobile. Fades past 8 m.', name: 'SMG', main: true, damage: 18, headMult: 1.6, pellets: 1, fireDelay: 0.065, auto: true, mag: 25, reserve: 100, reload: 1.5, spreadHip: 0.06, spreadAds: 0.03, adsZoom: 1.25, falloffStart: 7, falloffEnd: 18, minDamageMult: 0.45, moveMult: 1.1, swapTime: 0.35, recoil: 0.45, botDelay: 0.5, botPref: 4 },
  shotgun: { id: 'shotgun', role: 'Brutal up close. Useless past 10 m.', name: 'Shotgun', main: true, damage: 17, headMult: 1.4, pellets: 8, fireDelay: 0.7, auto: false, mag: 6, reserve: 24, reload: 2.2, spreadHip: 0.075, spreadAds: 0.055, adsZoom: 1.2, falloffStart: 4, falloffEnd: 12, minDamageMult: 0.1, moveMult: 1, swapTime: 0.55, recoil: 1, botDelay: 8, botPref: 2.6 },
  sniper: { id: 'sniper', role: 'Long range. Headshots kill, slow bolt.', name: 'Sniper', main: true, damage: 90, headMult: 2.6, pellets: 1, fireDelay: 1, auto: false, mag: 5, reserve: 20, reload: 2.4, spreadHip: 0.12, spreadAds: 0.002, adsZoom: 3.5, falloffStart: 999, falloffEnd: 1000, minDamageMult: 1, moveMult: 0.9, swapTime: 0.7, recoil: 1, botDelay: 8.7, botPref: 9 },
  pistol: { id: 'pistol', role: 'Sidearm. Quick to draw.', name: 'Pistol', main: false, damage: 22, headMult: 2, pellets: 1, fireDelay: 0.22, auto: false, mag: 12, reserve: 48, reload: 1.1, spreadHip: 0.035, spreadAds: 0.015, adsZoom: 1.25, falloffStart: 10, falloffEnd: 25, minDamageMult: 0.6, moveMult: 1, swapTime: 0.25, recoil: 0.5, botDelay: 1.5, botPref: 5 },
};
export const MAIN_GUNS = Object.values(WEAPONS).filter(w => w.main).map(w => w.id);

// Damage multiplier for a hit at distance d (linear fall-off between falloffStart and falloffEnd).
export function falloff(w, d) {
  if (d <= w.falloffStart) return 1;
  const t = Math.min(1, (d - w.falloffStart) / (w.falloffEnd - w.falloffStart));
  return 1 + (w.minDamageMult - 1) * t;
}
