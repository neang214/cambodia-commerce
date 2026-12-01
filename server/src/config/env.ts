import 'dotenv/config';
import path from 'node:path';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32),
  OTP_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().positive().default(30),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  PUBLIC_BASE_URL: z.url().default('http://localhost:4000'),
  UPLOAD_DIR: z.string().default('uploads'),
  FX_SOURCE: z.string().default('NBC'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  OTP_WEBHOOK_URL: z.url().optional(),
  PUSH_WEBHOOK_URL: z.url().optional(),
  REQUIRE_OTP: z.stringbool().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().min(1).optional(),
  CLOUDINARY_API_KEY: z.string().min(1).optional(),
  CLOUDINARY_API_SECRET: z.string().min(1).optional(),
  /** Enables shared rate limits, chat throttling and Socket.IO fan-out across several API instances. */
  REDIS_URL: z.url().optional(),
  /** Auto-detected: defaults to `none` in production when CORS_ORIGINS is cross-site, otherwise `lax`. */
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).optional(),
  COOKIE_SECURE: z.stringbool().optional(),
});

const parsed = schema.safeParse(
  // Treat empty strings in .env as "not set".
  Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== '')),
);
if (!parsed.success) {
  console.error('Invalid environment:\n' + z.prettifyError(parsed.error));
  process.exit(1);
}
const e = parsed.data;
// Off by default in development and tests for easier testing. On by default in production, so a forgotten
// setting cannot open sign-up to unverified phone numbers; opt out there only with an explicit REQUIRE_OTP=false.
const requireOtp = e.REQUIRE_OTP ?? e.NODE_ENV === 'production';
if (e.NODE_ENV === 'production' && e.REQUIRE_OTP === false) {
  console.warn('REQUIRE_OTP=false in production: anyone can register without verifying a phone number or email.');
}
if (e.NODE_ENV === 'production' && requireOtp && !e.OTP_WEBHOOK_URL) {
  console.error('OTP_WEBHOOK_URL is required in production when REQUIRE_OTP=true (it delivers SMS/email codes).');
  process.exit(1);
}
if (e.NODE_ENV === 'production' && [e.JWT_ACCESS_SECRET, e.OTP_SECRET].some((s) => s.startsWith('change-me'))) {
  console.error('Replace the example secrets before running in production.');
  process.exit(1);
}

if (e.NODE_ENV === 'production' && !(e.CLOUDINARY_CLOUD_NAME && e.CLOUDINARY_API_KEY && e.CLOUDINARY_API_SECRET)) {
  console.warn('Cloudinary is not configured: uploads are stored on local disk and are lost if the disk is not persistent.');
}

/**
 * Supports exact origins and safe subdomain wildcards like `https://*.vercel.app`.
 * Bare `*` is ignored because credentialed CORS must never allow arbitrary origins.
 */
export function parseCorsOrigin(raw: string): string | RegExp | null {
  const cleaned = raw.trim().replace(/\/+$/, '');
  if (!cleaned || cleaned === '*') return null;
  if (cleaned.includes('*')) {
    const escaped = cleaned.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]+');
    return new RegExp(`^${escaped}$`);
  }
  return cleaned;
}

const rawCorsOrigins = e.CORS_ORIGINS.split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const corsOrigins = rawCorsOrigins.map(parseCorsOrigin).filter((o): o is string | RegExp => o !== null);

const apiHost = new URL(e.PUBLIC_BASE_URL).hostname;
const hasCrossSiteOrigin = rawCorsOrigins.some((origin) => {
  if (origin.includes('*')) return true;
  try {
    return new URL(origin).hostname !== apiHost;
  } catch {
    return true;
  }
});

const cookieSecure = e.COOKIE_SECURE ?? e.NODE_ENV === 'production';
const cookieSameSite = e.COOKIE_SAMESITE ?? (cookieSecure && hasCrossSiteOrigin ? 'none' : 'lax');
if (cookieSameSite === 'none' && !cookieSecure) {
  console.error('COOKIE_SAMESITE=none requires COOKIE_SECURE=true (browsers reject it otherwise).');
  process.exit(1);
}

export const env = {
  ...e,
  COOKIE_SAMESITE: cookieSameSite,
  REQUIRE_OTP: requireOtp,
  isTest: e.NODE_ENV === 'test',
  cookieSecure,
  uploadDir: path.resolve(e.UPLOAD_DIR),
  corsOrigins,
  cloudinary:
    e.CLOUDINARY_CLOUD_NAME && e.CLOUDINARY_API_KEY && e.CLOUDINARY_API_SECRET
      ? {
          cloudName: e.CLOUDINARY_CLOUD_NAME,
          apiKey: e.CLOUDINARY_API_KEY,
          apiSecret: e.CLOUDINARY_API_SECRET,
        }
      : null,
};
