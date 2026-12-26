import { createBot } from './app/bot.js';
import { registerProcessLifecycle, startProcesses, type ManagedProcess } from './app/lifecycle.js';
import { createApiServer } from './api/server.js';
import { loadEnvironment } from './config/index.js';
import { createPrismaClient } from './database/prisma.js';
import { createRedisClient } from './database/redis.js';
import { createServices } from './services/index.js';
import { createIncidentId, describeUnknownError } from './utils/errors.js';
import { createLogger } from './utils/logger.js';

const config = loadEnvironment();
const logger = createLogger(config);
const prisma = createPrismaClient(config.database.url, logger);
const redis = createRedisClient(config.redis, logger);
const services = createServices({ config, logger, prisma, redis });
const bot = createBot({ config, logger, prisma, redis, services });

process.on('unhandledRejection', (error: unknown) => {
  const incidentId = createIncidentId('unhandled');

  logger.error(
    {
      err: error,
      ...describeUnknownError(error),
      incidentId,
    },
    'Unhandled promise rejection',
  );
});

process.on('uncaughtException', (error: unknown) => {
  const incidentId = createIncidentId('uncaught');

  logger.fatal(
    {
      err: error,
      ...describeUnknownError(error),
      incidentId,
    },
    'Uncaught exception',
  );
  process.exitCode = 1;
});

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

if (config.dashboard.enabled || process.env.EAB_BRIDGE_ENABLED === 'true') {
  processes.push(createApiServer({ client: bot.client, redis, config, logger, services }));
}

registerProcessLifecycle(processes, logger);

void startProcesses(processes, logger).catch((error: unknown) => {
  const incidentId = createIncidentId('startup');

  logger.fatal(
    {
      err: error,
      ...describeUnknownError(error),
      incidentId,
    },
    'Application startup failed',
  );
  process.exitCode = 1;
});
