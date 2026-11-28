import rateLimit, { type Store } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { env } from '../config/env';
import { tooMany } from '../lib/errors';
import { redis } from '../lib/redis';

const store = (prefix: string): Store | undefined =>
  redis ? new RedisStore({ prefix: `rl:${prefix}:`, sendCommand: (...args: string[]) => redis!.sendCommand(args) }) : undefined;

const limiter = (name: string, windowMs: number, limit: number) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    store: store(name),
    skip: () => env.isTest,
    handler: (_req, _res, next) => next(tooMany()),
  });

export const globalLimit = limiter('global', 60_000, 300);
export const authLimit = limiter('auth', 15 * 60_000, 30);
export const writeLimit = limiter('write', 60_000, 30);

/** In-process sliding window, used when Redis is not configured. */
const hits = new Map<string, number[]>();
export function throttleLocal(key: string, max: number, windowMs: number, now = Date.now()) {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) throw tooMany();
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 1_000) {
    for (const [k, v] of hits) if (now - v[v.length - 1]! >= windowMs) hits.delete(k);
  }
}

/** Limits chat sends over HTTP and sockets. Shared across instances when Redis is configured. */
export async function throttle(key: string, max: number, windowMs: number) {
  if (!redis) return throttleLocal(key, max, windowMs);
  const k = `th:${key}:${Math.floor(Date.now() / windowMs)}`;
  const [count] = (await redis.multi().incr(k).pExpire(k, windowMs).exec()) as unknown as [number];
  if (Number(count) > max) throw tooMany();
}
