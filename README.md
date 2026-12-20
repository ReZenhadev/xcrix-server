# xcrix-server

Backend starter for the Velox Android APK. Includes:
- `/health`
- `/arena/version`
- Discord OAuth start/callback/poll (`/auth/begin`, `/auth/callback`, `/auth/poll`)
- Discord guild membership check using a bot token
- WebSocket upgrade support and placeholder `/arena/v1` endpoints

## Important compatibility note
This is a deployable starter, **not yet a multiplayer-compatible replacement**. The APK exposes the Discord OAuth flow and Arena endpoint names, but its exact HTTP response schema, WebSocket path, packet formats, matchmaking messages, and session handshake still need to be matched. The placeholder intentionally reports `protocol-pending` instead of pretending to support matches.

## Render
Create a Web Service from this repository. Runtime: Node. Build command: `npm install`. Start command: `npm start`. Add the variables from `.env.example` in Render Environment.

## Discord setup
Create a Discord application and bot in the Discord Developer Portal. Add the bot to the target server with permission to view members. Set the OAuth redirect URL to `https://YOUR-RENDER-SERVICE.onrender.com/auth/callback`. Keep the client secret and bot token private; enter them only in Render Environment. The bot must be in the guild whose ID is `DISCORD_GUILD_ID`.

The mobile client may require a specific response shape beyond the endpoints found in the APK. Do not change the APK's base URL until the Arena protocol is fully matched.
