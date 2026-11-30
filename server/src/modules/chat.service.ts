import { z } from 'zod';
import { Prisma, type ChatRoom, type SenderSide } from '@prisma/client';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors';
import { cursorArgs, newestFirst, pageResult } from '../lib/http';
import { branchUserIds, getMembership, publicBranchWhere, publicListingWhere, userBranchIds } from '../lib/access';
import { prisma } from '../lib/prisma';
import { notify } from '../lib/notify';
import { emitToUsers, isOnline } from '../lib/realtime';
import { throttle } from '../middleware/limits';
import { ownMedia } from './media';

export const sendSchema = z.object({
  clientMessageId: z.uuid(),
  type: z.enum(['TEXT', 'IMAGE', 'RECEIPT', 'LISTING_CARD']).default('TEXT'),
  body: z.string().trim().max(4000).optional(),
  listingId: z.uuid().optional(),
  mediaIds: z.array(z.uuid()).max(6).default([]),
  replyToId: z.uuid().optional(),
});
export const emojiSchema = z
  .string()
  .min(1)
  .max(16)
  .regex(/^[^\s<>&]+$/);

const messageInclude = {
  attachments: {
    orderBy: { sortOrder: 'asc' as const },
    select: { mediaId: true, kind: true, media: { select: { mimeType: true, width: true, height: true } } },
  },
  reactions: { select: { userId: true, emoji: true } },
  replyTo: { select: { id: true, body: true, senderSide: true, type: true, deletedAt: true } },
};
type FullMessage = Prisma.MessageGetPayload<{ include: typeof messageInclude }>;

/** Deleted messages keep their row for moderation, but their content is never sent out. */
export function serialize(m: FullMessage) {
  const replyTo = m.replyTo && (m.replyTo.deletedAt ? { ...m.replyTo, body: null } : m.replyTo);
  if (!m.deletedAt) return { ...m, replyTo };
  return { ...m, replyTo, body: null, listingId: null, listingSnapshot: null, attachments: [], reactions: [] };
}

/** Which side of the room the user is on. Staff access is checked live on every call. */
export async function roomAccess(roomId: string, userId: string) {
  const room = await prisma.chatRoom.findUnique({ where: { id: roomId } });
  if (!room) throw notFound('Chat');
  if (room.buyerId === userId) return { room, side: 'BUYER' as SenderSide };
  if ((await branchUserIds(room.branchId, 'REPLY_CHAT')).includes(userId)) return { room, side: 'MERCHANT' as SenderSide };
  throw notFound('Chat'); // do not reveal that the room exists
}

/** Hides the other side's mute switch. */
function forSide(room: ChatRoom, side: SenderSide) {
  const { buyerMuted, merchantMuted, ...shared } = room;
  return side === 'BUYER' ? { ...shared, buyerMuted } : { ...shared, merchantMuted };
}

async function participants(room: ChatRoom) {
  const staff = await branchUserIds(room.branchId, 'REPLY_CHAT');
  return { buyer: room.buyerId, staff, all: [...new Set([room.buyerId, ...staff])] };
}

export async function openRoom(userId: string, branchId: string) {
  const branch = await prisma.shopBranch.findFirst({ where: { id: branchId, ...publicBranchWhere } });
  if (!branch) throw notFound('Branch');
  if (await getMembership(userId, branch.merchantId)) throw badRequest('You cannot start a chat with your own shop');
  const room = await prisma.chatRoom.upsert({
    where: { buyerId_branchId: { buyerId: userId, branchId } },
    create: { buyerId: userId, branchId },
    update: {},
  });
  return forSide(room, 'BUYER');
}

