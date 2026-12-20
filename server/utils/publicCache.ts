import { getRedisClient } from '../../lib/redis.js';

const CACHE_VERSION_KEY = 'grace:pub:v';
const CACHE_KEY_PREFIX = 'grace:pub:data:';
const REDIS_TIMEOUT_MS = 1200;

interface MemoryCacheEntry {
  version: string;
  json: string;
  expiresAt: number;
}

const memoryCache = new Map<string, MemoryCacheEntry>();
const inflightLoads = new Map<string, Promise<unknown>>();
let cachedMemoryVersion = '0';

function withTimeout<T>(promise: Promise<T>, fallback: T, ms = REDIS_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(fallback);
      });
  });
}

async function getCurrentCacheVersion(): Promise<string> {
  const redis = getRedisClient();
  if (!redis) return cachedMemoryVersion;

  const remoteVersion = await withTimeout(
    redis.get<string | number | null>(CACHE_VERSION_KEY),
    null
  );
  if (remoteVersion === null || remoteVersion === undefined) {
    return cachedMemoryVersion;
  }
  const normalized = String(remoteVersion);
  cachedMemoryVersion = normalized;
  return normalized;
}

export async function invalidatePublicCache(): Promise<void> {
  const prevVersionNum = Number(cachedMemoryVersion || '0') || 0;
  memoryCache.clear();
  cachedMemoryVersion = String(prevVersionNum + 1);

  const redis = getRedisClient();
  if (!redis) return;

  try {
    const next = await withTimeout(redis.incr(CACHE_VERSION_KEY), null);
    if (next !== null && next !== undefined) {
      const nextNum = Number(next);
      if (Number.isFinite(nextNum) && nextNum <= prevVersionNum) {
        const bumped = prevVersionNum + 1;
        await withTimeout(redis.set(CACHE_VERSION_KEY, String(bumped)), null);
        cachedMemoryVersion = String(bumped);
      } else {
        cachedMemoryVersion = String(next);
      }
    }
  } catch {
    // Non-fatal: cache TTL bounds any stale entry if Redis is transiently unreachable
  }
}

export async function getOrSetPublicCache<T>(
  namespace: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
  options: { bypassCache?: boolean } = {}
): Promise<{ data: T; cacheStatus: 'BYPASS' | 'MEMORY_HIT' | 'REDIS_HIT' | 'MISS' }> {
  const version = await getCurrentCacheVersion();
  const fullKey = `${CACHE_KEY_PREFIX}v${version}:${namespace}`;
  const now = Date.now();

  if (!options.bypassCache) {
    const mem = memoryCache.get(fullKey);
    if (mem && mem.version === version && mem.expiresAt > now) {
      return { data: JSON.parse(mem.json) as T, cacheStatus: 'MEMORY_HIT' };
    }

    const redis = getRedisClient();
    if (redis) {
      const raw = await withTimeout(redis.get<string | T | null>(fullKey), null);
      if (raw !== null && raw !== undefined) {
        const serialized = typeof raw === 'string' ? raw : JSON.stringify(raw);
        const parsed = (typeof raw === 'string' ? JSON.parse(raw) : raw) as T;
        memoryCache.set(fullKey, {
          version,
          json: serialized,
          expiresAt: now + Math.min(ttlSeconds * 1000, 60_000),
        });
        return { data: parsed, cacheStatus: 'REDIS_HIT' };
      }
    }
  }

  let pending = !options.bypassCache ? inflightLoads.get(fullKey) : undefined;
  if (!pending) {
    pending = loader().finally(() => {
      inflightLoads.delete(fullKey);
    });
    if (!options.bypassCache) {
      inflightLoads.set(fullKey, pending);
    }
  }

  const data = (await pending) as T;
  try {
    const serialized = JSON.stringify(data);
    memoryCache.set(fullKey, {
      version,
      json: serialized,
      expiresAt: Date.now() + Math.min(ttlSeconds * 1000, 60_000),
    });
    const redis = getRedisClient();
    if (redis) {
      await withTimeout(redis.set(fullKey, serialized, { ex: ttlSeconds }), null, 800);
    }
  } catch {
    // Non-fatal serialization/cache write skip
  }

  return { data, cacheStatus: options.bypassCache ? 'BYPASS' : 'MISS' };
}
