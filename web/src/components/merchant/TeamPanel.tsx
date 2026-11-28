import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2, UserPlus, Users } from 'lucide-react';
import { api, ApiError } from '../../lib/api';

interface StaffRow {
  id: string;
  role: 'OWNER' | 'MANAGER' | 'STAFF';
  status: 'INVITED' | 'ACTIVE' | 'REVOKED';
  permissions: string[];
  allBranches: boolean;
  user: { id: string; displayName: string; phone: string | null; email: string | null; avatarUrl: string | null };
}

const DEFAULT_PERMS = ['UPDATE_PRICES', 'UPDATE_STOCK', 'REPLY_CHAT', 'REPLY_REVIEWS', 'VIEW_ANALYTICS'];
const ALL_PERMS = [
  'MANAGE_BRANCH',
  'MANAGE_LISTINGS',
  'UPDATE_PRICES',
  'UPDATE_STOCK',
  'MANAGE_PROMOTIONS',
  'REPLY_CHAT',
  'REPLY_REVIEWS',
  'VIEW_ANALYTICS',
  'MANAGE_STAFF',
];

interface TeamPanelProps {
  merchantId: string;
  onToast: (msg: string) => void;
}

export function TeamPanel({ merchantId, onToast }: TeamPanelProps) {
  const queryClient = useQueryClient();
  const [contact, setContact] = useState('');
  const [role, setRole] = useState<'MANAGER' | 'STAFF'>('STAFF');
  const [perms, setPerms] = useState<string[]>(DEFAULT_PERMS);
  const [error, setError] = useState('');

  const staff = useQuery({
    queryKey: ['merchants', merchantId, 'staff'],
    queryFn: () => api<{ data: StaffRow[] }>(`/merchants/${merchantId}/staff`),
    enabled: Boolean(merchantId),
  });

  const invite = useMutation({
    mutationFn: () => {
      const val = contact.trim();
      const body = val.includes('@') ? { email: val } : { phone: val };
      return api(`/merchants/${merchantId}/staff`, {
        method: 'POST',
        body: { ...body, role, permissions: perms, allBranches: true, branchIds: [] },
      });
    },
    onSuccess: () => {
      setContact('');
      setError('');
      onToast('Invitation sent');
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'staff'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not invite team member'),
  });

  const revoke = useMutation({
    mutationFn: (staffId: string) => api(`/merchants/${merchantId}/staff/${staffId}`, { method: 'DELETE' }),
    onSuccess: () => {
      onToast('Staff access revoked');
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'staff'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not revoke staff'),
  });

  const togglePerm = (p: string) => setPerms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!contact.trim()) return;
    invite.mutate();
  };

  return (
    <section className="space-y-5 rounded-xl border border-zinc-200/90 bg-white p-5 sm:p-6">
      <div>
        <h2 className="flex items-center gap-2 text-base font-bold text-zinc-900">
          <Users className="h-4 w-4 text-teal-700" />
          Team &amp; Permissions
        </h2>
        <p className="text-xs text-zinc-500">Invite verified users by phone or email to manage prices, stock, and customer chat.</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4">
        <div className="flex flex-wrap gap-2">
          <input
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="Verified phone or email"
            className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as 'MANAGER' | 'STAFF')}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium"
          >
            <option value="STAFF">Staff</option>
            <option value="MANAGER">Manager</option>
          </select>
          <button
            type="submit"
            disabled={invite.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Invite
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {ALL_PERMS.map((p) => (
            <label
              key={p}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] text-zinc-700"
            >
              <input type="checkbox" checked={perms.includes(p)} onChange={() => togglePerm(p)} />
              {p.replace(/_/g, ' ').toLowerCase()}
            </label>
          ))}
        </div>

        {error && <p className="text-xs text-rose-600">{error}</p>}
      </form>

      {staff.isError ? (
        <p className="text-xs text-zinc-500">You need MANAGE_STAFF permission to view the team.</p>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {(staff.data?.data ?? []).map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-semibold text-zinc-900">{s.user.displayName}</span>
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-700">{s.role}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      s.status === 'ACTIVE'
                        ? 'bg-teal-50 text-teal-700'
                        : s.status === 'INVITED'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-zinc-100 text-zinc-500'
                    }`}
                  >
                    {s.status}
                  </span>
                </div>
                <div className="truncate text-xs text-zinc-500">
                  {s.user.phone ?? s.user.email ?? '—'} · {s.permissions.length} permission(s)
                </div>
              </div>
              {s.role !== 'OWNER' && s.status !== 'REVOKED' && (
                <button
                  type="button"
                  onClick={() => revoke.mutate(s.id)}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Revoke staff"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
