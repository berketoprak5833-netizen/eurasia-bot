import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
export function createPrismaClient(databaseUrl, logger) {
    const adapter = new PrismaPg({
        connectionString: databaseUrl,
    });
    const prisma = new PrismaClient({
        adapter,
        log: [
            { emit: 'event', level: 'error' },
            { emit: 'event', level: 'warn' },
        ],
    });
    prisma.$on('error', (event) => {
        logger.error({ target: event.target, message: event.message }, 'Prisma error');
    });
    prisma.$on('warn', (event) => {
        logger.warn({ target: event.target, message: event.message }, 'Prisma warning');
    });
    return prisma;
}
//# sourceMappingURL=prisma.js.map