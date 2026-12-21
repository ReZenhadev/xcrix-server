'use strict';
require('dotenv').config();
const express = require('express');
const http = require('http');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const app = express();
app.use(express.json({ limit: '64kb' }));
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
const PORT = Number(process.env.PORT || 3000);
const sessions = new Map();
const oauth = new Map();
const rooms = new Map();
const clients = new Map();
const BUILD = 'xcrix-mp-1';

const configured = () => ['DISCORD_CLIENT_ID','DISCORD_CLIENT_SECRET','DISCORD_REDIRECT_URI','DISCORD_BOT_TOKEN','DISCORD_GUILD_ID'].every(k => !!process.env[k]);
const jsonError = (res, status, error) => res.status(status).json({ ok: false, error });
const id = (n = 18) => crypto.randomBytes(n).toString('hex');
const cleanName = value => String(value || '').trim().slice(0, 32);
const profileOf = user => ({
  id: String(user.id),
  name: cleanName(user.global_name || user.username) || 'Jogador',
  avatar_url: user.avatar
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`
    : `https://cdn.discordapp.com/embed/avatars/0.png`
});
function bearer(req) {
  const m = /^Bearer\s+(.+)$/i.exec(req.get('authorization') || '');
  return m ? sessions.get(m[1]) : null;
}
function send(ws, type, data = {}) {
  if (ws.readyState === 1) ws.send(JSON.stringify({ type, ...data }));
}
function roomView(room) {
  return { code: room.code, status: room.status, players: [...room.players.values()].map(p => ({ id: p.id, name: p.name, ready: p.ready })) };
}
function broadcast(room, type, data = {}) {
  for (const p of room.players.values()) send(p.ws, type, data);
}
function removeFromRoom(ws) {
  const state = clients.get(ws);
  if (!state || !state.room) return;
  const room = rooms.get(state.room);
  if (room) {
    room.players.delete(state.user.id);
    if (room.players.size === 0) rooms.delete(room.code);
    else {
      if (room.status === 'running') room.status = 'waiting';
      broadcast(room, 'room_update', { room: roomView(room), event: 'player_left' });
    }
  }
  state.room = null;
}
function joinRoom(ws, code) {
  const state = clients.get(ws);
  const room = rooms.get(String(code || '').toUpperCase());
  if (!state) return send(ws, 'error', { code: 'AUTH_REQUIRED' });
  if (!room) return send(ws, 'error', { code: 'ROOM_NOT_FOUND' });
  if (room.status !== 'waiting') return send(ws, 'error', { code: 'ROOM_NOT_JOINABLE' });
  if (room.players.size >= 2 && !room.players.has(state.user.id)) return send(ws, 'error', { code: 'ROOM_FULL' });
  removeFromRoom(ws);
  room.players.set(state.user.id, { id: state.user.id, name: state.user.name, ready: false, ws });
  state.room = room.code;
  broadcast(room, 'room_update', { room: roomView(room), event: 'player_joined' });
}
function createRoom(ws) {
  const state = clients.get(ws);
  if (!state) return send(ws, 'error', { code: 'AUTH_REQUIRED' });
  removeFromRoom(ws);
  let code;
  do { code = crypto.randomBytes(3).toString('hex').toUpperCase(); } while (rooms.has(code));
  const room = { code, status: 'waiting', createdAt: Date.now(), seed: crypto.randomBytes(4).readUInt32BE(0), players: new Map() };
  rooms.set(code, room);
  room.players.set(state.user.id, { id: state.user.id, name: state.user.name, ready: false, ws });
  state.room = code;
  send(ws, 'room_created', { room: roomView(room), invite_code: code });
}
function onGameMessage(ws, msg) {
  const state = clients.get(ws);
  if (!state) return;
  if (msg.type === 'create_room') return createRoom(ws);
  if (msg.type === 'join_room') return joinRoom(ws, msg.code);
  if (msg.type === 'leave_room') { removeFromRoom(ws); return send(ws, 'left_room'); }
  const room = state.room && rooms.get(state.room);
  if (!room) return send(ws, 'error', { code: 'NOT_IN_ROOM' });
  if (msg.type === 'ready') {
    const player = room.players.get(state.user.id);
    if (player) player.ready = msg.ready !== false;
    broadcast(room, 'room_update', { room: roomView(room) });
    if (room.players.size === 2 && [...room.players.values()].every(p => p.ready)) {
      room.status = 'countdown';
      room.startedAt = Date.now() + 3000;
      broadcast(room, 'match_countdown', { starts_at: room.startedAt, seed: room.seed });
      setTimeout(() => {
        if (rooms.get(room.code) !== room || room.status !== 'countdown') return;
        room.status = 'running';
        room.startedAt = Date.now();
        broadcast(room, 'match_start', { started_at: room.startedAt, seed: room.seed });
      }, 3000).unref();
    }
    return;
  }
  if (msg.type === 'input' && room.status === 'running') {
    if (typeof msg.seq !== 'number' || !Number.isFinite(msg.seq)) return;
    const payload = { player_id: state.user.id, seq: Math.floor(msg.seq), input: msg.input, client_time: Number(msg.client_time) || 0 };
    for (const p of room.players.values()) if (p.id !== state.user.id) send(p.ws, 'opponent_input', payload);
    return;
  }
  if (msg.type === 'finish' && room.status === 'running') {
    room.status = 'finished';
    broadcast(room, 'match_result', { winner_id: state.user.id, reason: 'finish', duration_ms: Date.now() - room.startedAt });
    return;
  }
  if (msg.type === 'ping') return send(ws, 'pong', { client_time: msg.client_time || 0, server_time: Date.now() });
  send(ws, 'error', { code: 'UNKNOWN_MESSAGE' });
}

