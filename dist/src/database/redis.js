import { Redis } from 'ioredis';
import { Redis as UpstashRedis } from '@upstash/redis';
export function createRedisClient(redisConfig, logger) {
    if (redisConfig.url) {
        return createIoredisClient(redisConfig.url, logger);
    }
    if (redisConfig.restUrl && redisConfig.restToken) {
        return createUpstashRestClient(redisConfig.restUrl, redisConfig.restToken);
    }
    throw new Error('Missing Redis config. Set REDIS_URL or UPSTASH_REDIS_REST_URL plus UPSTASH_REDIS_REST_TOKEN.');
}
function createIoredisClient(redisUrl, logger) {
    const redis = new Redis(redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 3,
        retryStrategy(times) {
            return Math.min(times * 100, 2_000);
        },
    });
    redis.on('error', (error) => {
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
function createUpstashRestClient(url, token) {
    const redis = new UpstashRedis({ token, url });
    return {
        connect: () => Promise.resolve(),
        async del(key) {
            return redis.del(key);
        },
        async expire(key, seconds) {
            return redis.expire(key, seconds);
        },
        async get(key) {
            const value = await redis.get(key);
            return value ?? null;
        },
        async incr(key) {
            return redis.incr(key);
        },
        on() {
            return this;
        },
        ping: () => Promise.resolve('PONG'),
        quit: () => Promise.resolve(),
        async set(key, value, mode, seconds) {
            if (mode === 'EX' && seconds !== undefined) {
                return redis.set(key, value, { ex: seconds });
            }
            return redis.set(key, value);
        },
        async ttl(key) {
            return redis.ttl(key);
        },
    };
}
//# sourceMappingURL=redis.js.map