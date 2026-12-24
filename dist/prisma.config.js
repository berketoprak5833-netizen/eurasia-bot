import 'dotenv/config';
import { defineConfig } from 'prisma/config';
const localDatabaseUrl = 'postgresql://postgres:postgres@localhost:5432/discord_network_bot';
const databaseUrlCandidates = [
    process.env.DATABASE_URL,
    process.env.DATABASE_PRIVATE_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRESQL_URL,
].filter((value) => Boolean(value));
function getDatabaseUrl() {
    const isMigrationCommand = process.argv.some((argument) => argument === 'migrate');
    const databaseUrl = databaseUrlCandidates[0];
    if (databaseUrl) {
        if (isMigrationCommand &&
            process.env.RAILWAY_ENVIRONMENT_ID &&
            ['localhost', '127.0.0.1', '[::1]'].includes(new URL(databaseUrl).hostname)) {
            throw new Error('DATABASE_URL points to the bot container. Set it to the PostgreSQL service URL.');
        }
        return databaseUrl;
    }
    if (isMigrationCommand || process.env.NODE_ENV === 'production') {
        throw new Error('DATABASE_URL is missing. Set it to the PostgreSQL connection URL.');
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
//# sourceMappingURL=prisma.config.js.map