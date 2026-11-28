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
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search users by name, phone, or email…"
          className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-teal-600 focus:outline-none"
        />
      </div>
      {error && <p className="text-xs text-rose-600">{error}</p>}

      <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200/90 bg-white">
        {(users.data?.data ?? []).map((u) => {
          const isSelf = u.id === currentUserId;
          return (
            <div key={u.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-semibold text-zinc-900">{u.displayName}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      u.status === 'ACTIVE' ? 'bg-teal-50 text-teal-700' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {u.status}
                  </span>
                </div>
                <div className="tabular truncate text-xs text-zinc-500">
                  {u.phone ?? u.email ?? '—'} · Joined {new Date(u.createdAt).toLocaleDateString()}
                </div>
              </div>

              {!isSelf && u.status !== 'DELETED' && (
                <div className="flex shrink-0 items-center gap-2">
                  <select
                    aria-label="User role"
                    value={u.role}
                    onChange={(e) => updateUser.mutate({ id: u.id, patch: { role: e.target.value as UserRole } })}
                    className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium"
                  >
                    <option value="BUYER">Buyer</option>
                    <option value="MERCHANT">Merchant</option>
                    <option value="MODERATOR">Moderator</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => updateUser.mutate({ id: u.id, patch: { status: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' } })}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                      u.status === 'ACTIVE'
                        ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                        : 'border-teal-200 text-teal-700 hover:bg-teal-50'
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
