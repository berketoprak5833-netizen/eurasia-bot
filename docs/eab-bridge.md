# EurAsia Borders bot connection

The game uses the bot to post events in a private Discord channel. No webhook URL is needed. The game server authenticates every request using Roblox Secrets. Never put the shared key in source, a client, a screenshot or a chat message.

## SillyDev

1. Deploy the reviewed eab/step-2 branch or merge it into the branch your host uses. Build with Node 22 or newer and the existing dependencies. Run npm run check and npm run build, then npm run commands:register:prod. Keep the existing database and Redis configuration.
2. In the host's environment settings, set EAB_GUILD_ID to your Discord server ID, EAB_OWNER_ID to the owner's Discord user ID, and EAB_LOG_CHANNEL_ID to the ID of a private staff text channel in that server. Give the bot permission to view and send there. Use Discord developer mode to copy IDs.
3. Set EAB_BRIDGE_ENABLED=true. Leave ENABLE_DASHBOARD=false if you only need game sync. Use the allocated HTTP port as API_PORT. Set EAB_BRIDGE_KEY to a unique random 32-byte value encoded as hex. Store it privately.
4. The hosting panel must expose the bot's port at a public HTTPS origin with a valid certificate. The SillyDev home page and control panel are not the bot's address. If your plan only supports outbound Discord connections, this integration needs a web-capable deployment. Do not expose the database or Redis to players.

## Roblox

1. In Creator Hub for experience 9622494262, create the secret EAB_BRIDGE_KEY with the same value and restrict it to the bot's exact domain.
2. In ServerScriptService → Services → Treasury set the BridgeOrigin attribute to the bot's HTTPS origin without a trailing slash or path. The code appends /api/eab/sync. Leave it empty to disable networking. Keep HTTP requests enabled.
3. Studio uses disposable saves and skips the relay. Verify in a private published server before public release. Inspect a test character and check for the audit entry. Only the configured Discord owner in the configured guild should be able to run /eab-wealth. Compare Bag → National accounts before and after a test on a staging experience with separate credentials.

## Behaviour

A request sets the absolute balance from 0 to 1,000,000,000. Only the latest request for each country is kept for five minutes. A connected game server polls every 20 seconds. A queued reply does not confirm application. Look for the wealth audit and check the in-game balance. Multiple game servers may report the same change. The timestamp in the national ledger prevents applying the same change twice. The audit queue is memory-only, holds 100 records per server and may drop events during outages. Rotate a compromised key on both sides immediately.
