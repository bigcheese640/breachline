// PeerJS transport + room codes. The free public PeerJS broker only introduces the two browsers; game data then flows peer-to-peer (WebRTC).
// A link is { send(string), close(), onMessage(raw), onClose() }. The game rules live in logic/netsync.js.
import Peer from 'peerjs';
const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', PREFIX = 'breachline-'; // no I/L/O/0/1: easy to read out loud
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => CHARS[b % CHARS.length]).join('');
export const cleanCode = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
const WHY = { 'peer-unavailable': 'Room code not found. Check it with your friend (the host has to still be waiting).', network: 'Can\'t reach the matchmaking service. Check your internet connection.', 'server-error': 'Can\'t reach the matchmaking service. Try again in a minute.', 'socket-error': 'Can\'t reach the matchmaking service. Try again in a minute.', 'socket-closed': 'Lost the matchmaking service. Try again.' };
const why = e => WHY[e?.type] || 'Couldn\'t connect. Some strict networks (school, work, some mobile data) block direct connections.';
function link(peer, conn) {
  const l = { send: s => { try { if (conn.open) conn.send(s); } catch { /* closing */ } }, close: () => { try { conn.close(); peer.destroy(); } catch { /* already closed */ } }, onMessage() {}, onClose() {} };
  conn.on('data', d => l.onMessage(d)); conn.on('close', () => l.onClose()); conn.on('error', () => l.onClose());
  return l;
}
// Host: onCode(code) when the room is open, onJoin(link) when a friend connects. Returns a cancel function.
export function hostRoom({ onCode, onJoin, onError }) {
  let peer, tries = 0, joined = false;
  const open = () => {
    const code = newCode(); peer = new Peer(PREFIX + code);
    peer.on('open', () => onCode(code));
    peer.on('connection', conn => { if (joined) return conn.close(); joined = true; conn.on('open', () => onJoin(link(peer, conn))); });
    peer.on('error', e => { if (joined) return; if (e.type === 'unavailable-id' && ++tries < 5) { peer.destroy(); open(); } else onError(why(e)); });
  };
  open();
  return () => { joined = true; peer.destroy(); };
}
// Guest: onOpen(link) once connected.
export function joinRoom(code, { onOpen, onError }) {
  const peer = new Peer(); let done = false;
  const fail = e => { if (done) return; done = true; clearTimeout(timer); peer.destroy(); onError(typeof e === 'string' ? e : why(e)); };
  const timer = setTimeout(() => fail({}), 15000);
  peer.on('error', fail);
  peer.on('open', () => {
    const conn = peer.connect(PREFIX + code, { reliable: true });
    conn.on('open', () => { if (done) return; done = true; clearTimeout(timer); onOpen(link(peer, conn)); });
    conn.on('error', fail);
  });
  return () => { done = true; clearTimeout(timer); peer.destroy(); };
}
