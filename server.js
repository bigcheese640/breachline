const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const port = Number(process.env.PORT || 8787);
const players = new Map();
const timeout = 15000;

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
  return JSON.parse(data || "{}");
}
const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      fs.createReadStream(path.join(__dirname, "index.html")).pipe(res);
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
    const player = players.get(body.id);
    if (!player) return send(res, 404, { error: "Session expired" });
    if (req.url === "/api/leave") {
      players.delete(body.id);
      return send(res, 200, { ok: true });
    }
    if (req.url !== "/api/update") return send(res, 404, { error: "Not found" });
    player.seen = Date.now();
    if (body.state && typeof body.state === "object") player.state = body.state;
    const opponent = otherPlayer(player);
    if (opponent && Array.isArray(body.events)) {
      for (const event of body.events.slice(0, 64)) {
        if (event && ["shot", "cover", "round"].includes(event.type)) {
          opponent.events.push({ ...event, sender: player.slot });
        }
      }
      opponent.events = opponent.events.slice(-256);
    }
    return send(res, 200, snapshot(player));
  } catch (error) {
    if (!res.headersSent) send(res, 400, { error: error.message });
    else res.end();
  }
});
server.listen(port, "0.0.0.0", () => {
  console.log(`Breachline ready: http://localhost:${port}`);
  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const address of addresses || []) {
      if (address.family === "IPv4" && !address.internal) console.log(`Same-Wi-Fi player: http://${address.address}:${port}`);
    }
  }
});
