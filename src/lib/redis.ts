import Redis from "ioredis";

// In-memory fallback if Redis is unavailable
class MockRedis {
    private store: Map<string, { value: string; expiry: number | null }> = new Map();

    async setex(key: string, seconds: number, value: string) {
        this.store.set(key, { value, expiry: Date.now() + seconds * 1000 });
        return "OK";
    }

    async get(key: string) {
        const data = this.store.get(key);
        if (!data) return null;
        if (data.expiry && Date.now() > data.expiry) {
            this.store.delete(key);
            return null;
        }
        return data.value;
    }

    async exists(key: string) {
        const data = await this.get(key);
        return data ? 1 : 0;
    }

    async del(key: string) {
        this.store.delete(key);
        return 1;
    }
}

const globalForRedis = global as unknown as { redis: Redis | MockRedis };

// Attempt to use real Redis if a URL is provided, otherwise fallback to our simple MockRedis map
export const redis =
    globalForRedis.redis ||
    (process.env.REDIS_URL ? new Redis(process.env.REDIS_URL) : new MockRedis());

if (process.env.NODE_ENV !== "production") globalForRedis.redis = redis;
