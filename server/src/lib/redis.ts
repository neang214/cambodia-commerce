import { createClient } from 'redis';
import { env } from '../config/env';
import { logger } from './logger';

export type Redis = ReturnType<typeof createClient>;

/**
 * Optional shared state for running several API instances. When REDIS_URL is unset
 * everything falls back to in-process memory, which is correct for a single instance.
 */
export const redis: Redis | null = env.REDIS_URL ? createClient({ url: env.REDIS_URL }) : null;
redis?.on('error', (err) => logger.error({ err }, 'redis error'));

export async function connectRedis() {
  if (redis && !redis.isOpen) await redis.connect();
}
export async function disconnectRedis() {
  if (redis?.isOpen) await redis.quit();
}
