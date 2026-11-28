import type { NotificationType, Prisma } from '@prisma/client';
import { logger } from './logger';
import { prisma } from './prisma';
import { emitToUsers } from './realtime';

export type NewNotification = {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data?: Prisma.InputJsonValue;
  dedupeKey?: string;
};

/** Never throws: a failed notification must not fail the action that caused it. */
export async function notify(items: NewNotification[]) {
  for (const n of items) {
    try {
      const created = await prisma.notification.createMany({ data: [n], skipDuplicates: true });
      if (created.count) emitToUsers([n.userId], 'notification:new', n);
    } catch (err) {
      logger.error({ err }, 'notification failed');
    }
  }
}
