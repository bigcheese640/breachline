// Old two-player LAN server for legacy/retro.html (the 3D game has no multiplayer yet).
//   node legacy/server.cjs            -> http://127.0.0.1:8787 (this computer only)
//   LAN=1 node legacy/server.cjs      -> also listens on your Wi-Fi (anyone on it can join!)  PORT=1234 changes the port.
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const port = Number(process.env.PORT || 8787), lan = process.env.LAN === "1";
const players = new Map();
const timeout = 15000;
// Only these fields are accepted from a client, each clamped to a sane range (retro.html sends exactly these).
const STATE = { x: [0, 128], y: [0, 128], a: [-1e4, 1e4], hp: [0, 200], round: [0, 99] }, STATE_BOOL = ["ready", "alive"];
const EVENTS = { // type -> allowed numeric fields (shot: where/which way/how hard, cover: cell + hp, round: who won which round)
  shot: { x: [0, 128], y: [0, 128], a: [-1e4, 1e4], damage: [0, 200] },
  cover: { x: [0, 128], y: [0, 128], hp: [0, 1000] },
  round: { winner: [0, 1], round: [0, 99] },
};
const num = (v, [lo, hi]) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null);
function cleanState(s) {
  if (!s || typeof s !== "object" || Array.isArray(s)) return null;
  const out = {};
  for (const [k, r] of Object.entries(STATE)) { const v = num(s[k], r); if (v !== null) out[k] = v; }
  for (const k of STATE_BOOL) if (typeof s[k] === "boolean") out[k] = s[k];
  return out;
}
function cleanEvent(e) {
  const spec = e && typeof e === "object" && typeof e.type === "string" && Object.hasOwn(EVENTS, e.type) ? EVENTS[e.type] : null;
  if (!spec) return null;
  const out = { type: e.type };
  for (const [k, r] of Object.entries(spec)) { const v = num(e[k], r); if (v === null) return null; out[k] = v; } // an event missing a field is dropped
  return out;
}
// Per-IP rate limit: at most 60 requests per second (the client polls ~10-20/s).
const hits = new Map();
function limited(ip) {
  const now = Date.now(), h = hits.get(ip);
  if (!h || now - h.t >= 1000) { hits.set(ip, { t: now, n: 1 }); return false; }
  return ++h.n > 60;
}
setInterval(() => { const now = Date.now(); for (const [ip, h] of hits) if (now - h.t >= 1000) hits.delete(ip); }, 10000).unref();

function prune() {
  const now = Date.now();
  for (const [id, player] of players) {
    if (now - player.seen > timeout) players.delete(id);
  }
}
function otherPlayer(player) {
  return [...players.values()].find(other => other !== player);
}
function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}
function snapshot(player) {
  const opponent = otherPlayer(player);
  return { slot: player.slot, opponent: opponent?.state ?? null, events: player.events.splice(0) };
}
async function readJson(req) {
  let data = "";
  for await (const chunk of req) {
    data += chunk;
    if (data.length > 65536) throw new Error("Request too large");
  }
  const body = JSON.parse(data || "{}");
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Bad request");
  return body;
}
const server = http.createServer(async (req, res) => {
  try {
    if (limited(req.socket.remoteAddress)) return send(res, 429, { error: "Too many requests" });
    if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
      const file = path.join(__dirname, "retro.html");
      fs.readFile(file, (err, html) => {
        if (err) return send(res, 404, { error: "retro.html not found" });
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        res.end(html);
      });
      return;
    }
    if (req.method !== "POST") return send(res, 404, { error: "Not found" });
    const body = await readJson(req);
    prune();
    if (req.url === "/api/join") {
      if (players.size >= 2) return send(res, 409, { error: "Match is full" });
      const slot = [...players.values()].some(player => player.slot === 0) ? 1 : 0;
      const id = randomUUID();
      const player = { slot, seen: Date.now(), state: null, events: [] };
      players.set(id, player);
      return send(res, 200, { id, room: "local", ...snapshot(player) });
    }
    const player = typeof body.id === "string" ? players.get(body.id) : null;
    if (!player) return send(res, 404, { error: "Session expired" });
    if (req.url === "/api/leave") {
      players.delete(body.id);
      return send(res, 200, { ok: true });
    }
    if (req.url !== "/api/update") return send(res, 404, { error: "Not found" });
    player.seen = Date.now();
    const state = cleanState(body.state);
    if (state) player.state = state;
    const opponent = otherPlayer(player);
    if (opponent && Array.isArray(body.events)) {
      for (const raw of body.events.slice(0, 64)) {
        const event = cleanEvent(raw);
        if (event) opponent.events.push({ ...event, sender: player.slot });
      }
      opponent.events = opponent.events.slice(-256);
    }
    return send(res, 200, snapshot(player));
  } catch (error) {
    if (!res.headersSent) send(res, 400, { error: error.message });
    else res.end();
  }
});
server.listen(port, lan ? "0.0.0.0" : "127.0.0.1", () => {
  console.log(`Breachline retro server: http://127.0.0.1:${port}${lan ? "" : "  (this computer only; start with LAN=1 to share on your Wi-Fi)"}`);
  if (lan) for (const addresses of Object.values(os.networkInterfaces())) {
    for (const address of addresses || []) {
      if (address.family === "IPv4" && !address.internal) console.log(`Same-Wi-Fi player: http://${address.address}:${port}`);
    }
  }
});
