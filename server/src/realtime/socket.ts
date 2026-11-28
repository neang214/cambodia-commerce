import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { z } from 'zod';
import { env } from '../config/env';
import { parse } from '../lib/http';
import { logger } from '../lib/logger';
import { setIo } from '../lib/realtime';
import { authenticate } from '../middleware/auth';
import { toAppError } from '../middleware/error';
import { throttle } from '../middleware/limits';
import { redis } from '../lib/redis';
import { createAdapter } from '@socket.io/redis-adapter';
import * as chat from '../modules/chat.service';

/**
 * Events are sent to each participant's personal channel, so access is decided
 * at send time and revoked staff stop receiving immediately.
 *
 * Client -> server (each takes a payload and an acknowledgement callback):
 *   message:send, message:edit, message:delete, message:read, message:delivered,
 *   reaction:set, reaction:remove, typing
 * Server -> client:
 *   message:new, message:updated, message:read, message:delivered, room:updated,
 *   typing, notification:new
 */
export function attachSocket(server: HttpServer) {
  const io = new Server(server, { cors: { origin: env.corsOrigins }, maxHttpBufferSize: 64 * 1024 });
  // With Redis, events reach sockets connected to any API instance.
  if (redis) io.adapter(createAdapter(redis.duplicate(), redis.duplicate()));

  io.use(async (socket, next) => {
    try {
      const token = String(socket.handshake.auth?.token ?? '');
      socket.data.user = await authenticate(token);
      socket.data.token = token;
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const { id: userId, sessionId } = socket.data.user;
    void socket.join([`user:${userId}`, `session:${sessionId}`]);

    // Disconnect when the access token expires; the client reconnects with a new one.
    const payload = JSON.parse(Buffer.from(socket.data.token.split('.')[1], 'base64url').toString()) as { exp: number };
    const expiry = setTimeout(() => socket.disconnect(true), Math.max(0, payload.exp * 1000 - Date.now()));
    socket.on('disconnect', () => clearTimeout(expiry));

    const on = <T extends z.ZodType>(event: string, schema: T, handler: (input: z.infer<T>) => Promise<unknown>) => {
      socket.on(event, async (raw: unknown, ack?: unknown) => {
        const reply = typeof ack === 'function' ? (ack as (r: unknown) => void) : () => {};
        try {
          await throttle(`socket:${userId}`, 120, 10_000);
          await authenticate(socket.data.token); // logout and bans apply at once
          reply({ ok: true, data: await handler(parse(schema, raw)) });
        } catch (err) {
          const e = toAppError(err);
          if (e.status >= 500) logger.error({ err, event }, 'socket event failed');
          reply({ ok: false, error: { code: e.code, message: e.message, details: e.details } });
        }
      });
    };

    const room = z.uuid();
    on('message:send', chat.sendSchema.extend({ roomId: room }), ({ roomId, ...m }) => chat.sendMessage(userId, roomId, m));
    on('message:edit', z.object({ messageId: z.uuid(), body: z.string().trim().min(1).max(4000) }), (i) =>
      chat.editMessage(userId, i.messageId, i.body),
    );
    on('message:delete', z.object({ messageId: z.uuid() }), (i) => chat.deleteMessage(userId, i.messageId));
    on('message:read', z.object({ roomId: room, upToId: z.uuid().optional() }), (i) => chat.markRead(userId, i.roomId, i.upToId));
    on('message:delivered', z.object({ roomId: room, messageIds: z.array(z.uuid()).min(1).max(100) }), (i) =>
      chat.markDelivered(userId, i.roomId, i.messageIds),
    );
    on('reaction:set', z.object({ messageId: z.uuid(), emoji: chat.emojiSchema }), (i) => chat.react(userId, i.messageId, i.emoji, true));
    on('reaction:remove', z.object({ messageId: z.uuid(), emoji: chat.emojiSchema }), (i) =>
      chat.react(userId, i.messageId, i.emoji, false),
    );
    on('typing', z.object({ roomId: room, isTyping: z.boolean() }), (i) => chat.typing(userId, i.roomId, i.isTyping));
  });

  setIo(io);
  return io;
}
