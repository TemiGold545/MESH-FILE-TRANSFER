'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer, WebSocket } = require('ws');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_ROOM_SIZE = 8;
const MAX_MESSAGE_BYTES = 64 * 1024;
const TURN_TTL_SECONDS = Math.min(Math.max(Number(process.env.TURN_TTL_SECONDS || 3600), 300), 86400);
const TURN_URLS = (process.env.TURN_URLS || '').split(',').map(v => v.trim()).filter(Boolean);
const TURN_SHARED_SECRET = process.env.TURN_SHARED_SECRET || '';
const iceConfigRequests = new Map();
const rooms = new Map();
const mimeTypes = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml', '.webmanifest':'application/manifest+json' };

function send(ws, data) { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data)); }
function makeCode() { return crypto.randomBytes(4).toString('hex').toUpperCase().replace(/[0-9A-F]/g, c => ({'0':'A','1':'B','2':'C','3':'D','4':'E','5':'F','6':'G','7':'H','8':'J','9':'K'}[c] || c)).slice(0,6); }
function publicPeers(room, except) { return [...room.members].filter(([id, peer]) => id !== except && peer.readyState === WebSocket.OPEN).map(([id, peer]) => ({ id, name: peer.deviceName || 'MESH device' })); }
function leave(ws) {
  const code = ws.roomCode, id = ws.peerId;
  if (!code || !id) return;
  const room = rooms.get(code); if (!room) return;
  room.members.delete(id);
  for (const peer of room.members.values()) send(peer, { type:'peer-left', peerId:id });
  if (!room.members.size) rooms.delete(code);
  ws.roomCode = null; ws.peerId = null;
}
const server = http.createServer((req, res) => {
  let pathname;
  try { pathname = new URL(req.url, `http://${req.headers.host || 'localhost'}`).pathname; } catch { res.writeHead(400); return res.end('Bad request'); }
  if (req.method === 'GET' && pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' });
    return res.end(JSON.stringify({ ok:true, service:'project-mesh' }));
  }
  if (req.method === 'GET' && pathname === '/api/ice-config') {
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
    const now = Date.now();
    const windowMs = 10 * 60 * 1000;
    const record = iceConfigRequests.get(ip);
    if (!record || now - record.start > windowMs) iceConfigRequests.set(ip, { start:now, count:1 });
    else if (++record.count > 60) {
      res.writeHead(429, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' });
      return res.end(JSON.stringify({ error:'Too many ICE configuration requests. Try again shortly.' }));
    }
    const iceServers = [
      { urls:'stun:stun.l.google.com:19302' },
      { urls:'stun:stun1.l.google.com:19302' }
    ];
    if (TURN_URLS.length && TURN_SHARED_SECRET) {
      const expires = Math.floor(now / 1000) + TURN_TTL_SECONDS;
      const username = `${expires}:mesh`; // Short-lived TURN REST username
      const credential = crypto.createHmac('sha1', TURN_SHARED_SECRET).update(username).digest('base64');
      iceServers.push({ urls:TURN_URLS, username, credential });
    }
    res.writeHead(200, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff' });
    return res.end(JSON.stringify({ iceServers, turnConfigured:TURN_URLS.length > 0 && Boolean(TURN_SHARED_SECRET) }));
  }
  const requested = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
  const filePath = path.resolve(PUBLIC_DIR, requested);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== path.join(PUBLIC_DIR, 'index.html')) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(filePath, (error, data) => {
    if (error) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type':mimeTypes[path.extname(filePath)] || 'application/octet-stream', 'Cache-Control':path.extname(filePath)==='.html'?'no-cache':'public, max-age=300', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer' });
    res.end(data);
  });
});
const wss = new WebSocketServer({ server, path:'/ws', maxPayload:MAX_MESSAGE_BYTES, perMessageDeflate:false });
wss.on('connection', ws => {
  ws.roomCode = null; ws.peerId = crypto.randomUUID(); ws.deviceName = 'MESH device';
  let lastMessage = 0, messageCount = 0;
  ws.on('message', raw => {
    const now = Date.now();
    if (now - lastMessage > 10000) { lastMessage = now; messageCount = 0; }
    if (++messageCount > 80) { send(ws,{type:'error',message:'Too many requests. Please wait a moment.'}); return; }
    let msg; try { msg = JSON.parse(raw.toString()); } catch { return send(ws,{type:'error',message:'Invalid message format.'}); }
    if (!msg || typeof msg.type !== 'string') return;
    if (msg.type === 'create') {
      if (ws.roomCode) leave(ws);
      let code; do { code = makeCode(); } while (rooms.has(code));
      const room = { members:new Map() }; rooms.set(code,room);
      room.members.set(ws.peerId,ws); ws.roomCode=code;
      return send(ws,{type:'created',code,peerId:ws.peerId,peers:[]});
    }
    if (msg.type === 'join') {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!/^[A-HJ-KM-NP-Z]{6}$/.test(code) || !room || room.members.size >= MAX_ROOM_SIZE || room.members.has(ws.peerId)) return send(ws,{type:'error',message:'That room code is invalid or the room is full.'});
      if (ws.roomCode) leave(ws);
      const peers = publicPeers(room,ws.peerId);
      room.members.set(ws.peerId,ws); ws.roomCode=code;
      send(ws,{type:'joined',code,peerId:ws.peerId,peers});
      for (const peer of room.members.values()) if (peer !== ws) send(peer,{type:'peer-joined',peer:{id:ws.peerId,name:ws.deviceName}});
      return;
    }
    if (msg.type === 'signal') {
      const room = rooms.get(ws.roomCode), target = room?.members.get(String(msg.target || ''));
      if (!room || !target || target === ws || !msg.data || typeof msg.data !== 'object') return;
      return send(target,{type:'signal',from:ws.peerId,data:msg.data});
    }
    if (msg.type === 'rename') {
      ws.deviceName = String(msg.name || 'MESH device').replace(/[<>\u0000-\u001f]/g,'').trim().slice(0,32) || 'MESH device';
      const room=rooms.get(ws.roomCode); if(room) for(const [id,peer] of room.members) if(id!==ws.peerId) send(peer,{type:'peer-renamed',peerId:ws.peerId,name:ws.deviceName});
    }
    if (msg.type === 'leave') leave(ws);
  });
  ws.on('close',()=>leave(ws));
  ws.on('error',()=>leave(ws));
});
server.listen(PORT,'0.0.0.0',()=>{
  console.log(`PROJECT MESH 4.0 preview running on port ${PORT}`);
  console.log(TURN_URLS.length && TURN_SHARED_SECRET ? 'TURN credentials endpoint enabled.' : 'TURN not configured; STUN-only fallback is active.');
});
