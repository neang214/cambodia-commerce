import { Router, type CookieOptions, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { OtpPurpose, User } from '@prisma/client';
import { env } from '../config/env';
import { AppError, badRequest, conflict, forbidden, tooMany, unauthorized } from '../lib/errors';
import { emailSchema, parse, phoneSchema } from '../lib/http';
import { prisma } from '../lib/prisma';
import { sendOtp } from '../lib/providers';
import { disconnectSession, disconnectUser } from '../lib/realtime';
import { hashOtp, newOtp, newRefreshToken, sha256, signAccess } from '../lib/tokens';
import { requireAuth } from '../middleware/auth';
import { authLimit } from '../middleware/limits';

export const authRouter = Router();

export const destinationShape = { phone: phoneSchema.optional(), email: emailSchema.optional() };
export function destinationOf(b: { phone?: string; email?: string }) {
  if (!!b.phone === !!b.email) throw badRequest('Send either phone or email');
  return b.phone ? { field: 'phone' as const, value: b.phone } : { field: 'email' as const, value: b.email! };
}
export const passwordSchema = z.string().min(8).max(72);
export const hashPassword = (p: string) => bcrypt.hash(p, env.isTest ? 4 : 12);
// Compared against when the account does not exist, so timing does not reveal it.
const dummyHash = bcrypt.hashSync('not-a-real-password', env.isTest ? 4 : 12);

export const publicUser = (u: User) => ({
  id: u.id,
  phone: u.phone,
  email: u.email,
  displayName: u.displayName,
  avatarUrl: u.avatarUrl,
  role: u.role,
  locale: u.locale,
  preferredCurrency: u.preferredCurrency,
  phoneVerified: !!u.phoneVerifiedAt,
  emailVerified: !!u.emailVerifiedAt,
  createdAt: u.createdAt,
});

/** Creates and sends a code. Throttled per destination. */
export async function issueOtp(destination: string, purpose: OtpPurpose, userId?: string, deliver = true) {
  const recent = await prisma.otpChallenge.findMany({
    where: { destination, createdAt: { gt: new Date(Date.now() - 3600_000) } },
    orderBy: { createdAt: 'desc' },
  });
  if (!env.isTest && recent[0] && Date.now() - recent[0].createdAt.getTime() < 60_000) {
    throw tooMany('Wait one minute before asking for another code');
  }
  if (recent.length >= 5) throw tooMany('Too many codes requested. Try again in an hour');
  const code = newOtp();
  // Only the newest code is valid.
  await prisma.otpChallenge.updateMany({ where: { destination, purpose, consumedAt: null }, data: { consumedAt: new Date() } });
  await prisma.otpChallenge.create({
    data: { destination, purpose, userId, codeHash: hashOtp(destination, purpose, code), expiresAt: new Date(Date.now() + 5 * 60_000) },
  });
  // When there is no matching account we still record the request, but send nothing.
  if (deliver) await sendOtp(destination, code);
}

export async function consumeOtp(destination: string, purpose: OtpPurpose, code: string, userId?: string) {
  const invalid = () => badRequest('The code is wrong or has expired');
  const challenge = await prisma.otpChallenge.findFirst({
    where: { destination, purpose, consumedAt: null, expiresAt: { gt: new Date() }, ...(userId ? { userId } : {}) },
    orderBy: { createdAt: 'desc' },
  });
  if (!challenge) throw invalid();
  // Count the attempt atomically before comparing, so parallel guesses cannot exceed the limit.
  const counted = await prisma.otpChallenge.updateMany({
    where: { id: challenge.id, attempts: { lt: 5 }, consumedAt: null },
    data: { attempts: { increment: 1 } },
  });
  if (!counted.count || challenge.codeHash !== hashOtp(destination, purpose, code)) throw invalid();
  const used = await prisma.otpChallenge.updateMany({
    where: { id: challenge.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (!used.count) throw invalid();
}

/**
 * Browser clients send `X-Client: web`. They receive the refresh token only as an httpOnly
 * cookie, so page scripts (and any XSS) can never read it. The custom header also forces a
 * CORS preflight, which stops other sites from triggering a cookie refresh (CSRF).
 * Native apps omit the header and keep receiving the token in the JSON body.
 */
export const REFRESH_COOKIE = 'cc_rt';
const isWeb = (req: Request) => req.get('x-client') === 'web';
const refreshCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: env.COOKIE_SAMESITE,
  path: '/api/v1/auth',
  ...(env.COOKIE_SAMESITE === 'none' && env.cookieSecure ? { partitioned: true } : {}),
});
const clearRefreshCookie = (res: Response) => res.clearCookie(REFRESH_COOKIE, refreshCookieOptions());

async function respondWithSession(req: Request, res: Response, user: User, status = 200) {
  const session = await startSession(req, user);
  if (isWeb(req)) {
    res.cookie(REFRESH_COOKIE, session.refreshToken, {
      ...refreshCookieOptions(),
      maxAge: env.REFRESH_TOKEN_DAYS * 86_400_000,
    });
  }
  res.status(status).json(session);
}

async function startSession(req: Request, user: User) {
  if (user.status !== 'ACTIVE') throw forbidden('This account is not active');
  const refreshToken = newRefreshToken();
  const session = await prisma.session.create({
    data: {
      userId: user.id,
      refreshTokenHash: sha256(refreshToken),
      userAgent: req.headers['user-agent']?.slice(0, 300),
      ipAddress: req.ip,
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 86_400_000),
    },
  });
  await prisma.user.update({ where: { id: user.id }, data: { lastSeenAt: new Date() } });
  return { user: publicUser(user), accessToken: signAccess(user.id, session.id), refreshToken, expiresIn: env.ACCESS_TOKEN_TTL_SECONDS };
}

authRouter.get('/auth/config', (_req, res) => {
  res.json({ requireOtp: env.REQUIRE_OTP });
});

authRouter.post('/auth/otp/request', authLimit, async (req, res) => {
  const body = parse(z.object({ ...destinationShape, purpose: z.enum(['SIGN_UP', 'SIGN_IN', 'RESET_PASSWORD']) }), req.body);
  const { field, value } = destinationOf(body);
  const user = await prisma.user.findFirst({ where: { [field]: value } });
  const deliver = body.purpose === 'SIGN_UP' ? !user : user?.status === 'ACTIVE';
  await issueOtp(value, body.purpose, user?.id, deliver);
  res.status(202).json({ message: 'If this request is valid, a code has been sent' });
});

authRouter.post('/auth/register', authLimit, async (req, res) => {
  const body = parse(
    z.object({
      ...destinationShape,
      code: z.string().length(6).optional(),
      displayName: z.string().trim().min(1).max(120),
      password: passwordSchema.optional(),
      locale: z.enum(['KM', 'EN', 'ZH']).optional(),
    }),
    req.body,
  );
  const { field, value } = destinationOf(body);
  if (env.REQUIRE_OTP || body.code !== undefined) {
    if (!body.code) throw badRequest('Verification code is required');
    await consumeOtp(value, 'SIGN_UP', body.code);
  } else if (!body.password) {
    throw badRequest('Password is required when registering without a verification code');
  }
  if (await prisma.user.findFirst({ where: { [field]: value } })) throw conflict('Account already exists');
  const user = await prisma.user.create({
    data: {
      [field]: value,
      [`${field}VerifiedAt`]: body.code ? new Date() : null,
      displayName: body.displayName,
      locale: body.locale,
      passwordHash: body.password ? await hashPassword(body.password) : null,
    },
  });
  await respondWithSession(req, res, user, 201);
});

authRouter.post('/auth/login/otp', authLimit, async (req, res) => {
  const body = parse(z.object({ ...destinationShape, code: z.string().length(6) }), req.body);
  const { field, value } = destinationOf(body);
  await consumeOtp(value, 'SIGN_IN', body.code);
  const user = await prisma.user.findFirst({ where: { [field]: value } });
  if (!user) throw unauthorized();
  if (!user[`${field}VerifiedAt`]) {
    // First-time OTP verification on a previously unverified account: clear any pre-set password
    // and revoke all existing sessions so a stranger who pre-registered this contact loses access.
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { [`${field}VerifiedAt`]: new Date(), passwordHash: null } }),
      prisma.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    disconnectUser(user.id);
  }
  await respondWithSession(req, res, user);
});

