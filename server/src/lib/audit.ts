import type { Request } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma, type Db } from './prisma';

export async function audit(
  req: Request,
  action: string,
  entityType: string,
  entityId: string,
  change: { before?: Prisma.InputJsonValue; after?: Prisma.InputJsonValue } = {},
  db: Db = prisma,
) {
  await db.auditLog.create({
    data: { actorId: req.user?.id, action, entityType, entityId, ipAddress: req.ip, ...change },
  });
}
