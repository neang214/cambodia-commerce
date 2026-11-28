import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, ImagePlus, MessageCircle, Send, Store } from 'lucide-react';
import { api, ApiError, uploadMedia } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { localizedName } from '../lib/i18n';
import type { ChatMessage, ChatRoom, MerchantAccount, MerchantBranch } from '../types/api';

function ChatAttachmentImage({ mediaId }: { mediaId: string }) {
  const signed = useQuery({
    queryKey: ['media', 'signed', mediaId],
    queryFn: () => api<{ url: string }>(`/media/${mediaId}/url`),
    staleTime: 4 * 60_000,
  });
  if (!signed.data?.url) return <div className="h-32 w-44 animate-pulse rounded-lg bg-black/10" />;
  return (
    <a href={signed.data.url} target="_blank" rel="noreferrer">
      <img src={signed.data.url} alt="Attachment" className="max-h-56 rounded-lg object-cover" />
    </a>
  );
}

export function ChatPage() {
  const { user, loading, locale } = useAuth();
  const [params, setParams] = useSearchParams();
  const activeRoomId = params.get('roomId') ?? '';
  const selectedBranchId = params.get('branchId') ?? '';
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const queryClient = useQueryClient();

  const myMerchants = useQuery({
    queryKey: ['merchants', 'mine'],
    queryFn: () => api<{ data: MerchantAccount[] }>('/merchants/mine'),
    enabled: Boolean(user),
  });

  const shopBranches = useQuery({
    queryKey: ['chat', 'my-branches', myMerchants.data?.data.map((m) => m.id).join(',')],
    queryFn: async () => {
      const list = myMerchants.data?.data ?? [];
      const results = await Promise.all(
        list.map((m) => api<{ data: MerchantBranch[] }>(`/merchants/${m.id}/branches`).catch(() => ({ data: [] }))),
      );
      return results.flatMap((r) => r.data);
    },
    enabled: Boolean(user && myMerchants.data?.data.length),
  });

  const isShopInbox = Boolean(selectedBranchId);

  const rooms = useQuery({
    queryKey: ['chat', 'rooms', selectedBranchId],
    queryFn: () =>
      api<{ data: ChatRoom[] }>('/chat/rooms', {
        query: { limit: 50, branchId: selectedBranchId || undefined },
      }),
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

    const onRoom = () => {
      queryClient.invalidateQueries({ queryKey: ['chat', 'rooms'] });
    };

    socket.on('message:new', onNew);
    socket.on('message:updated', onNew);
    socket.on('room:updated', onRoom);
    return () => {
      socket.off('message:new', onNew);
      socket.off('message:updated', onNew);
      socket.off('room:updated', onRoom);
    };
  }, [user, activeRoomId, queryClient]);

  useEffect(() => {
    if (user && activeRoomId) {
      void api(`/chat/rooms/${activeRoomId}/read`, { method: 'POST', body: {} })
        .then(() => {
          void queryClient.invalidateQueries({ queryKey: ['chat', 'rooms'] });
        })
        .catch(() => {});
    }
  }, [user, activeRoomId, queryClient]);

  const orderedMessages = [...(messages.data?.data ?? [])].reverse();

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [orderedMessages.length, activeRoomId]);

  if (loading) {
    return <div className="h-64 animate-pulse rounded-md bg-zinc-200/70" />;
  }

  if (!user) {
    return (
      <div className="rounded-xl border border-zinc-200/90 bg-white p-10 text-center">
        <MessageCircle className="mx-auto h-10 w-10 text-zinc-300" />
        <p className="mt-3 text-sm text-zinc-500">Sign in to view and send messages with shops.</p>
        <Link to="/auth" className="mt-4 inline-block rounded-md bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white">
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
    setSendError('');
    const payload = { roomId: activeRoomId, clientMessageId: crypto.randomUUID(), type: 'TEXT' as const, body };
    try {
      const socket = getSocket();
      if (socket?.connected) {
        await new Promise<void>((resolve, reject) => {
          socket.emit('message:send', payload, (reply: { ok: boolean; error?: { message: string } }) => {
            if (reply?.ok) resolve();
            else reject(new Error(reply?.error?.message ?? 'Failed to send message'));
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
    } catch (err) {
      setSendError(err instanceof ApiError || err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const onPickPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeRoomId || sending) return;
    setSending(true);
    setSendError('');
    try {
      const media = await uploadMedia(file, 'PRIVATE');
      const payload = {
        roomId: activeRoomId,
        clientMessageId: crypto.randomUUID(),
        type: 'IMAGE' as const,
        mediaIds: [media.id],
      };
      const socket = getSocket();
      if (socket?.connected) {
        await new Promise<void>((resolve, reject) => {
          socket.emit('message:send', payload, (reply: { ok: boolean; error?: { message: string } }) => {
            if (reply?.ok) resolve();
            else reject(new Error(reply?.error?.message ?? 'Failed to send photo'));
          });
        });
      } else {
        await api(`/chat/rooms/${activeRoomId}/messages`, {
          method: 'POST',
          body: { clientMessageId: payload.clientMessageId, type: 'IMAGE', mediaIds: payload.mediaIds },
        });
      }
      queryClient.invalidateQueries({ queryKey: ['chat', 'messages', activeRoomId] });
      queryClient.invalidateQueries({ queryKey: ['chat', 'rooms'] });
    } catch (err) {
      setSendError(err instanceof ApiError || err instanceof Error ? err.message : 'Could not send photo');
    } finally {
      setSending(false);
    }
  };

  const activeRoom = rooms.data?.data.find((r) => r.id === activeRoomId);
  const branches = shopBranches.data ?? [];

  const switchInbox = (branchId: string) => {
    setSendError('');
    if (branchId) setParams({ branchId });
    else setParams({});
  };

  const selectRoom = (roomId: string) => {
    setSendError('');
    if (selectedBranchId) setParams({ branchId: selectedBranchId, roomId });
    else setParams({ roomId });
  };

  const roomTitle = (room: ChatRoom) => {
    if (isShopInbox) return room.buyer?.displayName ?? 'Customer';
    return room.branch ? localizedName(locale, room.branch.name, room.branch.nameKm) : 'Shop';
  };

  return (
    <div className="space-y-3">
      {/* Buyer vs Shop Inbox switcher (shown when user has merchant branches) */}
      {branches.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-200/90 bg-white px-4 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-500">
            <Store className="h-3.5 w-3.5 text-teal-700" />
            Inbox:
          </span>
          <button
            type="button"
            onClick={() => switchInbox('')}
            className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
              !isShopInbox ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-500 hover:bg-slate-200'
            }`}
          >
            My Buyer Chats
          </button>
          <select
            aria-label="Shop branch inbox"
            value={selectedBranchId}
            onChange={(e) => switchInbox(e.target.value)}
            className={`max-w-full rounded-lg border px-2.5 py-1.5 font-semibold ${
              isShopInbox ? 'border-teal-700 bg-teal-50 text-emerald-800' : 'border-zinc-200 bg-white text-zinc-700'
            }`}
          >
            <option value="">Select shop inbox…</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                Shop: {b.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid h-[calc(100dvh-13rem)] min-h-[360px] overflow-hidden rounded-xl border border-zinc-200/90 bg-white md:h-[70vh] md:grid-cols-3">
        <aside className={`min-h-0 overflow-y-auto border-zinc-200 md:border-r ${activeRoomId ? 'hidden md:block' : 'block'}`}>
          <div className="sticky top-0 border-b border-zinc-100 bg-white px-4 py-3 text-sm font-semibold text-zinc-900">
            {isShopInbox ? 'Shop Customer Messages' : 'Conversations'}
          </div>
          {rooms.isError ? (
            <div className="p-4 text-xs text-rose-600">Could not load conversations for this inbox.</div>
          ) : !rooms.data?.data.length ? (
            <div className="p-6 text-xs text-zinc-500">
              {isShopInbox ? 'No customer messages for this branch yet.' : 'No chats yet. Open any shop or product page to start one.'}
            </div>
          ) : (
            rooms.data.data.map((room) => {
              const unread = isShopInbox ? room.merchantUnreadCount : room.buyerUnreadCount;
              const title = roomTitle(room);
              const photo = isShopInbox ? room.buyer?.avatarUrl : room.branch?.merchant?.logoUrl;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => selectRoom(room.id)}
                  className={`flex w-full min-w-0 items-center justify-between gap-2.5 border-b border-zinc-100 px-4 py-3 text-left transition hover:bg-zinc-50 ${
                    room.id === activeRoomId ? 'bg-teal-50/70' : ''
                  }`}
                >
                  {photo ? (
                    <img src={photo} alt={title} className="h-9 w-9 shrink-0 rounded-full border border-zinc-200 object-cover" />
                  ) : (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-600">
                      {title.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-zinc-900">{title}</div>
                    <div className="truncate text-xs text-zinc-500">{room.lastMessagePreview ?? 'No messages yet'}</div>
                  </div>
                  {unread > 0 && (
                    <span className="tabular shrink-0 rounded-full bg-teal-700 px-2 py-0.5 text-[11px] font-semibold text-white">
                      {unread}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </aside>

        <section className={`flex min-h-0 flex-col md:col-span-2 ${activeRoomId ? 'flex' : 'hidden md:flex'}`}>
          {!activeRoomId ? (
            <div className="flex flex-1 items-center justify-center text-sm text-zinc-400">Select a conversation</div>
          ) : (
            <>
              <div className="flex shrink-0 items-center gap-2 border-b border-zinc-100 px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => (selectedBranchId ? setParams({ branchId: selectedBranchId }) : setParams({}))}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-zinc-500 hover:bg-zinc-100 md:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-zinc-900">
                  {activeRoom ? roomTitle(activeRoom) : 'Chat'}
                </span>
              </div>

              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
                {orderedMessages.map((m) => {
                  const mine = isShopInbox ? m.senderSide === 'MERCHANT' : m.senderId === user.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[78%] break-words rounded-md px-4 py-2 text-sm ${
                          mine ? 'bg-teal-700 text-white' : 'bg-zinc-100 text-zinc-900'
                        }`}
                      >
                        {m.deletedAt ? (
                          <span className="italic opacity-70">Message deleted</span>
                        ) : (
                          <div className="space-y-1.5">
                            {m.attachments?.map((att) => (
                              <ChatAttachmentImage key={att.mediaId} mediaId={att.mediaId} />
                            ))}
                            {m.body && <div>{m.body}</div>}
                            {!m.body && !m.attachments?.length && <span>[{m.type}]</span>}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              {sendError && (
                <div className="flex shrink-0 items-center gap-2 border-t border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{sendError}</span>
                </div>
              )}

              <form onSubmit={send} className="flex shrink-0 items-center gap-2 border-t border-zinc-200 bg-white p-3">
                <label
                  className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:bg-zinc-50 hover:text-teal-700"
                  title="Send photo"
                >
                  <ImagePlus className="h-4 w-4" />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={sending}
                    onChange={onPickPhoto}
                    className="hidden"
                  />
                </label>
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write a message…"
                  className="min-w-0 flex-1 rounded-md border border-zinc-200 px-3.5 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  Send
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