export async function listRooms(
  userId: string,
  opts: { branchId?: string; scope?: 'buying' | 'shop' | 'all'; cursor?: string; limit: number },
) {
  if (opts.branchId && !(await branchUserIds(opts.branchId, 'REPLY_CHAT')).includes(userId)) throw forbidden();

  let where: Prisma.ChatRoomWhereInput;
  if (opts.branchId) {
    where = { branchId: opts.branchId, lastMessageAt: { not: null } };
  } else if (opts.scope === 'all' || opts.scope === 'shop') {
    const shopBranchIds = await userBranchIds(userId, 'REPLY_CHAT');
    if (opts.scope === 'shop') {
      where = shopBranchIds.length ? { branchId: { in: shopBranchIds }, lastMessageAt: { not: null } } : { id: { in: [] } };
    } else {
      where = shopBranchIds.length
        ? { OR: [{ buyerId: userId }, { branchId: { in: shopBranchIds }, lastMessageAt: { not: null } }] }
        : { buyerId: userId };
    }
  } else {
    where = { buyerId: userId };
  }

  const rows = await prisma.chatRoom.findMany({
    where,
    include: {
      buyer: { select: { id: true, displayName: true, avatarUrl: true } },
      branch: { select: { id: true, name: true, nameKm: true, slug: true, merchant: { select: { logoUrl: true } } } },
    },
    orderBy: [{ lastMessageAt: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }],
    ...cursorArgs(opts),
  });
  const page = pageResult(rows, opts.limit);
  return {
    ...page,
    data: page.data.map(({ buyer, branch, ...room }) => {
      const side: SenderSide = opts.branchId ? 'MERCHANT' : room.buyerId === userId ? 'BUYER' : 'MERCHANT';
      return { ...forSide(room, side), viewerSide: side, buyer, branch };
    }),
  };
}

export async function listMessages(userId: string, roomId: string, page: { cursor?: string; limit: number }) {
  await roomAccess(roomId, userId);
  const rows = await prisma.message.findMany({ where: { roomId }, include: messageInclude, orderBy: newestFirst, ...cursorArgs(page) });
  const result = pageResult(rows, page.limit);
  return { ...result, data: result.data.map(serialize) };
}

const preview = (type: string, body?: string) =>
  body ? body.slice(0, 200) : type === 'IMAGE' ? 'Photo' : type === 'RECEIPT' ? 'Receipt' : 'Product';

