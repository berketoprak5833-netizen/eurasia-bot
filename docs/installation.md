# Installation

## Requirements

- Node.js 24 LTS
- PostgreSQL 17 or newer
- Redis 8 or newer
- Discord application with a bot token and OAuth2 redirect URL

## Local Setup

1. Start infrastructure:

   ```bash
   docker compose up -d postgres redis
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create `.env` from `.env.example` and fill in real Discord credentials.

4. Generate Prisma Client and apply migrations:

   ```bash
   npm run db:generate
   npm run db:migrate
   ```

5. Register slash commands:

   ```bash
   npm run commands:register
   ```

6. Start the platform:

   ```bash
   npm run dev
   ```

The dashboard is available at `http://localhost:3000/dashboard`.
