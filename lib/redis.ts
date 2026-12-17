import { Redis } from '@upstash/redis';

let cachedRedisClient: Redis | null = null;

/**
 * Checks whether Upstash Redis REST credentials are present in `process.env`.
 */
export function isRedisConfigured(): boolean {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim();
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    ''
  ).trim();
  return Boolean(url && token);
}

/**
 * Returns a shared Upstash Redis client initialized via `Redis.fromEnv()`,
 * or `null` when Redis environment variables are not configured.
 */
export function getRedisClient(): Redis | null {
  if (cachedRedisClient) {
    return cachedRedisClient;
  }
  if (!isRedisConfigured()) {
    return null;
  }
  cachedRedisClient = Redis.fromEnv();
  return cachedRedisClient;
}

/**
 * Default shared Upstash Redis client instance when configured at startup.
 */
export const redis = getRedisClient();
