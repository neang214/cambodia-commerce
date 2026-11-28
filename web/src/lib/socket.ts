import { io, type Socket } from 'socket.io-client';
import { getAccessToken, refreshAccessToken } from './api';

const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL ?? '').replace(/\/$/, '') || undefined;

let socket: Socket | null = null;

export function connectSocket(token: string): Socket {
  if (socket) {
    socket.auth = { token };
    if (!socket.connected) socket.connect();
    return socket;
  }
  socket = io(SOCKET_URL, {
    auth: { token },
    autoConnect: true,
    transports: ['websocket', 'polling'],
  });

  // Server disconnects sockets when the 15-min access token expires; refresh and reconnect.
  socket.on('disconnect', async (reason) => {
    if (reason === 'io server disconnect' && getAccessToken()) {
      const next = await refreshAccessToken();
      if (next && socket) {
        socket.auth = { token: next };
        socket.connect();
      }
    }
  });

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function getSocket(): Socket | null {
  return socket;
}
