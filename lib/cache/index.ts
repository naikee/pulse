import Redis from "ioredis";

export type CacheStore = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
  incr(key: string): Promise<number>;
  expire(key: string, ttlSeconds: number): Promise<void>;
  /**
   * Set a key only if it does not exist (single-flight / locks).
   * @returns true if the key was set, false if it already existed.
   */
  setNx(key: string, value: string, ttlSeconds?: number): Promise<boolean>;
};

/**
 * Redis-backed store with an in-memory fallback so the app runs without Redis
 * during local development. On production, REDIS_URL is always configured.
 */
class MemoryStore implements CacheStore {
  private map = new Map<string, { value: string; expiresAt?: number }>();

  async get(key: string) {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (entry.expiresAt && entry.expiresAt < Date.now()) {
      this.map.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: string, ttlSeconds?: number) {
    this.map.set(key, {
      value,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : undefined,
    });
  }

  async del(key: string) {
    this.map.delete(key);
  }

  async incr(key: string) {
    const current = Number((await this.get(key)) ?? 0);
    await this.set(key, String(current + 1));
    return current + 1;
  }

  async expire(key: string, ttlSeconds: number) {
    const value = await this.get(key);
    if (value !== null) this.map.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async setNx(key: string, value: string, ttlSeconds?: number) {
    if (await this.get(key)) return false;
    await this.set(key, value, ttlSeconds);
    return true;
  }
}

function createRedisStore(): CacheStore {
  const redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
    lazyConnect: true,
    maxRetriesPerRequest: 2,
    retryStrategy: () => null,
  });

  redis.on("error", (err) => {
    console.warn("[cache] redis unavailable, using in-memory fallback:", err.message);
  });

  const redisStore: CacheStore = {
    async get(key) {
      return redis.get(key);
    },
    async set(key, value, ttlSeconds) {
      if (ttlSeconds) await redis.set(key, value, "EX", ttlSeconds);
      else await redis.set(key, value);
    },
    async del(key) {
      await redis.del(key);
    },
    async incr(key) {
      return redis.incr(key);
    },
    async expire(key, ttlSeconds) {
      await redis.expire(key, ttlSeconds);
    },
    async setNx(key, value, ttlSeconds) {
      if (ttlSeconds) {
        const res = await redis.set(key, value, "EX", ttlSeconds, "NX");
        return res === "OK";
      }
      const res = await redis.set(key, value, "NX");
      return res === "OK";
    },
  };

  return new Proxy(redisStore, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver) as (...args: unknown[]) => unknown;
      const redisMethod = value as (...args: unknown[]) => Promise<unknown>;
      return async (...args: unknown[]) => {
        try {
          return await redisMethod.call(target, ...args);
        } catch (err) {
          console.warn("[cache] falling back to memory:", (err as Error).message);
          return (memoryFallback[prop as keyof CacheStore] as (...a: unknown[]) => unknown).call(
            memoryFallback,
            ...args
          );
        }
      };
    },
  });
}

const memoryFallback = new MemoryStore();

let store: CacheStore | undefined;

export function getCache(): CacheStore {
  if (!store) {
    const url = process.env.REDIS_URL;
    // Use Redis when a URL is configured; otherwise pure in-memory from the start.
    store = url ? createRedisStore() : memoryFallback;
  }
  return store;
}

export const cache = {
  get: (k: string) => getCache().get(k),
  set: (k: string, v: string, ttl?: number) => getCache().set(k, v, ttl),
  del: (k: string) => getCache().del(k),
  incr: (k: string) => getCache().incr(k),
  expire: (k: string, ttl: number) => getCache().expire(k, ttl),
  setNx: (k: string, v: string, ttl?: number) => getCache().setNx(k, v, ttl),
};