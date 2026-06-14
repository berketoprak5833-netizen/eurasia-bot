import type { Client } from 'discord.js';

import type { AppConfig } from '../config/index.js';
import type { DatabaseClient } from '../database/prisma.js';
import type { RedisClient } from '../database/redis.js';
import type { ServiceContainer } from '../services/index.js';
import type { Logger } from '../utils/logger.js';

export interface BotContext {
  readonly client: Client;
  readonly config: AppConfig;
  readonly logger: Logger;
  readonly prisma: DatabaseClient;
  readonly redis: RedisClient;
  readonly services: ServiceContainer;
}
