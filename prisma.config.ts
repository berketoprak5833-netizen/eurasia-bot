import 'dotenv/config';

import { defineConfig } from 'prisma/config';

const localDatabaseUrl = 'postgresql://postgres:postgres@localhost:5432/discord_network_bot';

const databaseUrlCandidates = [
  process.env.DATABASE_URL,
  process.env.DATABASE_PRIVATE_URL,
  process.env.POSTGRES_URL,
  process.env.POSTGRES_PRISMA_URL,
  process.env.POSTGRESQL_URL,
].filter((value): value is string => Boolean(value));

function getDatabaseUrl(): string {
  const isMigrationCommand = process.argv.some((argument) => argument.includes('migrate'));
  const databaseUrl = databaseUrlCandidates[0];

  if (databaseUrl) {
    if (
      isMigrationCommand &&
      (databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1'))
    ) {
      throw new Error(
        'DATABASE_URL points to localhost. In Railway, set DATABASE_URL to the PostgreSQL service reference, for example ${{Postgres.DATABASE_URL}}.',
      );
    }

    return databaseUrl;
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
