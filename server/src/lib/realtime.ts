import type { Server } from 'socket.io';

let io: Server | null = null;
export const setIo = (server: Server | null) => { io = server; };

export function emitToUsers(userIds: string[], event: string, payload: unknown) {
  if (!io || userIds.length === 0) return;
  io.to(userIds.map((id) => `user:${id}`)).emit(event, payload);
}
export const isOnline = (userId: string) => (io?.sockets.adapter.rooms.get(`user:${userId}`)?.size ?? 0) > 0;
export const disconnectUser = (userId: string) => io?.in(`user:${userId}`).disconnectSockets(true);
export const disconnectSession = (sessionId: string) => io?.in(`session:${sessionId}`).disconnectSockets(true);
