// Y8 build only (`npm run build:y8`): starts their SDK, which every Y8 game must have.
// Other builds (itch, GitHub Pages, CrazyGames, dev) never load it. Ads, sign-in, leaderboards and cloud save are optional there and left out.
export const Y8 = import.meta.env.MODE === 'y8';

// Not a secret: anyone can read it in the finished game page.
const APP_ID = '6b305d994744ccc3d09de800';

export function initY8() {
  if (!Y8) return;
  addEventListener('y8sdk.ready', async () => {
    try { await window.y8.sdk().init({ appId: APP_ID, autoLogin: false }); } catch (e) { console.warn('Y8 SDK did not start', e); } // the game works without it
  }, { once: true });
  const s = document.createElement('script'); s.src = 'https://cdn.y8.com/minimal-sdk/2-0/y8.min.js'; s.async = true; document.head.append(s); // blocked (ad blocker, offline): nothing happens
}
