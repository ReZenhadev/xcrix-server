'use strict';
const express = require('express');
const crypto = require('crypto');
const http = require('http');
const { WebSocketServer } = require('ws');

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '32kb' }));
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });
const PORT = Number(process.env.PORT || 3000);
const sessions = new Map();
const flows = new Map();
const required = ['DISCORD_CLIENT_ID','DISCORD_CLIENT_SECRET','DISCORD_REDIRECT_URI','DISCORD_GUILD_ID'];

function configMissing() { return required.filter(k => !process.env[k]); }
function cleanExpired() {
  const now = Date.now();
  for (const [k,v] of flows) if (v.expires < now) flows.delete(k);
  for (const [k,v] of sessions) if (v.expires < now) sessions.delete(k);
}
setInterval(cleanExpired, 60_000).unref();

app.get('/', (_req,res) => res.json({ service:'xcrix-server', status:'running', note:'Starter only; game protocol not yet implemented.' }));
app.get('/health', (_req,res) => res.json({ ok:true, service:'xcrix-server', discordConfigured: configMissing().length === 0 }));

// Starts a Discord OAuth flow. The APK's exact expected request/response contract
// still needs to be confirmed before this can be considered drop-in compatible.
app.get('/auth/begin', (req,res) => {
  const missing = configMissing();
  if (missing.length) return res.status(503).json({ error:'discord_not_configured', missing });
  const flowId = crypto.randomBytes(24).toString('hex');
  const state = crypto.randomBytes(24).toString('hex');
  flows.set(flowId, { state, expires: Date.now() + 10*60*1000, status:'pending' });
  const u = new URL('https://discord.com/oauth2/authorize');
  u.search = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    response_type: 'code',
    redirect_uri: process.env.DISCORD_REDIRECT_URI,
    scope: 'identify guilds.members.read',
    state: `${flowId}.${state}`
  }).toString();
  res.json({ flow_id: flowId, authorization_url: u.toString(), expires_in: 600 });
});

app.get('/auth/callback', async (req,res) => {
  const { code, state } = req.query;
  if (typeof code !== 'string' || typeof state !== 'string' || !state.includes('.')) return res.status(400).send('Invalid OAuth callback.');
  const [flowId, stateToken] = state.split('.', 2);
  const flow = flows.get(flowId);
  if (!flow || flow.state !== stateToken || flow.expires < Date.now()) return res.status(400).send('Expired or invalid login. Start again in the app.');
  try {
    const body = new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID,
      client_secret: process.env.DISCORD_CLIENT_SECRET,
      grant_type: 'authorization_code', code,
      redirect_uri: process.env.DISCORD_REDIRECT_URI
    });
    const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', { method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body });
    if (!tokenRes.ok) throw new Error('Discord token exchange failed');
    const token = await tokenRes.json();
    const userRes = await fetch('https://discord.com/api/v10/users/@me', { headers:{ Authorization:`Bearer ${token.access_token}` } });
    if (!userRes.ok) throw new Error('Could not read Discord account');
    const user = await userRes.json();
    const memberRes = await fetch(`https://discord.com/api/v10/users/@me/guilds/${encodeURIComponent(process.env.DISCORD_GUILD_ID)}/member`, { headers:{ Authorization:`Bearer ${token.access_token}` } });
    if (memberRes.status === 404 || memberRes.status === 403) {
      flow.status = 'denied'; flow.message = 'Join the required Discord server, then try again.';
      return res.status(403).send('Access denied. Join the required Discord server and try again in the app.');
    }
    if (!memberRes.ok) throw new Error('Could not verify Discord server membership');
    const sessionToken = crypto.randomBytes(32).toString('hex');
    sessions.set(sessionToken, { user:{ id:user.id, username:user.username }, expires:Date.now()+24*60*60*1000 });
    flow.status = 'approved'; flow.session_token = sessionToken; flow.user = { id:user.id, username:user.username };
    res.send('Discord verified. You can return to the app.');
  } catch (e) {
    console.error(e.message);
    flow.status = 'error'; flow.message = 'Discord login could not be completed.';
    res.status(502).send('Discord login could not be completed. Return to the app and try again.');
  }
});

app.get('/auth/poll', (req,res) => {
  const id = String(req.query.flow_id || '');
  const flow = flows.get(id);
  if (!flow || flow.expires < Date.now()) return res.status(404).json({ status:'expired' });
  res.json({ status:flow.status, message:flow.message || undefined, session_token:flow.status === 'approved' ? flow.session_token : undefined, user:flow.user || undefined });
});

function auth(req,res,next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  const s = sessions.get(token);
  if (!s || s.expires < Date.now()) return res.status(401).json({ error:'unauthorized' });
  req.user = s.user; next();
}
app.get('/auth/me', auth, (req,res) => res.json({ authenticated:true, user:req.user }));

// Placeholder only: no matchmaking/game message protocol has been implemented.
app.get('/arena/v1/status', (_req,res) => res.status(501).json({ error:'not_implemented', message:'Arena protocol must be matched to the APK before multiplayer can work.' }));
server.on('upgrade', (req,socket,head) => {
  if (req.url !== '/arena/v1') { socket.destroy(); return; }
  wss.handleUpgrade(req,socket,head, ws => {
    ws.send(JSON.stringify({ type:'server_notice', status:'placeholder', message:'Multiplayer protocol not implemented yet.' }));
    ws.close(1013, 'Multiplayer not configured');
  });
});

server.listen(PORT, '0.0.0.0', () => console.log(`xcrix-server listening on ${PORT}`));
