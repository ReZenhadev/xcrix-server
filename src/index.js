'use strict';
require('dotenv').config();
const express = require('express');
const http = require('http');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const app = express();
app.use(express.json({ limit: '256kb' }));
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });
const PORT = Number(process.env.PORT || 3000);
const BASE_URL = (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '');
const sessions = new Map();
const pending = new Map();

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}
function configured() {
  return ['DISCORD_CLIENT_ID','DISCORD_CLIENT_SECRET','DISCORD_REDIRECT_URI','DISCORD_BOT_TOKEN','DISCORD_GUILD_ID'].every(k => !!process.env[k]);
}
function jsonError(res, status, error) { return res.status(status).json({ ok: false, error }); }

app.get('/', (_req, res) => res.json({ service: 'xcrix-server', status: 'online' }));
app.get('/health', (_req, res) => res.json({ ok: true, discordConfigured: configured(), arena: 'protocol-pending', gameApi: 'contract-pending', build: 'velox-api-inventory' }));
 
// Velox API route inventory found in this APK's IL2CPP metadata.
// Until the serialized request/response models are decoded, answer explicitly
// as unsupported rather than returning fabricated success payloads.
const veloxApiRoutes = new Set([
  '/players/createplayer',
  '/facebook/getplayersbyfacebookids',
  '/facebook/login',
  '/facebook/register',
  '/players/getcountrychangedate',
  '/scores/submitscore',
  '/tournaments/findmatchedplayers',
  '/tournaments/findmatchedplayersbycurrentscore',
  '/tournaments/getlatesttournamentidbycountry',
  '/tournaments/getprevioustournamentresultsforplayers',
  '/tournaments/gettournamentbyid'
]);

app.use('/api/v3', (req, res, next) => {
  if (req.path === '/health') {
    return res.json({ ok: true, service: 'xcrix-server', api: 'velox-v3', contract: 'pending' });
  }
  if (veloxApiRoutes.has(req.path)) {
    return res.status(501).json({
      ok: false,
      error: 'GAME_API_PROTOCOL_PENDING',
      route: req.path,
      message: 'The Velox request and response schema has not yet been verified.'
    });
  }
  return next();
});


// Client build/version check. APK advertises build 200014 and version 8.0.0.
app.get('/arena/version', (_req, res) => res.json({ ok: true, build: 200014, version: '8.0.0', minimumBuild: 200014 }));

// Start Discord OAuth. The APK's Android bridge polls /auth/poll.
app.get('/auth/begin', (req, res) => {
  if (!configured()) return jsonError(res, 503, 'Discord OAuth is not configured on the server.');
  const state = crypto.randomBytes(24).toString('hex');
  pending.set(state, { createdAt: Date.now(), status: 'waiting' });
  const params = new URLSearchParams({
    client_id: required('DISCORD_CLIENT_ID'),
    response_type: 'code',
    redirect_uri: required('DISCORD_REDIRECT_URI'),
    scope: 'identify guilds',
    state
  });
  res.json({ ok: true, authorization_url: `https://discord.com/oauth2/authorize?${params}` , state });
});