authRouter.post('/auth/login', authLimit, async (req, res) => {
  const body = parse(z.object({ ...destinationShape, password: z.string().max(72) }), req.body);
  const { field, value } = destinationOf(body);
  const user = await prisma.user.findFirst({ where: { [field]: value } });
  const ok = await bcrypt.compare(body.password, user?.passwordHash ?? dummyHash);
  if (!user?.passwordHash || !ok) throw new AppError(401, 'BAD_CREDENTIALS', 'Wrong phone, email or password');
  await respondWithSession(req, res, user);
});

authRouter.post('/auth/password/reset', authLimit, async (req, res) => {
  const body = parse(z.object({ ...destinationShape, code: z.string().length(6), password: passwordSchema }), req.body);
  const { field, value } = destinationOf(body);
  await consumeOtp(value, 'RESET_PASSWORD', body.code);
  const user = await prisma.user.findFirst({ where: { [field]: value, status: 'ACTIVE' } });
  if (!user) throw unauthorized();
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(body.password) } }),
    prisma.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  disconnectUser(user.id);
  res.status(204).end();
});

/** Refresh tokens are single use. Reusing an old one signs the account out everywhere. */
authRouter.post('/auth/refresh', async (req, res) => {
  const fromBody = parse(z.object({ refreshToken: z.string().min(20).max(200).optional() }), req.body ?? {}).refreshToken;
  const fromCookie = isWeb(req) ? (req.cookies?.[REFRESH_COOKIE] as string | undefined) : undefined;
  const refreshToken = fromBody ?? fromCookie;
  if (!refreshToken) throw unauthorized('Missing refresh token');
  const session = await prisma.session.findUnique({ where: { refreshTokenHash: sha256(refreshToken) }, include: { user: true } });
  if (!session || session.expiresAt < new Date()) {
    if (fromCookie) clearRefreshCookie(res);
    throw unauthorized('Invalid refresh token');
  }
  const claimed = await prisma.session.updateMany({ where: { id: session.id, revokedAt: null }, data: { revokedAt: new Date() } });
  if (!claimed.count) {
    await prisma.session.updateMany({ where: { userId: session.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    disconnectUser(session.userId);
    if (fromCookie) clearRefreshCookie(res);
    throw unauthorized('Refresh token was already used. Sign in again');
  }
  disconnectSession(session.id);
  await respondWithSession(req, res, session.user);
});

authRouter.post('/auth/logout', requireAuth, async (req, res) => {
  const { deviceToken } = parse(z.object({ deviceToken: z.string().optional() }), req.body);
  await prisma.session.updateMany({ where: { id: req.user!.sessionId }, data: { revokedAt: new Date() } });
  if (deviceToken) {
    await prisma.deviceToken.updateMany({ where: { token: deviceToken, userId: req.user!.id }, data: { revokedAt: new Date() } });
  }
  disconnectSession(req.user!.sessionId);
  clearRefreshCookie(res);
  res.status(204).end();
});
