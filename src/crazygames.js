// CrazyGames build only (`npm run build:cg`): loads their SDK so friends can invite/join through the site.
// Other builds (itch, GitHub Pages, dev) never load it: CG is false there and every helper does nothing.
export const CG = import.meta.env.MODE === 'crazygames';
let game = null; // SDK.game once ready on crazygames.com; null everywhere else
const safe = fn => { try { return fn(); } catch { return null; } }; // the SDK throws outside crazygames.com

// Resolves to the SDK's game module, or null (other builds, SDK blocked, or not on crazygames.com).
export async function initCG() {
  if (!CG) return null;
  try {
    await new Promise((ok, fail) => { const s = document.createElement('script'); s.src = 'https://sdk.crazygames.com/crazygames-sdk-v3.js'; s.onload = ok; s.onerror = fail; document.head.append(s); });
    await window.CrazyGames.SDK.init();
    if (window.CrazyGames.SDK.environment === 'disabled') return null;
    return (game = window.CrazyGames.SDK.game);
  } catch { return null; }
}
// Tells CrazyGames which room the player is in; joinable rooms get their Invite button and friend joins.
export const cgRoom = (code, joinable) => safe(() => game?.updateRoom({ roomId: code, isJoinable: joinable, inviteParams: { room: code } }));
export const cgLeft = () => safe(() => game?.leftRoom());
export const cgInviteLink = code => safe(() => game?.inviteLink({ room: code }));
