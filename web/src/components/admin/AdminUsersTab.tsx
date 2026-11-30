import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { User, UserRole } from '../../types/api';

interface AdminUser extends User {
  status: 'ACTIVE' | 'SUSPENDED' | 'BANNED' | 'DELETED';
}

interface AdminUsersTabProps {
  currentUserId: string;
  onToast: (msg: string) => void;
}

export function AdminUsersTab({ currentUserId, onToast }: AdminUsersTabProps) {
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  const users = useQuery({
    queryKey: ['admin', 'users', q],
    queryFn: () => api<{ data: AdminUser[] }>('/admin/users', { query: { q: q || undefined, limit: 40 } }),
  });

  const updateUser = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: { role?: UserRole; status?: 'ACTIVE' | 'SUSPENDED' | 'BANNED' } }) =>
      api(`/admin/users/${id}`, { method: 'PATCH', body: patch }),
    onSuccess: () => {
      setError('');
      onToast('User updated');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Update failed'),
  });

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
          strokeWidth={1.5}
        />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search users by name, phone, or email"
          className="h-9 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] pl-9 pr-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
        />
      </div>
      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
        {(users.data?.data ?? []).map((u) => {
          const isSelf = u.id === currentUserId;
          return (
            <div key={u.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-medium text-[var(--text-primary)]">{u.displayName}</span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                      u.status === 'ACTIVE'
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {u.status}
                  </span>
                </div>
                <div className="tabular truncate text-xs text-[var(--text-muted)]">
                  {u.phone ?? u.email ?? '—'} · Joined {new Date(u.createdAt).toLocaleDateString()}
                </div>
              </div>

              {!isSelf && u.status !== 'DELETED' && (
                <div className="flex shrink-0 items-center gap-2">
                  <select
                    aria-label="User role"
                    value={u.role}
                    onChange={(e) => updateUser.mutate({ id: u.id, patch: { role: e.target.value as UserRole } })}
                    className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
                  >
                    <option value="BUYER">Buyer</option>
                    <option value="MERCHANT">Merchant</option>
                    <option value="MODERATOR">Moderator</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => updateUser.mutate({ id: u.id, patch: { status: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' } })}
                    className={`h-8 rounded-lg border px-2.5 text-xs font-medium ${
                      u.status === 'ACTIVE'
                        ? 'border-rose-500/40 text-rose-600 hover:bg-rose-500/10 dark:text-rose-400'
                        : 'border-[var(--accent)]/40 text-[var(--accent-ink)] hover:bg-[var(--accent-soft)]'
                    }`}
                  >
                    {u.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
