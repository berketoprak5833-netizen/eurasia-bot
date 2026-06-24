import { Redis } from 'ioredis';
import { Redis as UpstashRedis } from '@upstash/redis';

import type { AppConfig } from '../config/index.js';
import type { Logger } from '../utils/logger.js';

export interface RedisClient {
  connect(): Promise<unknown>;
  del(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number | boolean>;
  get(key: string): Promise<string | null>;
  incr(key: string): Promise<number>;
  on(event: string, listener: (value: unknown) => void): RedisClient;
  ping(): Promise<unknown>;
  quit(): Promise<unknown>;
  set(key: string, value: string, mode?: 'EX', seconds?: number): Promise<unknown>;
  ttl(key: string): Promise<number>;
}

export function createRedisClient(redisConfig: AppConfig['redis'], logger: Logger): RedisClient {
  if (redisConfig.url) {
    return createIoredisClient(redisConfig.url, logger);
  }

  if (redisConfig.restUrl && redisConfig.restToken) {
    return createUpstashRestClient(redisConfig.restUrl, redisConfig.restToken);
  }

  throw new Error(
    'Missing Redis config. Set REDIS_URL or UPSTASH_REDIS_REST_URL plus UPSTASH_REDIS_REST_TOKEN.',
  );
}

function createIoredisClient(redisUrl: string, logger: Logger): RedisClient {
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

  return {
    connect: () => redis.connect(),
    del: (key) => redis.del(key),
    expire: (key, seconds) => redis.expire(key, seconds),
    get: (key) => redis.get(key),
    incr: (key) => redis.incr(key),
    on(event, listener) {
      redis.on(event, listener);
      return this;
    },
    ping: () => redis.ping(),
    quit: () => redis.quit(),
    set(key, value, mode, seconds) {
      if (mode === 'EX' && seconds !== undefined) {
        return redis.set(key, value, 'EX', seconds);
      }

      return redis.set(key, value);
    },
    ttl: (key) => redis.ttl(key),
  };
}

function createUpstashRestClient(url: string, token: string): RedisClient {
  const redis = new UpstashRedis({ token, url });

  return {
    connect: () => Promise.resolve(),
    async del(key: string): Promise<number> {
      return redis.del(key);
    },
    async expire(key: string, seconds: number): Promise<number> {
      return redis.expire(key, seconds);
    },
    async get(key: string): Promise<string | null> {
      const value = await redis.get<string>(key);
      return value ?? null;
    },
    async incr(key: string): Promise<number> {
      return redis.incr(key);
    },
    on(): RedisClient {
      return this;
    },
    ping: () => Promise.resolve('PONG'),
    quit: () => Promise.resolve(),
    async set(key: string, value: string, mode?: 'EX', seconds?: number): Promise<unknown> {
      if (mode === 'EX' && seconds !== undefined) {
        return redis.set(key, value, { ex: seconds });
      }

      return redis.set(key, value);
    },
    async ttl(key: string): Promise<number> {
      return redis.ttl(key);
    },
  };
}
