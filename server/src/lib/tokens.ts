import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { unauthorized } from './errors';

export const signAccess = (userId: string, sessionId: string) =>
  jwt.sign({ sid: sessionId }, env.JWT_ACCESS_SECRET, {
    subject: userId,
    audience: 'access',
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
    algorithm: 'HS256',
  });

export function verifyAccess(token: string) {
  try {
    const p = jwt.verify(token, env.JWT_ACCESS_SECRET, { audience: 'access', algorithms: ['HS256'] }) as jwt.JwtPayload;
    return { userId: p.sub as string, sessionId: p.sid as string };
  } catch {
    throw unauthorized('Invalid or expired token');
  }
}

export const signMedia = (mediaId: string) =>
  jwt.sign({}, env.JWT_ACCESS_SECRET, { subject: mediaId, audience: 'media', expiresIn: 300, algorithm: 'HS256' });

export function verifyMedia(token: string, mediaId: string) {
  try {
    jwt.verify(token, env.JWT_ACCESS_SECRET, { audience: 'media', subject: mediaId, algorithms: ['HS256'] });
  } catch {
    throw unauthorized('Link is invalid or expired');
  }
}

export const newRefreshToken = () => randomBytes(32).toString('base64url');
export const sha256 = (v: string | Buffer) => createHash('sha256').update(v).digest('hex');
export const newOtp = () => String(randomInt(0, 1_000_000)).padStart(6, '0');
export const hashOtp = (destination: string, purpose: string, code: string) =>
  createHmac('sha256', env.OTP_SECRET).update(`${destination}:${purpose}:${code}`).digest('hex');
