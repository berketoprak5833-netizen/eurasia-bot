export class RateLimiter {
    redis;
    constructor(redis) {
        this.redis = redis;
    }
    async check(key, limit, windowSeconds) {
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
    hits = new Map();
    check(key, limit, windowSeconds) {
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
//# sourceMappingURL=rateLimiter.js.map