app.get('/', (_req, res) => res.json({ service: 'xcrix-server', status: 'online', build: BUILD }));
app.get('/health', (_req, res) => res.json({ ok: true, discordConfigured: configured(), arena: 'xcrix-multiplayer-v1', gameApi: 'xcrix-v1', build: BUILD }));
app.get('/arena/version', (_req, res) => res.json({ ok: true, build: 200014, version: '8.0.0', minimumBuild: 200014, xcrix_protocol: 1 }));

// Xcrix-owned Discord OAuth contract. This is for an Xcrix client, not the
// original APK's hard-coded Velox OAuth validator.
app.post('/xcrix/v1/auth/begin', (req, res) => {
  if (!configured()) return jsonError(res, 503, 'DISCORD_NOT_CONFIGURED');
  const state = id(24);
  oauth.set(state, { createdAt: Date.now(), status: 'pending' });
  const url = new URL('https://discord.com/oauth2/authorize');
  url.search = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    response_type: 'code',
    redirect_uri: process.env.DISCORD_REDIRECT_URI,
    scope: 'identify'
  }).toString();
  url.searchParams.set('state', state);
  res.json({ ok: true, authorization_url: url.toString(), state, expires_in: 600 });
});
app.get('/auth/callback', async (req, res) => {
  const state = String(req.query.state || '');
  const item = oauth.get(state);
  if (!item || Date.now() - item.createdAt > 600000) return res.status(400).send('Pedido expirado. Volte ao Xcrix e tente novamente.');
  if (req.query.error || !req.query.code) { item.status = 'denied'; return res.status(400).send('Autorização não concluída.'); }
  try {
    const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: process.env.DISCORD_CLIENT_ID, client_secret: process.env.DISCORD_CLIENT_SECRET, grant_type: 'authorization_code', code: String(req.query.code), redirect_uri: process.env.DISCORD_REDIRECT_URI })
    });
    if (!tokenRes.ok) throw new Error('Discord token exchange failed');
    const token = await tokenRes.json();
    const meRes = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: `Bearer ${token.access_token}` } });
    if (!meRes.ok) throw new Error('Discord identity lookup failed');
    const user = await meRes.json();
    const memberRes = await fetch(`https://discord.com/api/guilds/${encodeURIComponent(process.env.DISCORD_GUILD_ID)}/members/${encodeURIComponent(user.id)}`, { headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` } });
    if (memberRes.status === 404) { item.status = 'join_required'; return res.status(403).send('Entre no servidor oficial do Xcrix no Discord e depois tente novamente.'); }
    if (!memberRes.ok) throw new Error('Guild membership check failed');
    const session = id(32);
    const profile = profileOf(user);
    sessions.set(session, { id: profile.id, name: profile.name, avatar_url: profile.avatar_url, createdAt: Date.now() });
    item.status = 'ok'; item.session = session; item.profile = profile;
    res.send('Discord conectado ao Xcrix. Pode voltar ao aplicativo.');
  } catch (err) {
    console.error('OAuth callback:', err.message);
    item.status = 'error';
    res.status(500).send('Não foi possível validar o Discord. Tente novamente.');
  }
});
app.post('/xcrix/v1/auth/poll', (req, res) => {
  const state = String(req.body?.state || '');
  const item = oauth.get(state);
  if (!item || Date.now() - item.createdAt > 600000) return jsonError(res, 410, 'AUTH_EXPIRED');
  if (item.status === 'ok') {
    oauth.delete(state);
    return res.json({ status: 'ok', profile: item.profile, session: item.session });
  }
  return res.json({ status: item.status, ...(item.status === 'join_required' ? { message: 'JOIN_DISCORD' } : {}) });
});
app.get('/xcrix/v1/me', (req, res) => {
  const session = bearer(req);
  if (!session) return jsonError(res, 401, 'INVALID_SESSION');
  res.json({ ok: true, profile: { id: session.id, name: session.name, avatar_url: session.avatar_url } });
});
app.post('/xcrix/v1/rooms', (req, res) => {
  const session = bearer(req);
  if (!session) return jsonError(res, 401, 'INVALID_SESSION');
  let code;
  do { code = crypto.randomBytes(3).toString('hex').toUpperCase(); } while (rooms.has(code));
  rooms.set(code, { code, status: 'waiting', createdAt: Date.now(), seed: crypto.randomBytes(4).readUInt32BE(0), players: new Map() });
  res.status(201).json({ ok: true, code, capacity: 2 });
});
app.get('/xcrix/v1/rooms/:code', (req, res) => {
  const room = rooms.get(String(req.params.code).toUpperCase());
  if (!room) return jsonError(res, 404, 'ROOM_NOT_FOUND');
  res.json({ ok: true, room: roomView(room) });
});

// Keep the discovered legacy route explicit: this backend is an Xcrix protocol,
// not a claim of wire compatibility with the unmodified Velox APK.
app.use('/api/v3', (req, res) => jsonError(res, 501, 'LEGACY_GAME_API_NOT_IMPLEMENTED'));

server.on('upgrade', (req, socket, head) => {
  if (req.url !== '/xcrix/v1/ws') { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
});
wss.on('connection', ws => {
  let authenticated = false;
  send(ws, 'auth_required', { service: 'xcrix-server', protocol: 1 });
  const timer = setTimeout(() => { if (!authenticated) ws.close(4001, 'Authentication timeout'); }, 10000);
  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { ws.close(4002, 'Invalid JSON'); return; }
    if (!authenticated) {
      if (msg.type !== 'auth' || typeof msg.session !== 'string') return ws.close(4003, 'Authentication required');
      const session = sessions.get(msg.session);
      if (!session || Date.now() - session.createdAt > 86400000) return ws.close(4004, 'Invalid session');
      authenticated = true; clearTimeout(timer);
      clients.set(ws, { user: session, room: null });
      send(ws, 'auth_ok', { profile: { id: session.id, name: session.name, avatar_url: session.avatar_url } });
      return;
    }
    onGameMessage(ws, msg);
  });
  ws.on('close', () => { clearTimeout(timer); removeFromRoom(ws); clients.delete(ws); });
  ws.on('error', () => { removeFromRoom(ws); clients.delete(ws); });
});
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of oauth) if (now - value.createdAt > 600000) oauth.delete(key);
  for (const [key, value] of sessions) if (now - value.createdAt > 86400000) sessions.delete(key);
  for (const [key, room] of rooms) if (now - room.createdAt > 3600000 || room.players.size === 0) rooms.delete(key);
}, 60000).unref();

server.listen(PORT, () => console.log(`xcrix-server listening on ${PORT}`));
