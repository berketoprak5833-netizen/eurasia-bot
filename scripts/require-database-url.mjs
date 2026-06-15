import process from 'node:process';

const databaseUrl =
  process.env.DATABASE_URL ??
  process.env.DATABASE_PRIVATE_URL ??
  process.env.POSTGRES_URL ??
  process.env.POSTGRES_PRISMA_URL ??
  process.env.POSTGRESQL_URL;

function fail(lines) {
  process.stderr.write(`${lines.join('\n')}\n`);
  process.exit(1);
}

if (!databaseUrl) {
  fail([
    'DATABASE_URL is missing.',
    'In Railway, open the BOT/APP service variables and set one of these:',
    'DATABASE_URL=${{Postgres.DATABASE_URL}}',
    'DATABASE_PRIVATE_URL=${{Postgres.DATABASE_PRIVATE_URL}}',
    'If your database service has another name, use that name instead.',
  ]);
}

if (databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1')) {
  fail([
    'DATABASE_URL is pointing to localhost, which will not work on Railway.',
    `Current DATABASE_URL target is: ${databaseUrl.split('@').at(-1) ?? databaseUrl}`,
    'Set it to the Railway PostgreSQL reference variable, for example:',
    'DATABASE_URL=${{Postgres.DATABASE_URL}}',
  ]);
}
