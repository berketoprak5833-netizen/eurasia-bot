# Railway Deployment

Create a Railway project with:

- One service from this repository.
- A PostgreSQL plugin.
- A Redis plugin.

Set these variables on the service:

```text
DATABASE_URL=${{Postgres.DATABASE_URL}}
REDIS_URL=${{Redis.REDIS_URL}}
PORT=${{PORT}}
DISCORD_TOKEN=
DISCORD_CLIENT_ID=
DISCORD_GUILD_ID=
DISCORD_OAUTH_CLIENT_SECRET=
DISCORD_OAUTH_REDIRECT_URI=https://your-domain/auth/discord/callback
MAIN_GUILD_ID=
OWNER_IDS=
PUBLIC_URL=https://your-domain
CORS_ORIGIN=https://your-domain
DASHBOARD_SESSION_SECRET=
LOG_LEVEL=info
NODE_ENV=production
```

The Docker start command runs `prisma migrate deploy` before launching the compiled app.
