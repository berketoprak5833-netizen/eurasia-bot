import { Redis } from 'ioredis';

import type { Logger } from '../utils/logger.js';

export type RedisClient = Redis;

export function createRedisClient(redisUrl: string, logger: Logger): RedisClient {
  const redis = new Redis(redisUrl, {
    lazyConnect: true,
    maxRetriesPerRequest: 3,
    retryStrategy(times: number) {
      return Math.min(times * 100, 2_000);
    },
  });

  redis.on('error', (error: unknown) => {
    logger.error({ error }, 'Redis error');
  });

  redis.on('connect', () => {
    logger.info('Redis connection established');
  });

  return redis;
}
