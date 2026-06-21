import { createBot } from './app/bot.js';
import { registerProcessLifecycle, startProcesses, type ManagedProcess } from './app/lifecycle.js';
import { createApiServer } from './api/server.js';
import { loadEnvironment } from './config/index.js';
import { createPrismaClient } from './database/prisma.js';
import { createRedisClient } from './database/redis.js';
import { createServices } from './services/index.js';
import { createLogger } from './utils/logger.js';

const config = loadEnvironment();
const logger = createLogger(config);
const prisma = createPrismaClient(config.database.url, logger);
const redis = createRedisClient(config.redis.url, logger);
const services = createServices({ config, logger, prisma, redis });
const bot = createBot({ config, logger, prisma, redis, services });

const processes: ManagedProcess[] = [
  {
    name: 'database',
    async start() {
      await prisma.$connect();
      await redis.connect();
      await redis.ping();
    },
    async stop() {
      await redis.quit();
      await prisma.$disconnect();
    },
  },
  { name: 'bot', start: () => bot.start(), stop: () => bot.stop() },
];

if (config.dashboard.enabled) {
  processes.push(createApiServer({ client: bot.client, config, logger, services }));
}

registerProcessLifecycle(processes, logger);

void startProcesses(processes, logger).catch((error: unknown) => {
  logger.fatal({ error }, 'Application startup failed');
  process.exitCode = 1;
});
