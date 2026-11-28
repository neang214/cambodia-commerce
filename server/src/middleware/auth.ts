import type { RequestHandler } from 'express';
import type { UserRole } from '@prisma/client';
import { forbidden, unauthorized } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { verifyAccess } from '../lib/tokens';

export type AuthUser = { id: string; role: UserRole; sessionId: string };

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/** Checks the database each time, so logout, bans and role changes apply immediately. */
export async function authenticate(token: string): Promise<AuthUser> {
  const { userId, sessionId } = verifyAccess(token);
  const session = await prisma.session.findFirst({
    where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: new Date() } },
    select: { user: { select: { id: true, role: true, status: true } } },
  });
  if (!session) throw unauthorized('Session has ended');
  if (session.user.status !== 'ACTIVE') throw forbidden('This account is not active');
  return { id: session.user.id, role: session.user.role, sessionId };
}

const bearer = (header?: string) => (header?.startsWith('Bearer ') ? header.slice(7) : null);

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = bearer(req.headers.authorization);
  if (!token) throw unauthorized();
  req.user = await authenticate(token);
  next();
};

/** Public routes: attach the user when a valid token is present, otherwise continue as a guest. */
export const optionalAuth: RequestHandler = async (req, _res, next) => {
  const token = bearer(req.headers.authorization);
  if (token) req.user = await authenticate(token).catch(() => undefined);
  next();
};

export const requireRole =
  (...roles: UserRole[]): RequestHandler =>
  async (req, _res, next) => {
    const token = bearer(req.headers.authorization);
    if (!token) throw unauthorized();
    req.user = await authenticate(token);
    if (!roles.includes(req.user.role)) throw forbidden();
    next();
  };
export const requireModerator = requireRole('MODERATOR', 'ADMIN');
export const requireAdmin = requireRole('ADMIN');
