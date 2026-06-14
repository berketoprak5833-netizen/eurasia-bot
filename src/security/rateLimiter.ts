import type { RedisClient } from '../database/redis.js';

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly count: number;
  readonly limit: number;
  readonly retryAfterSeconds: number;
}

export class RateLimiter {
  public constructor(private readonly redis: RedisClient) {}

  public async check(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
    const count = await this.redis.incr(key);

    if (count === 1) {
      await this.redis.expire(key, windowSeconds);
    }

    const ttl = await this.redis.ttl(key);

    return {
      allowed: count <= limit,
      count,
      limit,
      retryAfterSeconds: Math.max(ttl, 0),
    };
  }
}

export class MemoryRateLimiter {
  private readonly hits = new Map<string, { count: number; expiresAt: number }>();

  public check(key: string, limit: number, windowSeconds: number): RateLimitResult {
    const now = Date.now();
    const current = this.hits.get(key);

    if (!current || current.expiresAt <= now) {
      this.hits.set(key, { count: 1, expiresAt: now + windowSeconds * 1_000 });
      return { allowed: true, count: 1, limit, retryAfterSeconds: windowSeconds };
    }

    current.count += 1;
    const retryAfterSeconds = Math.ceil((current.expiresAt - now) / 1_000);

    return {
      allowed: current.count <= limit,
      count: current.count,
      limit,
      retryAfterSeconds,
    };
  }
}
