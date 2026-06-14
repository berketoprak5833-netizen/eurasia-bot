# Architecture

The platform is organized as a modular TypeScript application with explicit boundaries between
Discord transport, services, persistence, security, and HTTP dashboard/API concerns.

## Folder Layout

```text
src/
  api/          Express API server and JSON routes
  app/          Process composition, command registry, event registry, lifecycle
  commands/     Discord slash command definitions
  config/       Environment parsing and typed configuration
  dashboard/    Discord OAuth dashboard routes and HTML rendering
  database/     Prisma and Redis clients
  events/       Discord event handlers
  middleware/   Command and dashboard request guards
  modules/      Extension point for future packaged modules
  security/     Permission hierarchy, cooldowns, rate limits, cookie signing, validation
  services/     Business logic for moderation, tickets, analytics, announcements, backups
  types/        Shared application contracts
  utils/        Small reusable helpers
```

## Request Flow

Discord slash commands are defined in `src/commands`, registered through `CommandRegistry`, guarded
by `src/middleware/commandGuard.ts`, and executed against services. Events are defined in
`src/events` and bound by `EventRegistry`.

The dashboard/API uses Express. Discord OAuth creates signed session cookies backed by Redis.
Protected dashboard pages and API routes use the same session middleware.

## Persistence

Prisma owns the PostgreSQL schema in `prisma/schema.prisma`. The initial migration is stored in
`prisma/migrations/20260614140000_initial/migration.sql`. Runtime database access is isolated to
services through the generated Prisma Client.

Redis is used for rate windows, raid/nuke counters, and dashboard sessions.

## Security Model

Security is layered:

- Discord default permissions on high-risk commands.
- Runtime network role checks using the configured hierarchy.
- Command cooldowns.
- Redis-backed rate limiting.
- Zod environment and input validation.
- Prisma parameterized queries for SQL injection prevention.
- Signed HttpOnly dashboard cookies.

## Deployment

The Docker image builds the TypeScript app, includes Prisma migrations, and runs `prisma migrate
deploy` before startup. Railway deployment is configured through `railway.json`.
