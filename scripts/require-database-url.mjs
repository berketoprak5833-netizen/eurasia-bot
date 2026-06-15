import process from 'node:process';

const databaseUrl = process.env.DATABASE_URL;

function fail(lines) {
  process.stderr.write(`${lines.join('\n')}\n`);
  process.exit(1);
}

if (!databaseUrl) {
  fail([
    'DATABASE_URL is missing.',
    'In Railway, open the BOT/APP service variables and set:',
    'DATABASE_URL=${{Postgres.DATABASE_URL}}',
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
