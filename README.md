# Eurasia Bot

Production TypeScript platform for managing a network of Discord communities with global
moderation, raid/nuke protection, analytics, staff operations, tickets, verification, backups,
announcements, a Discord OAuth dashboard, PostgreSQL, Redis, Prisma, Docker, Railway, and GitHub
Actions.

## Stack

- Node.js 22 or newer
- TypeScript
- Discord.js v14
- PostgreSQL with Prisma ORM
- Redis
- Express dashboard/API
- Docker, Railway, GitHub Actions
- ESLint, Prettier, Vitest

## Main Commands

```bash
npm install
npm run db:generate
npm run db:migrate
npm run commands:register
npm run dev
```

## Slash Commands

Global moderation:

- `/gban`
- `/gunban`
- `/gmute`
- `/warn`
- `/lookup`

Messaging and announcements operations:

- `/say`
- `/embed`
- `/editmessage`
- `/deletemessage`

Analytics:

- `/countrystats`
- `/missingmembers`
- `/networkstats`
- `/countries`
- `/economy`

Staff and operations:

- `/staffstats`
- `/staffleaderboard`
- `/staffroles`
- `/management`
- `/ticket`
- `/application`
- `/qotd`
- `/welcome`
- `/verify`
- `/rolesync`
- `/backup`
- `/platform`
- `/roblox`
- `/ai`

## Runtime Services

The application starts three managed processes:

- Database connectivity for Prisma and Redis.
- Discord bot client with command/event routing.
- HTTP API and dashboard server.

Health check:

```text
GET /health
```

Discord-side diagnostics:

```text
/platform status
/platform setupcheck
```

Dashboard:

```text
/dashboard
```

## Documentation

- [Installation](docs/installation.md)
- [Architecture](docs/architecture.md)
- [Railway deployment](docs/railway.md)
- [Quaxly deployment](docs/quaxly.md)
- [Country economy](docs/economy.md)
