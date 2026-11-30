import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  FileText,
  ImagePlus,
  MessageCircle,
  Pencil,
  Receipt,
  Reply,
  Send,
  Store,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { api, ApiError, uploadMedia } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { formatPrimaryPrice } from '../lib/format';
import { localizedName } from '../lib/i18n';
import type { BranchListingItem, ChatMessage, ChatRoom, MerchantAccount, MerchantBranch } from '../types/api';

const QUICK_REACTIONS = ['👍', '❤️', '🙏', '🔥'];

function ChatAttachment({ mediaId, mimeType, kind }: { mediaId: string; mimeType?: string; kind: string }) {
  const signed = useQuery({
    queryKey: ['media', 'signed', mediaId],
    queryFn: () => api<{ url: string }>(`/media/${mediaId}/url`),
    staleTime: 4 * 60_000,
  });
  if (!signed.data?.url) return <div className="h-32 w-44 rounded-lg bg-[var(--bg-raised)]" />;
  const isPdf = mimeType === 'application/pdf';
  if (isPdf) {
    return (
      <a
        href={signed.data.url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
      >
        <FileText className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
        Open {kind === 'RECEIPT' ? 'receipt PDF' : 'document'}
      </a>
    );
  }
  return (
    <a href={signed.data.url} target="_blank" rel="noreferrer" className="block">
      {kind === 'RECEIPT' && (
        <span className="mb-1 inline-flex items-center gap-1 rounded bg-black/25 px-1.5 py-0.5 text-[11px] font-medium">
          <Receipt className="h-3 w-3" strokeWidth={1.5} />
          Receipt
        </span>
      )}
      <img src={signed.data.url} alt={kind === 'RECEIPT' ? 'Receipt' : 'Attachment'} className="max-h-56 rounded-lg object-cover" />
    </a>
  );
}

export function ChatPage() {
  const { user, loading, locale, currency } = useAuth();
  const [params, setParams] = useSearchParams();
  const activeRoomId = params.get('roomId') ?? '';
  const selectedBranchId = params.get('branchId') ?? '';
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [showProductPicker, setShowProductPicker] = useState(false);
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
    refetchInterval: 30_000,
  });

  const activeRoom = rooms.data?.data.find((r) => r.id === activeRoomId);

  const branchListings = useQuery({
    queryKey: ['branches', activeRoom?.branchId, 'listings', 'chat-picker'],
    queryFn: () => api<{ data: BranchListingItem[] }>(`/branches/${activeRoom!.branchId}/listings`, { auth: false, query: { limit: 20 } }),
    enabled: showProductPicker && Boolean(activeRoom?.branchId),
    staleTime: 60_000,
  });

  const messages = useQuery({
    queryKey: ['chat', 'messages', activeRoomId],
    queryFn: () => api<{ data: ChatMessage[] }>(`/chat/rooms/${activeRoomId}/messages`, { query: { limit: 60 } }),
    enabled: Boolean(user && activeRoomId),
  });

  useEffect(() => {
    if (!user || !activeRoomId) return;
    const socket = getSocket();
    if (!socket) return;

    const onNew = (msg: ChatMessage) => {
      if (msg.roomId === activeRoomId) {
        queryClient.invalidateQueries({ queryKey: ['chat', 'messages', activeRoomId] });
      }
      queryClient.invalidateQueries({ queryKey: ['chat', 'rooms'] });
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

  const toggleReaction = useMutation({
    mutationFn: ({ messageId, emoji, active }: { messageId: string; emoji: string; active: boolean }) =>
      api(`/chat/messages/${messageId}/reactions`, {
        method: active ? 'DELETE' : 'PUT',
        body: { emoji },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['chat', 'messages', activeRoomId] });
    },
  });

  const editMessage = useMutation({
    mutationFn: ({ messageId, body }: { messageId: string; body: string }) =>
      api(`/chat/messages/${messageId}`, { method: 'PATCH', body: { body } }),
    onSuccess: () => {
      setEditingMsgId(null);
      setEditDraft('');
      void queryClient.invalidateQueries({ queryKey: ['chat', 'messages', activeRoomId] });
    },
    onError: (err) => setSendError(err instanceof ApiError ? err.message : 'Could not edit message'),
  });

  const deleteMessage = useMutation({
    mutationFn: (messageId: string) => api(`/chat/messages/${messageId}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['chat', 'messages', activeRoomId] });
      void queryClient.invalidateQueries({ queryKey: ['chat', 'rooms'] });
    },
    onError: (err) => setSendError(err instanceof ApiError ? err.message : 'Could not delete message'),
  });

  if (loading) {
    return <div className="h-64 rounded-xl bg-[var(--bg-raised)]" />;
  }

  if (!user) {
    return (
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-10 text-center">
        <MessageCircle className="mx-auto h-10 w-10 text-[var(--text-muted)]" strokeWidth={1.5} />
        <p className="mt-3 text-sm text-[var(--text-muted)]">Sign in to view and send messages with shops</p>
        <Link
          to="/auth"
          className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#1A73E8] px-5 text-sm font-medium text-white hover:bg-[#1558D6]"
        >
          Sign in
        </Link>
      </div>
    );
  }

  const dispatchMessage = async (payload: {
    type: 'TEXT' | 'IMAGE' | 'RECEIPT' | 'LISTING_CARD';
    body?: string;
    mediaIds?: string[];
    listingId?: string;
    replyToId?: string;
  }) => {
    if (!activeRoomId || sending) return;
    setSending(true);
    setSendError('');
    const clientMessageId = crypto.randomUUID();
    const wire = { roomId: activeRoomId, clientMessageId, ...payload };
    try {
      const socket = getSocket();
      if (socket?.connected) {
        await new Promise<void>((resolve, reject) => {
          socket.emit('message:send', wire, (reply: { ok: boolean; error?: { message: string } }) => {
            if (reply?.ok) resolve();
            else reject(new Error(reply?.error?.message ?? 'Failed to send message'));
          });
        });
      } else {
        await api(`/chat/rooms/${activeRoomId}/messages`, {
          method: 'POST',
          body: { clientMessageId, ...payload },
        });
      }
      setReplyTo(null);
      setShowProductPicker(false);
      void queryClient.invalidateQueries({ queryKey: ['chat', 'messages', activeRoomId] });
      void queryClient.invalidateQueries({ queryKey: ['chat', 'rooms'] });
    } catch (err) {
      setSendError(err instanceof ApiError || err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const sendText = async (e: FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    await dispatchMessage({
      type: 'TEXT',
      body,
      ...(replyTo ? { replyToId: replyTo.id } : {}),
    });
    setDraft('');
  };

  const onPickAttachment = (kind: 'IMAGE' | 'RECEIPT') => async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeRoomId || sending) return;
    setSending(true);
    setSendError('');
    try {
      const media = await uploadMedia(file, 'PRIVATE');
      setSending(false);
      await dispatchMessage({
        type: kind,
        mediaIds: [media.id],
        ...(replyTo ? { replyToId: replyTo.id } : {}),
      });
    } catch (err) {
      setSendError(err instanceof ApiError || err instanceof Error ? err.message : 'Could not upload file');
      setSending(false);
    }
  };

  const branches = shopBranches.data ?? [];

  const switchInbox = (branchId: string) => {
    setSendError('');
    setReplyTo(null);
    setShowProductPicker(false);
    if (branchId) setParams({ branchId });
    else setParams({});
  };

  const selectRoom = (roomId: string) => {
    setSendError('');
    setReplyTo(null);
    setShowProductPicker(false);
    if (selectedBranchId) setParams({ branchId: selectedBranchId, roomId });
    else setParams({ roomId });
  };

  const roomTitle = (room: ChatRoom) => {
    if (isShopInbox) return room.buyer?.displayName ?? 'Customer';
    return room.branch ? localizedName(locale, room.branch.name, room.branch.nameKm) : 'Shop';
  };

  return (
    <div className="space-y-4">
      {branches.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-muted)]">
            <Store className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
            Inbox
          </span>
          <button
            type="button"
            onClick={() => switchInbox('')}
            className={`h-8 rounded-lg px-3 font-medium transition-colors ${
              !isShopInbox ? 'bg-[var(--text-primary)] text-[var(--bg-card)]' : 'bg-[var(--bg-raised)] text-[var(--text-secondary)]'
            }`}
          >
            My buyer chats
          </button>
          <select
            aria-label="Shop branch inbox"
            value={selectedBranchId}
            onChange={(e) => switchInbox(e.target.value)}
            className={`h-8 max-w-full rounded-lg border px-2.5 font-medium ${
              isShopInbox
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-primary)]'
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

      <div className="grid h-[calc(100dvh-13rem)] min-h-[380px] overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] md:h-[72vh] md:grid-cols-3">
        <aside
          className={`min-h-0 overflow-y-auto border-[var(--border-hairline)] md:border-r ${activeRoomId ? 'hidden md:block' : 'block'}`}
        >
          <div className="sticky top-0 border-b border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-3 text-sm font-medium text-[var(--text-primary)]">
            {isShopInbox ? 'Shop customer messages' : 'Conversations'}
          </div>
          {rooms.isError ? (
            <div className="p-4 text-xs text-rose-600 dark:text-rose-400">Could not load conversations for this inbox</div>
          ) : !rooms.data?.data.length ? (
            <div className="p-6 text-xs text-[var(--text-muted)]">
              {isShopInbox ? 'No customer messages for this branch yet' : 'No chats yet. Open any shop or product page to start one'}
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
                  className={`flex w-full min-w-0 items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3 text-left transition-colors hover:bg-[var(--bg-raised)]/50 ${
                    room.id === activeRoomId ? 'bg-[var(--accent-soft)]' : ''
                  }`}
                >
                  {photo ? (
                    <img
                      src={photo}
                      alt={title}
                      className="h-9 w-9 shrink-0 rounded-full border border-[var(--border-hairline)] object-cover"
                    />
                  ) : (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-raised)] text-xs font-medium text-[var(--text-secondary)]">
                      {title.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-[var(--text-primary)]">{title}</div>
                    <div className="truncate text-xs text-[var(--text-muted)]">{room.lastMessagePreview ?? 'No messages yet'}</div>
                  </div>
                  {unread > 0 && (
                    <span className="tabular shrink-0 rounded-md bg-[#1A73E8] px-2 py-0.5 text-xs font-medium text-white">{unread}</span>
                  )}
                </button>
              );
            })
          )}
        </aside>

        <section className={`relative flex min-h-0 flex-col md:col-span-2 ${activeRoomId ? 'flex' : 'hidden md:flex'}`}>
          {!activeRoomId ? (
            <div className="flex flex-1 items-center justify-center text-sm text-[var(--text-muted)]">Select a conversation</div>
          ) : (
            <>
              <div className="flex shrink-0 items-center gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
                <button
                  type="button"
                  onClick={() => (selectedBranchId ? setParams({ branchId: selectedBranchId }) : setParams({}))}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] md:hidden"
                >
                  <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                  Back
                </button>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--text-primary)]">
                  {activeRoom ? roomTitle(activeRoom) : 'Chat'}
                </span>
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                {orderedMessages.map((m) => {
                  const mine = isShopInbox ? m.senderSide === 'MERCHANT' : m.senderId === user.id;
                  const reactionCounts = Object.entries(
                    m.reactions.reduce<Record<string, { count: number; mine: boolean }>>((acc, r) => {
                      const entry = acc[r.emoji] ?? { count: 0, mine: false };
                      entry.count += 1;
                      if (r.userId === user.id) entry.mine = true;
                      acc[r.emoji] = entry;
                      return acc;
                    }, {}),
                  );

                  return (
                    <div key={m.id} className={`group flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-[82%] break-words rounded-lg px-3.5 py-2 text-sm ${
                          mine
                            ? 'bg-[#1A73E8] text-white'
                            : 'border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-primary)]'
                        }`}
                      >
                        {m.replyTo && (
                          <div
                            className={`mb-1.5 rounded border-l-2 px-2 py-1 text-xs ${
                              mine
                                ? 'border-teal-200 bg-black/15 text-teal-50'
                                : 'border-[var(--accent)] bg-[var(--bg-card)] text-[var(--text-muted)]'
                            }`}
                          >
                            {m.replyTo.deletedAt ? 'Deleted message' : (m.replyTo.body ?? `[${m.replyTo.type}]`)}
                          </div>
                        )}

                        {m.deletedAt ? (
                          <span className="opacity-70">Message deleted</span>
                        ) : editingMsgId === m.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              value={editDraft}
                              onChange={(e) => setEditDraft(e.target.value)}
                              className="h-8 rounded border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 text-xs text-[var(--text-primary)]"
                            />
                            <button
                              type="button"
                              onClick={() => editDraft.trim() && editMessage.mutate({ messageId: m.id, body: editDraft.trim() })}
                              className="rounded bg-white/20 p-1 hover:bg-white/30"
                              aria-label="Save edit"
                            >
                              <Check className="h-4 w-4" strokeWidth={1.5} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className="rounded bg-white/20 p-1 hover:bg-white/30"
                              aria-label="Cancel edit"
                            >
                              <X className="h-4 w-4" strokeWidth={1.5} />
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {m.listingSnapshot && (
                              <Link
                                to={`/products/${m.listingSnapshot.productId}`}
                                className="flex items-center gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2 text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
                              >
                                {m.listingSnapshot.imageUrl && (
                                  <img
                                    src={m.listingSnapshot.imageUrl}
                                    alt={m.listingSnapshot.nameEn}
                                    className="h-11 w-11 shrink-0 rounded object-cover"
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-xs font-medium">
                                    {localizedName(locale, m.listingSnapshot.nameEn, m.listingSnapshot.nameKm)}
                                  </div>
                                  <div className="truncate text-xs text-[var(--text-muted)]">{m.listingSnapshot.branchName}</div>
                                  <div className="tabular text-xs font-medium text-[var(--accent-ink)]">
                                    {formatPrimaryPrice(m.listingSnapshot.priceUsd, m.listingSnapshot.priceKhr, currency).primary}
                                  </div>
                                </div>
                              </Link>
                            )}
                            {m.attachments?.map((att) => (
                              <ChatAttachment key={att.mediaId} mediaId={att.mediaId} mimeType={att.media?.mimeType} kind={att.kind} />
                            ))}
                            {m.body && <div>{m.body}</div>}
                            {!m.body && !m.attachments?.length && !m.listingSnapshot && <span>[{m.type}]</span>}
                            {m.editedAt && <div className="text-[11px] opacity-70">(edited)</div>}
                          </div>
                        )}
                      </div>

                      {!m.deletedAt && (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {reactionCounts.map(([emoji, info]) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => toggleReaction.mutate({ messageId: m.id, emoji, active: info.mine })}
                              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs ${
                                info.mine
                                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
                              }`}
                            >
                              <span>{emoji}</span>
                              {info.count > 1 && <span className="tabular font-medium">{info.count}</span>}
                            </button>
                          ))}

                          <div className="flex items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100">
                            {QUICK_REACTIONS.map((emoji) => {
                              const already = m.reactions.some((r) => r.userId === user.id && r.emoji === emoji);
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => toggleReaction.mutate({ messageId: m.id, emoji, active: already })}
                                  className="rounded px-1 text-xs hover:bg-[var(--bg-raised)]"
                                  title={`React ${emoji}`}
                                >
                                  {emoji}
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => setReplyTo(m)}
                              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                              title="Reply"
                            >
                              <Reply className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </button>
                            {mine && m.type === 'TEXT' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMsgId(m.id);
                                  setEditDraft(m.body ?? '');
                                }}
                                className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                                title="Edit message"
                              >
                                <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </button>
                            )}
                            {mine && (
                              <button
                                type="button"
                                onClick={() => deleteMessage.mutate(m.id)}
                                className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                                title="Delete message"
                              >
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              {showProductPicker && activeRoom && (
                <div className="max-h-52 shrink-0 overflow-y-auto border-t border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 p-3">
                  <div className="mb-2 flex items-center justify-between text-xs font-medium text-[var(--text-primary)]">
                    <span>Share a product from this shop</span>
                    <button
                      type="button"
                      onClick={() => setShowProductPicker(false)}
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </div>
                  {branchListings.isLoading ? (
                    <div className="text-xs text-[var(--text-muted)]">Loading catalog…</div>
                  ) : !branchListings.data?.data.length ? (
                    <div className="text-xs text-[var(--text-muted)]">No active listings found for this shop</div>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {branchListings.data.data.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          disabled={sending}
                          onClick={() => void dispatchMessage({ type: 'LISTING_CARD', listingId: item.id })}
                          className="flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2 text-left hover:border-[var(--accent)]"
                        >
                          {item.product.media[0]?.media.url ? (
                            <img src={item.product.media[0].media.url} alt="" className="h-8 w-8 shrink-0 rounded object-cover" />
                          ) : (
                            <Tag className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                              {localizedName(locale, item.product.nameEn, item.product.nameKm)}
                            </div>
                            <div className="tabular text-xs font-medium text-[var(--accent-ink)]">
                              {formatPrimaryPrice(item.finalPriceUsd, item.finalPriceKhr, currency).primary}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {replyTo && (
                <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 px-3 py-2 text-xs text-[var(--text-secondary)]">
                  <span className="truncate">
                    Replying to: <span className="font-medium text-[var(--text-primary)]">{replyTo.body ?? `[${replyTo.type}]`}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              )}

              {sendError && (
                <div className="flex shrink-0 items-center gap-2 border-t border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                  <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span className="min-w-0 flex-1 truncate">{sendError}</span>
                </div>
              )}

              <form
                onSubmit={sendText}
                className="flex shrink-0 items-center gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-card)] p-3"
              >
                <label
                  className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--accent-ink)]"
                  title="Send photo"
                >
                  <ImagePlus className="h-4 w-4" strokeWidth={1.5} />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={sending}
                    onChange={onPickAttachment('IMAGE')}
                    className="hidden"
                  />
                </label>
                <label
                  className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--accent-ink)]"
                  title="Send receipt (image or PDF)"
                >
                  <Receipt className="h-4 w-4" strokeWidth={1.5} />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    disabled={sending}
                    onChange={onPickAttachment('RECEIPT')}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setShowProductPicker((v) => !v)}
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                    showProductPicker
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                      : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--accent-ink)]'
                  }`}
                  title="Share product listing"
                >
                  <Tag className="h-4 w-4" strokeWidth={1.5} />
                </button>
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write a message"
                  className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#1A73E8] px-4 text-sm font-medium text-white hover:bg-[#1558D6] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" strokeWidth={1.5} />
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
