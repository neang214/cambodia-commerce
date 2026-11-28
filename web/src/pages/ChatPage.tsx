import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MessageCircle, Send } from 'lucide-react';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { localizedName } from '../lib/i18n';
import type { ChatMessage, ChatRoom } from '../types/api';

export function ChatPage() {
  const { user, loading, locale } = useAuth();
  const [params, setParams] = useSearchParams();
  const activeRoomId = params.get('roomId') ?? '';
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const queryClient = useQueryClient();

  const rooms = useQuery({
    queryKey: ['chat', 'rooms'],
    queryFn: () => api<{ data: ChatRoom[] }>('/chat/rooms', { query: { limit: 50 } }),
    enabled: Boolean(user),
  });

  const messages = useQuery({
    queryKey: ['chat', 'messages', activeRoomId],
    queryFn: () => api<{ data: ChatMessage[] }>(`/chat/rooms/${activeRoomId}/messages`, { query: { limit: 50 } }),
    enabled: Boolean(user && activeRoomId),
  });

  useEffect(() => {
    if (!user) return;
    const socket = getSocket();
    if (!socket) return;

    const onNew = (msg: ChatMessage) => {
      queryClient.invalidateQueries({ queryKey: ['chat', 'rooms'] });
      if (msg.roomId === activeRoomId) {
        queryClient.invalidateQueries({ queryKey: ['chat', 'messages', activeRoomId] });
      }
    };

    socket.on('message:new', onNew);
    socket.on('message:updated', onNew);
    return () => {
      socket.off('message:new', onNew);
      socket.off('message:updated', onNew);
    };
  }, [user, activeRoomId, queryClient]);

  useEffect(() => {
    if (user && activeRoomId) {
      void api(`/chat/rooms/${activeRoomId}/read`, { method: 'POST', body: {} }).catch(() => {});
    }
  }, [user, activeRoomId]);

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />;
  }

  if (!user) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <MessageCircle className="mx-auto h-10 w-10 text-slate-300" />
        <p className="mt-3 text-sm text-slate-600">Sign in to view and send messages with shops.</p>
        <Link to="/auth" className="mt-4 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white">
          Sign in
        </Link>
      </div>
    );
  }

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body || !activeRoomId || sending) return;
    setSending(true);
    const payload = { roomId: activeRoomId, clientMessageId: crypto.randomUUID(), type: 'TEXT' as const, body };
    try {
      const socket = getSocket();
      if (socket?.connected) {
        await new Promise<void>((resolve, reject) => {
          socket.emit('message:send', payload, (reply: { ok: boolean; error?: { message: string } }) => {
            if (reply?.ok) resolve();
            else reject(new Error(reply?.error?.message ?? 'Failed to send'));
          });
        });
      } else {
        await api(`/chat/rooms/${activeRoomId}/messages`, {
          method: 'POST',
          body: { clientMessageId: payload.clientMessageId, type: 'TEXT', body },
        });
      }
      setDraft('');
      queryClient.invalidateQueries({ queryKey: ['chat', 'messages', activeRoomId] });
      queryClient.invalidateQueries({ queryKey: ['chat', 'rooms'] });
    } finally {
      setSending(false);
    }
  };

  const orderedMessages = [...(messages.data?.data ?? [])].reverse();

  const activeRoom = rooms.data?.data.find((r) => r.id === activeRoomId);

  return (
    <div className="grid h-[calc(100dvh-10.5rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white md:h-[72vh] md:grid-cols-3">
      <aside className={`border-slate-200 overflow-y-auto md:border-r ${activeRoomId ? 'hidden md:block' : 'block'}`}>
        <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">Conversations</div>
        {!rooms.data?.data.length ? (
          <div className="p-6 text-xs text-slate-500">No chats yet. Open any shop or product page to start one.</div>
        ) : (
          rooms.data.data.map((room) => (
            <button
              key={room.id}
              type="button"
              onClick={() => setParams({ roomId: room.id })}
              className={`flex w-full items-start justify-between gap-2 border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                room.id === activeRoomId ? 'bg-emerald-50/70' : ''
              }`}
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-slate-900">
                  {room.branch ? localizedName(locale, room.branch.name, room.branch.nameKm) : 'Shop'}
                </div>
                <div className="truncate text-xs text-slate-500">{room.lastMessagePreview ?? 'No messages yet'}</div>
              </div>
              {room.buyerUnreadCount > 0 && (
                <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {room.buyerUnreadCount}
                </span>
              )}
            </button>
          ))
        )}
      </aside>

      <section className={`flex flex-col md:col-span-2 ${activeRoomId ? 'flex' : 'hidden md:flex'}`}>
        {!activeRoomId ? (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-400">Select a conversation</div>
        ) : (
          <>
            <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2.5 md:hidden">
              <button
                type="button"
                onClick={() => setParams({})}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <span className="truncate text-sm font-semibold text-slate-900">
                {activeRoom?.branch ? localizedName(locale, activeRoom.branch.name, activeRoom.branch.nameKm) : 'Chat'}
              </span>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {orderedMessages.map((m) => {
                const mine = m.senderId === user.id;
                return (
                  <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${
                        mine ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-900'
                      }`}
                    >
                      {m.deletedAt ? <span className="italic opacity-70">Message deleted</span> : m.body ?? `[${m.type}]`}
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={send} className="flex gap-2 border-t border-slate-200 p-3">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message…"
                className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                Send
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
