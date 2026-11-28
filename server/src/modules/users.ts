import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { badRequest, conflict, notFound, unauthorized } from '../lib/errors';
import { idParam, newestFirst, parse } from '../lib/http';
import { latSchema, lngSchema } from '../lib/geo';
import { prisma } from '../lib/prisma';
import { disconnectSession, disconnectUser } from '../lib/realtime';
import { requireAuth } from '../middleware/auth';
import { authLimit } from '../middleware/limits';
import { consumeOtp, destinationOf, destinationShape, hashPassword, issueOtp, passwordSchema, publicUser } from './auth';
import { ownPublicImage } from './media';

export const usersRouter = Router();

usersRouter.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: req.user!.id },
    include: {
      staffMemberships: {
        where: { status: { in: ['INVITED', 'ACTIVE'] } },
        include: { merchant: { select: { id: true, businessName: true, status: true } }, branchAccess: { select: { branchId: true } } },
      },
    },
  });
  res.json({ ...publicUser(user), memberships: user.staffMemberships });
});

usersRouter.patch('/me', requireAuth, async (req, res) => {
  const body = parse(
    z.object({
      displayName: z.string().trim().min(1).max(120).optional(),
      locale: z.enum(['KM', 'EN', 'ZH']).optional(),
      preferredCurrency: z.enum(['USD', 'KHR']).optional(),
      avatarMediaId: z.uuid().nullable().optional(),
    }),
    req.body,
  );
  const { avatarMediaId, ...data } = body;
  const avatarUrl =
    avatarMediaId === undefined ? undefined : avatarMediaId === null ? null : (await ownPublicImage(req.user!.id, avatarMediaId)).url;
  const user = await prisma.user.update({ where: { id: req.user!.id }, data: { ...data, avatarUrl } });
  res.json(publicUser(user));
});

usersRouter.post('/me/password', requireAuth, authLimit, async (req, res) => {
  const body = parse(z.object({ currentPassword: z.string().max(72).optional(), newPassword: passwordSchema }), req.body);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  if (user.passwordHash && !(await bcrypt.compare(body.currentPassword ?? '', user.passwordHash))) {
    throw unauthorized('Current password is wrong');
  }
  const others = await prisma.session.findMany({
    where: { userId: user.id, revokedAt: null, id: { not: req.user!.sessionId } },
    select: { id: true },
  });
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(body.newPassword) } }),
    prisma.session.updateMany({
      where: { userId: user.id, revokedAt: null, id: { not: req.user!.sessionId } },
      data: { revokedAt: new Date() },
    }),
  ]);
  others.forEach((s) => disconnectSession(s.id));
  res.status(204).end();
});

usersRouter.get('/me/sessions', requireAuth, async (req, res) => {
  const rows = await prisma.session.findMany({
    where: { userId: req.user!.id, revokedAt: null, expiresAt: { gt: new Date() } },
    select: { id: true, userAgent: true, ipAddress: true, createdAt: true, expiresAt: true },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });
  res.json({ data: rows.map((s) => ({ ...s, isCurrent: s.id === req.user!.sessionId })) });
});

usersRouter.post('/me/sessions/revoke-others', requireAuth, async (req, res) => {
  const others = await prisma.session.findMany({
    where: { userId: req.user!.id, revokedAt: null, id: { not: req.user!.sessionId } },
    select: { id: true },
  });
  await prisma.session.updateMany({
    where: { userId: req.user!.id, revokedAt: null, id: { not: req.user!.sessionId } },
    data: { revokedAt: new Date() },
  });
  others.forEach((s) => disconnectSession(s.id));
  res.status(204).end();
});

