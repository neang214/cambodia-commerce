import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { tooMany } from '../lib/errors';

const limiter = (windowMs: number, limit: number) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => env.isTest,
    handler: (_req, _res, next) => next(tooMany()),
  });

export const globalLimit = limiter(60_000, 300);
export const authLimit = limiter(15 * 60_000, 30);
export const writeLimit = limiter(60_000, 30);

/** Small in-memory sliding window, used for chat sends over HTTP and sockets. */
const hits = new Map<string, number[]>();
export function throttle(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) throw tooMany();
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 10_000) {
    for (const [k, v] of hits) if (now - v[v.length - 1]! > windowMs) hits.delete(k);
  }
}
