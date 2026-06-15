import 'dotenv/config';

import { defineConfig } from 'prisma/config';

const localDatabaseUrl = 'postgresql://postgres:postgres@localhost:5432/discord_network_bot';

function getDatabaseUrl(): string {
  const isMigrationCommand = process.argv.some((argument) => argument.includes('migrate'));

  if (process.env.DATABASE_URL) {
    if (
      isMigrationCommand &&
      (process.env.DATABASE_URL.includes('localhost') ||
        process.env.DATABASE_URL.includes('127.0.0.1'))
    ) {
      throw new Error(
        'DATABASE_URL points to localhost. In Railway, set DATABASE_URL to the PostgreSQL service reference, for example ${{Postgres.DATABASE_URL}}.',
      );
    }

    return process.env.DATABASE_URL;
  }

  if (isMigrationCommand || process.env.NODE_ENV === 'production') {
    throw new Error(
      'DATABASE_URL is missing. In Railway, add PostgreSQL and set DATABASE_URL to the PostgreSQL DATABASE_URL reference variable.',
    );
  }

  return localDatabaseUrl;
}

export default defineConfig({
  schema: './prisma/schema.prisma',
  migrations: {
    path: './prisma/migrations',
  },
  datasource: {
    url: getDatabaseUrl(),
  },
});