usersRouter.delete('/me/sessions/:id', requireAuth, async (req, res) => {
  const id = idParam(req);
  const { count } = await prisma.session.updateMany({
    where: { id, userId: req.user!.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (!count) throw notFound('Session');
  disconnectSession(id);
  res.status(204).end();
});

/** Add or change phone/email, proven by a code sent to the new address. */
usersRouter.post('/me/contact/request', requireAuth, authLimit, async (req, res) => {
  const { field, value } = destinationOf(parse(z.object(destinationShape), req.body));
  const taken = await prisma.user.findFirst({ where: { [field]: value, id: { not: req.user!.id } } });
  await issueOtp(value, 'VERIFY_CONTACT', req.user!.id, !taken);
  res.status(202).json({ message: 'If this request is valid, a code has been sent' });
});

usersRouter.post('/me/contact/verify', requireAuth, authLimit, async (req, res) => {
  const body = parse(z.object({ ...destinationShape, code: z.string().length(6) }), req.body);
  const { field, value } = destinationOf(body);
  await consumeOtp(value, 'VERIFY_CONTACT', body.code, req.user!.id);
  const taken = await prisma.user.findFirst({ where: { [field]: value, id: { not: req.user!.id } } });
  if (taken) throw conflict(`This ${field} is already used by another account`);
  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data: { [field]: value, [`${field}VerifiedAt`]: new Date() },
  });
  res.json(publicUser(user));
});

/** Soft delete: personal data is removed, reviews and chats stay under an anonymous name. */
usersRouter.delete('/me', requireAuth, async (req, res) => {
  const id = req.user!.id;
  if (await prisma.merchantAccount.count({ where: { ownerId: id, deletedAt: null } })) {
    throw conflict('Close your business accounts before deleting your account');
  }
  await prisma.$transaction([
    prisma.user.update({
      where: { id },
      data: {
        status: 'DELETED',
        deletedAt: new Date(),
        displayName: 'Deleted user',
        phone: null,
        email: null,
        passwordHash: null,
        avatarUrl: null,
        phoneVerifiedAt: null,
        emailVerifiedAt: null,
      },
    }),
    prisma.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } }),
    prisma.session.updateMany({ where: { userId: id }, data: { ipAddress: null, userAgent: null } }),
    prisma.otpChallenge.deleteMany({ where: { userId: id } }),
    prisma.authIdentity.deleteMany({ where: { userId: id } }),
    prisma.deviceToken.deleteMany({ where: { userId: id } }),
    prisma.stockAlert.deleteMany({ where: { userId: id } }),
    prisma.savedLocation.deleteMany({ where: { userId: id } }),
    prisma.notification.deleteMany({ where: { userId: id } }),
    prisma.merchantStaff.updateMany({ where: { userId: id }, data: { status: 'REVOKED', revokedAt: new Date() } }),
    prisma.searchLog.updateMany({ where: { userId: id }, data: { userId: null, latitude: null, longitude: null } }),
    prisma.listingView.updateMany({ where: { userId: id }, data: { userId: null, latitude: null, longitude: null } }),
    prisma.priceVote.updateMany({ where: { userId: id }, data: { latitude: null, longitude: null } }),
  ]);
  disconnectUser(id);
  res.status(204).end();
});

// Saved locations
const locationShape = {
  label: z.string().trim().min(1).max(60),
  latitude: latSchema,
  longitude: lngSchema,
  address: z.string().max(300).nullable().optional(),
  isDefault: z.boolean().optional(),
};

usersRouter.get('/me/locations', requireAuth, async (req, res) => {
  res.json({ data: await prisma.savedLocation.findMany({ where: { userId: req.user!.id }, orderBy: newestFirst }) });
});

usersRouter.post('/me/locations', requireAuth, async (req, res) => {
  const body = parse(z.object(locationShape), req.body);
  const userId = req.user!.id;
  if ((await prisma.savedLocation.count({ where: { userId } })) >= 20) throw badRequest('You can save up to 20 places');
  const row = await prisma.$transaction(async (tx) => {
    if (body.isDefault) await tx.savedLocation.updateMany({ where: { userId }, data: { isDefault: false } });
    return tx.savedLocation.create({ data: { ...body, userId } });
  });
  res.status(201).json(row);
});

usersRouter.patch('/me/locations/:id', requireAuth, async (req, res) => {
  const id = idParam(req);
  const userId = req.user!.id;
  const body = parse(z.object(locationShape).partial(), req.body);
  const row = await prisma.$transaction(async (tx) => {
    if (!(await tx.savedLocation.findFirst({ where: { id, userId } }))) throw notFound('Location');
    if (body.isDefault) await tx.savedLocation.updateMany({ where: { userId }, data: { isDefault: false } });
    return tx.savedLocation.update({ where: { id }, data: body });
  });
  res.json(row);
});

usersRouter.delete('/me/locations/:id', requireAuth, async (req, res) => {
  const { count } = await prisma.savedLocation.deleteMany({ where: { id: idParam(req), userId: req.user!.id } });
  if (!count) throw notFound('Location');
  res.status(204).end();
});

// Push tokens
usersRouter.post('/me/devices', requireAuth, async (req, res) => {
  const body = parse(
    z.object({
      token: z.string().min(10).max(4096),
      platform: z.enum(['IOS', 'ANDROID', 'WEB']),
      provider: z.enum(['FCM', 'APNS', 'WEB_PUSH']).optional(),
      appVersion: z.string().max(30).optional(),
    }),
    req.body,
  );
  const data = { ...body, userId: req.user!.id, revokedAt: null, lastSeenAt: new Date() };
  const row = await prisma.deviceToken.upsert({ where: { token: body.token }, create: data, update: data });
  res.status(201).json({ id: row.id });
});

usersRouter.delete('/me/devices', requireAuth, async (req, res) => {
  const { token } = parse(z.object({ token: z.string() }), req.body);
  await prisma.deviceToken.updateMany({ where: { token, userId: req.user!.id }, data: { revokedAt: new Date() } });
  res.status(204).end();
});
