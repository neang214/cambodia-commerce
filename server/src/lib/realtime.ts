import type { Server } from 'socket.io';
import { redis } from './redis';

let io: Server | null = null;
export const setIo = (server: Server | null) => {
  io = server;
};

export function emitToUsers(userIds: string[], event: string, payload: unknown) {
  if (!io || userIds.length === 0) return;
  io.to(userIds.map((id) => `user:${id}`)).emit(event, payload);
}

/** Works across instances when the Redis adapter is attached. */
export async function isOnline(userId: string) {
  if (!io) return false;
  const local = io.sockets.adapter.rooms.get(`user:${userId}`)?.size ?? 0;
  if (local > 0) return true;
  if (!redis) return false; // single instance: the local answer is complete
  return (await io.in(`user:${userId}`).fetchSockets()).length > 0;
}
export const disconnectUser = (userId: string) => io?.in(`user:${userId}`).disconnectSockets(true);
export const disconnectSession = (sessionId: string) => io?.in(`session:${sessionId}`).disconnectSockets(true);
