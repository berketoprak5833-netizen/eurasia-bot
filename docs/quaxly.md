# Quaxly Deployment

Quaxly is Discord bot hosting. Use it for the bot process, and use external managed services for
PostgreSQL and Redis.

Use Node.js 22 or newer.

## Recommended Setup

- Quaxly: runs the Discord bot.
- Neon or Supabase: PostgreSQL database.
- Upstash or another managed Redis provider: Redis.

The free Quaxly tier lists 512 MB RAM, so run bot-only mode:

```text
ENABLE_DASHBOARD=false
NODE_OPTIONS=--max-old-space-size=384
```

## Quaxly Commands

Build command:

```bash
npm install && npm run build
```

Start command:

```bash
npm run quaxly:start
```

This start command runs database migrations, registers Discord slash commands, then starts the bot.

If you set `DISCORD_GUILD_ID`, slash commands are registered to that one Discord server and usually
appear almost instantly. If you leave `DISCORD_GUILD_ID` empty, commands are registered globally and
Discord can take up to an hour to show them.

## Live Diagnostics

After the bot starts, run these in Discord:

```text
/platform status
/platform setupcheck
```

Use `/platform status` to check PostgreSQL, Redis, Discord, AI readiness, memory, uptime, and
latency. Use `/platform setupcheck` inside a server to see missing country profiles, staff roles,
welcome/goodbye channels, AI channels, and command-scope warnings.

## Required Variables

```text
NODE_ENV=production
LOG_LEVEL=info
ENABLE_DASHBOARD=false
NODE_OPTIONS=--max-old-space-size=384

DISCORD_TOKEN=
DISCORD_CLIENT_ID=
DISCORD_GUILD_ID=
MAIN_GUILD_ID=
OWNER_IDS=

DATABASE_URL=
REDIS_URL=
```

`DATABASE_URL` must be a real PostgreSQL URL, not localhost.

For Redis, use either a normal Redis URL:

```text
REDIS_URL=
```

or Upstash REST variables:

```text
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

## Optional AI Chat

For a free API option, use the Gemini Developer API:

```text
AI_ENABLED=true
AI_PROVIDER=gemini
GEMINI_API_KEY=
AI_MODEL=gemini-3.1-flash-lite
AI_FALLBACK_MODELS=gemini-2.5-flash-lite
AI_NAME_ALIASES=eurasia,eurasia borders
```

If you prefer OpenAI instead:

```text
AI_ENABLED=true
AI_PROVIDER=openai
OPENAI_API_KEY=
AI_MODEL=gpt-5.4-mini
```

If Gemini says a model is under high demand, the bot immediately tries the fallback models from
`AI_FALLBACK_MODELS`.

The bot only replies in AI-enabled channels when it is pinged, replied to, called by name or alias,
or receives a short greeting such as `hi`, `hey`, or `yo`.

After setting these, restart the server, run `/ai test`, then use `/ai enable` in Discord to choose
the exact channel where the bot may talk.

## Optional Roblox Group Actions

Roblox verification works without a Roblox cookie. Kicking or demoting Roblox group members requires:

```text
ROBLOX_COOKIE=
```

Use a dedicated Roblox group-management account, not your personal main account.

## Optional Dashboard

Leave the dashboard disabled on Quaxly unless Quaxly gives you a public web URL for this app. If you
turn it back on, add:

```text
ENABLE_DASHBOARD=true
DISCORD_OAUTH_CLIENT_SECRET=
DISCORD_OAUTH_REDIRECT_URI=https://your-public-url/auth/discord/callback
PUBLIC_URL=https://your-public-url
CORS_ORIGIN=https://your-public-url
DASHBOARD_SESSION_SECRET=
```
