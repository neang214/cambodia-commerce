import { Router } from 'express';
import { z } from 'zod';
import { idParam, pageSchema, pageShape, parse } from '../lib/http';
import { requireAuth } from '../middleware/auth';
import * as chat from './chat.service';

export const chatRouter = Router();

chatRouter.post('/chat/rooms', requireAuth, async (req, res) => {
  const { branchId } = parse(z.object({ branchId: z.uuid() }), req.body);
  res.status(201).json(await chat.openRoom(req.user!.id, branchId));
});

/** Without branchId: my buyer chats (or unified via scope=all). With branchId: that shop inbox. */
chatRouter.get('/chat/rooms', requireAuth, async (req, res) => {
  const q = parse(
    z.object({
      ...pageShape,
      branchId: z.uuid().optional(),
      scope: z.enum(['buying', 'shop', 'all']).optional(),
    }),
    req.query,
  );
  res.json(await chat.listRooms(req.user!.id, q));
});

chatRouter.get('/chat/rooms/:id/messages', requireAuth, async (req, res) => {
  res.json(await chat.listMessages(req.user!.id, idParam(req), parse(pageSchema, req.query)));
});

chatRouter.post('/chat/rooms/:id/messages', requireAuth, async (req, res) => {
  const body = parse(chat.sendSchema, req.body);
  res.status(201).json(await chat.sendMessage(req.user!.id, idParam(req), body));
});

chatRouter.post('/chat/rooms/:id/read', requireAuth, async (req, res) => {
  const { upToId } = parse(z.object({ upToId: z.uuid().optional() }), req.body);
  res.json(await chat.markRead(req.user!.id, idParam(req), upToId));
});

chatRouter.patch('/chat/rooms/:id', requireAuth, async (req, res) => {
  const body = parse(z.object({ muted: z.boolean().optional(), blocked: z.boolean().optional() }), req.body);
  res.json(await chat.setRoomFlags(req.user!.id, idParam(req), body));
});

chatRouter.patch('/chat/messages/:id', requireAuth, async (req, res) => {
  const { body } = parse(z.object({ body: z.string().trim().min(1).max(4000) }), req.body);
  res.json(await chat.editMessage(req.user!.id, idParam(req), body));
});

chatRouter.delete('/chat/messages/:id', requireAuth, async (req, res) => {
  res.json(await chat.deleteMessage(req.user!.id, idParam(req)));
});

chatRouter.put('/chat/messages/:id/reactions', requireAuth, async (req, res) => {
  const { emoji } = parse(z.object({ emoji: chat.emojiSchema }), req.body);
  res.json(await chat.react(req.user!.id, idParam(req), emoji, true));
});

chatRouter.delete('/chat/messages/:id/reactions', requireAuth, async (req, res) => {
  const { emoji } = parse(z.object({ emoji: chat.emojiSchema }), req.body);
  res.json(await chat.react(req.user!.id, idParam(req), emoji, false));
});