export async function sendMessage(userId: string, roomId: string, input: z.infer<typeof sendSchema>) {
  const { room, side } = await roomAccess(roomId, userId);
  const key = { roomId_clientMessageId: { roomId, clientMessageId: input.clientMessageId } };
  // A retry of a message that was already saved returns the saved copy.
  const replay = async () => {
    const found = await prisma.message.findUnique({ where: key, include: messageInclude });
    if (found && found.senderId !== userId) throw conflict('clientMessageId is already used');
    return found && serialize(found);
  };
  const earlier = await replay();
  if (earlier) return earlier;

  await throttle(`chat:${userId}`, 30, 10_000);
  if (room.buyerBlocked || room.merchantBlocked) throw forbidden('This chat is blocked');
  if (side === 'BUYER' && !(await prisma.shopBranch.findFirst({ where: { id: room.branchId, ...publicBranchWhere } }))) {
    throw forbidden('This shop is not available');
  }

  if (input.type === 'TEXT' && !input.body) throw badRequest('Message is empty');
  const needsFiles = input.type === 'IMAGE' || input.type === 'RECEIPT';
  if (needsFiles !== input.mediaIds.length > 0) throw badRequest(needsFiles ? 'Attach at least one file' : 'This type cannot carry files');
  if ((input.type === 'LISTING_CARD') !== !!input.listingId) throw badRequest('Only product cards take a listingId');
  const files = await ownMedia(userId, input.mediaIds, 'PRIVATE', input.type === 'IMAGE');

  let listingSnapshot: Prisma.InputJsonValue | undefined;
  if (input.listingId) {
    const l = await prisma.branchListing.findFirst({
      where: { id: input.listingId, ...publicListingWhere },
      include: { product: { include: { media: { orderBy: { isPrimary: 'desc' }, take: 1, include: { media: true } } } }, branch: true },
    });
    if (!l) throw notFound('Listing');
    listingSnapshot = {
      productId: l.productId,
      nameEn: l.product.nameEn,
      nameKm: l.product.nameKm,
      branchName: l.branch.name,
      imageUrl: l.product.media[0]?.media.url ?? null,
      priceUsd: l.priceUsd.toFixed(2),
      priceKhr: l.priceKhr,
      originalCurrency: l.originalCurrency,
    };
  }
  if (input.replyToId && !(await prisma.message.findFirst({ where: { id: input.replyToId, roomId } }))) {
    throw notFound('Replied message');
  }

  let message: FullMessage;
  try {
    message = await prisma.$transaction(async (tx) => {
      // Updating the room first locks it, which keeps unread counts exact.
      await tx.chatRoom.update({
        where: { id: roomId },
        data: {
          lastMessagePreview: preview(input.type, input.body),
          lastMessageType: input.type,
          lastMessageSide: side,
          lastMessageAt: new Date(),
          ...(side === 'BUYER' ? { merchantUnreadCount: { increment: 1 } } : { buyerUnreadCount: { increment: 1 } }),
        },
      });
      const row = await tx.message.create({
        data: {
          roomId,
          senderId: userId,
          senderSide: side,
          type: input.type,
          body: input.body,
          listingId: input.listingId,
          listingSnapshot,
          replyToId: input.replyToId,
          clientMessageId: input.clientMessageId,
        },
      });
      if (files.length) {
        await tx.messageAttachment.createMany({
          data: files.map((f, i) => ({
            messageId: row.id,
            mediaId: f.id,
            sortOrder: i,
            kind: input.type === 'RECEIPT' ? ('RECEIPT' as const) : f.type === 'DOCUMENT' ? ('FILE' as const) : ('IMAGE' as const),
          })),
        });
      }
      return tx.message.findUniqueOrThrow({ where: { id: row.id }, include: messageInclude });
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const saved = await replay();
      if (saved) return saved;
    }
    throw err;
  }

  const out = serialize(message);
  const who = await participants(room);
  emitToUsers(who.all, 'message:new', out);

  const muted = side === 'BUYER' ? room.merchantMuted : room.buyerMuted;
  if (!muted) {
    const recipients = side === 'BUYER' ? who.staff : [who.buyer];
    const online = await Promise.all(recipients.map((id) => isOnline(id)));
    await notify(
      recipients
        .filter((id, i) => id !== userId && !online[i])
        .map((id) => ({
          userId: id,
          type: 'CHAT_MESSAGE' as const,
          title: 'New message',
          body: preview(input.type, input.body).slice(0, 120),
          data: {
            roomId,
            messageId: message.id,
            branchId: room.branchId,
            recipientSide: side === 'BUYER' ? 'MERCHANT' : 'BUYER',
          },
          dedupeKey: `chat:${message.id}:${id}`,
        })),
    );
  }
  return out;
}

/** Marks the other side's messages as read, up to and including `upToId` (or all). */
export async function markRead(userId: string, roomId: string, upToId?: string) {
  const { room, side } = await roomAccess(roomId, userId);
  const upTo = upToId ? await prisma.message.findFirst({ where: { id: upToId, roomId } }) : null;
  if (upToId && !upTo) throw notFound('Message');
  const now = new Date();
  const fromOther = { roomId, senderSide: { not: side }, readAt: null };
  const unread = await prisma.$transaction(async (tx) => {
    // NO KEY UPDATE waits for in-progress sends without blocking foreign-key checks.
    await tx.$queryRaw`SELECT id FROM chat_rooms WHERE id = ${roomId}::uuid FOR NO KEY UPDATE`;
    const window = upTo ? { createdAt: { lte: upTo.createdAt } } : {};
    await tx.message.updateMany({ where: { ...fromOther, ...window, deliveredAt: null }, data: { deliveredAt: now } });
    await tx.message.updateMany({ where: { ...fromOther, ...window }, data: { readAt: now } });
    const left = await tx.message.count({ where: fromOther });
    await tx.chatRoom.update({
      where: { id: roomId },
      data: side === 'BUYER' ? { buyerUnreadCount: left, buyerLastReadAt: now } : { merchantUnreadCount: left, merchantLastReadAt: now },
    });
    return left;
  });
  emitToUsers((await participants(room)).all, 'message:read', { roomId, side, upToId: upToId ?? null, readAt: now });
  return { unread };
}

export async function markDelivered(userId: string, roomId: string, messageIds: string[]) {
  const { room, side } = await roomAccess(roomId, userId);
  const now = new Date();
  const { count } = await prisma.message.updateMany({
    where: { id: { in: messageIds }, roomId, senderSide: { not: side }, deliveredAt: null },
    data: { deliveredAt: now },
  });
  if (count) emitToUsers((await participants(room)).all, 'message:delivered', { roomId, messageIds, deliveredAt: now });
}

async function ownMessage(userId: string, messageId: string) {
  const message = await prisma.message.findUnique({ where: { id: messageId } });
  if (!message) throw notFound('Message');
  const access = await roomAccess(message.roomId, userId);
  if (message.senderId !== userId) throw forbidden('You can only change your own messages');
  if (message.deletedAt) throw conflict('Message was deleted');
  return { message, ...access };
}

async function broadcastUpdate(room: ChatRoom, messageId: string) {
  const full = await prisma.message.findUniqueOrThrow({ where: { id: messageId }, include: messageInclude });
  const out = serialize(full);
  emitToUsers((await participants(room)).all, 'message:updated', out);
  return out;
}

async function refreshPreview(roomId: string, messageId: string, text: string) {
  const latest = await prisma.message.findFirst({ where: { roomId }, orderBy: newestFirst, select: { id: true } });
  if (latest?.id === messageId) await prisma.chatRoom.update({ where: { id: roomId }, data: { lastMessagePreview: text } });
}

export async function editMessage(userId: string, messageId: string, body: string) {
  const { message, room } = await ownMessage(userId, messageId);
  if (room.buyerBlocked || room.merchantBlocked) throw forbidden('This chat is blocked');
  if (message.type !== 'TEXT') throw badRequest('Only text can be edited');
  if (Date.now() - message.createdAt.getTime() > 15 * 60_000) throw forbidden('Messages can be edited for 15 minutes');
  await prisma.message.update({ where: { id: messageId }, data: { body, editedAt: new Date() } });
  await refreshPreview(room.id, messageId, body.slice(0, 200));
  return broadcastUpdate(room, messageId);
}

export async function deleteMessage(userId: string, messageId: string) {
  const { room } = await ownMessage(userId, messageId);
  await prisma.message.update({ where: { id: messageId }, data: { deletedAt: new Date() } });
  await refreshPreview(room.id, messageId, 'Message deleted');
  return broadcastUpdate(room, messageId);
}

export async function react(userId: string, messageId: string, emoji: string, on: boolean) {
  const message = await prisma.message.findUnique({ where: { id: messageId } });
  if (!message || message.deletedAt) throw notFound('Message');
  const { room } = await roomAccess(message.roomId, userId);
  if (on && (room.buyerBlocked || room.merchantBlocked)) throw forbidden('This chat is blocked');
  const key = { messageId, userId, emoji };
  if (on) {
    if ((await prisma.messageReaction.count({ where: { messageId, userId } })) >= 6) throw conflict('Too many reactions');
    await prisma.messageReaction.createMany({ data: [key], skipDuplicates: true });
  } else {
    await prisma.messageReaction.deleteMany({ where: key });
  }
  return broadcastUpdate(room, messageId);
}

/** Each side can only change its own mute and block switches. */
export async function setRoomFlags(userId: string, roomId: string, flags: { muted?: boolean; blocked?: boolean }) {
  const { side } = await roomAccess(roomId, userId);
  const data =
    side === 'BUYER'
      ? { buyerMuted: flags.muted, buyerBlocked: flags.blocked }
      : { merchantMuted: flags.muted, merchantBlocked: flags.blocked };
  const room = await prisma.chatRoom.update({ where: { id: roomId }, data });
  const who = await participants(room);
  emitToUsers([who.buyer], 'room:updated', forSide(room, 'BUYER'));
  emitToUsers(who.staff, 'room:updated', forSide(room, 'MERCHANT'));
  return forSide(room, side);
}

export async function typing(userId: string, roomId: string, isTyping: boolean) {
  const { room, side } = await roomAccess(roomId, userId);
  if (room.buyerBlocked || room.merchantBlocked) return;
  const others = (await participants(room)).all.filter((id) => id !== userId);
  emitToUsers(others, 'typing', { roomId, side, userId, isTyping });
}