app.get('/auth/callback', async (req, res) => {
  const { code, state, error } = req.query;
  const item = pending.get(String(state || ''));
  if (!item) return res.status(400).send('Sessão inválida ou expirada. Volte ao aplicativo e tente novamente.');
  if (error || !code) { item.status = 'denied'; return res.status(400).send('Autorização do Discord não concluída.'); }
  try {
    const tokenResponse = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: required('DISCORD_CLIENT_ID'),
        client_secret: required('DISCORD_CLIENT_SECRET'),
        grant_type: 'authorization_code',
        code: String(code),
        redirect_uri: required('DISCORD_REDIRECT_URI')
      })
    });
    if (!tokenResponse.ok) throw new Error('Discord token exchange failed');
    const token = await tokenResponse.json();
    const meResponse = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: `Bearer ${token.access_token}` } });
    if (!meResponse.ok) throw new Error('Discord identity lookup failed');
    const me = await meResponse.json();
    const memberResponse = await fetch(`https://discord.com/api/guilds/${encodeURIComponent(required('DISCORD_GUILD_ID'))}/members/${encodeURIComponent(me.id)}`, {
      headers: { Authorization: `Bot ${required('DISCORD_BOT_TOKEN')}` }
    });
    if (memberResponse.status === 404) {
      item.status = 'denied'; item.reason = 'guild_required';
      return res.status(403).send('Entre no servidor oficial do Discord e tente novamente.');
    }
    if (!memberResponse.ok) throw new Error('Could not verify Discord server membership. Check bot permissions and guild configuration.');
    const sessionId = crypto.randomBytes(32).toString('hex');
    sessions.set(sessionId, { discordId: me.id, username: me.username, createdAt: Date.now() });
    item.status = 'authorized'; item.session = sessionId; item.user = { id: me.id, username: me.username, avatar: me.avatar };
    res.send('Discord conectado. Pode voltar ao Velox.');
  } catch (e) {
    console.error(e.message);
    item.status = 'error';
    res.status(500).send('Não foi possível concluir a autorização. Tente novamente mais tarde.');
  }
});

app.get('/auth/poll', (req, res) => {
  const state = String(req.query.state || '');
  const item = pending.get(state);
  if (!item) return jsonError(res, 404, 'invalid_or_expired');
  if (Date.now() - item.createdAt > 10 * 60 * 1000) { pending.delete(state); return jsonError(res, 410, 'expired'); }
  res.json({ status: item.status, ...(item.reason ? { reason: item.reason } : {}), ...(item.session ? { session: item.session } : {}), ...(item.user ? { user: item.user } : {}) });
});

// Placeholder until the APK's exact Arena packet schema is reverse-engineered.
app.get('/arena/v1', (_req, res) => res.json({ ok: true, service: 'arena', protocol: 'not-yet-compatible', message: 'Arena packet contract still needs to be matched to this APK.' }));
app.get('/arena/v1/media', (_req, res) => res.json({ ok: true, media: [] }));

server.on('upgrade', (req, socket, head) => {
  if (!req.url || !req.url.startsWith('/arena')) { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
});

wss.on('connection', ws => {
  let authenticated = false;

  ws.send(JSON.stringify({
    type: 'auth_required',
    service: 'xcrix-server'
  }));

  const authTimeout = setTimeout(() => {
    if (!authenticated) ws.close(4001, 'Authentication timeout');
  }, 10000);

  ws.on('message', data => {
    let message;

    try {
      message = JSON.parse(data.toString());
    } catch {
      ws.close(4002, 'Invalid message');
      return;
    }

    if (!authenticated) {
      if (message.type !== 'auth' || typeof message.session !== 'string') {
        ws.close(4003, 'Authentication required');
        return;
      }

      const session = sessions.get(message.session);

      if (!session || Date.now() - session.createdAt > 24 * 60 * 60 * 1000) {
        ws.close(4004, 'Invalid session');
        return;
      }

      authenticated = true;
      clearTimeout(authTimeout);

      ws.send(JSON.stringify({
        type: 'auth_ok',
        username: session.username
      }));

      return;
    }

    ws.send(JSON.stringify({
      type: 'error',
      code: 'ARENA_PROTOCOL_PENDING'
    }));
  });

  ws.on('close', () => clearTimeout(authTimeout));
});

// Expire temporary OAuth state and sessions.
setInterval(() => {
  const now = Date.now();
  for (const [k,v] of pending) if (now - v.createdAt > 10 * 60 * 1000) pending.delete(k);
  for (const [k,v] of sessions) if (now - v.createdAt > 24 * 60 * 60 * 1000) sessions.delete(k);
}, 60_000).unref();

server.listen(PORT, () => console.log(`xcrix-server listening on ${PORT}`));
