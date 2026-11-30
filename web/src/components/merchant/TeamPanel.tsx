import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Trash2, UserPlus, Users } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { MerchantBranch } from '../../types/api';

interface StaffRow {
  id: string;
  role: 'OWNER' | 'MANAGER' | 'STAFF';
  status: 'INVITED' | 'ACTIVE' | 'REVOKED';
  permissions: string[];
  allBranches: boolean;
  branchAccess?: { branchId: string }[];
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
  const [allBranches, setAllBranches] = useState(true);
  const [branchIds, setBranchIds] = useState<string[]>([]);

  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [editRole, setEditRole] = useState<'MANAGER' | 'STAFF'>('STAFF');
  const [editPerms, setEditPerms] = useState<string[]>([]);
  const [editAllBranches, setEditAllBranches] = useState(true);
  const [editBranchIds, setEditBranchIds] = useState<string[]>([]);
  const [error, setError] = useState('');

  const staff = useQuery({
    queryKey: ['merchants', merchantId, 'staff'],
    queryFn: () => api<{ data: StaffRow[] }>(`/merchants/${merchantId}/staff`),
    enabled: Boolean(merchantId),
  });

  const branches = useQuery({
    queryKey: ['merchants', merchantId, 'branches'],
    queryFn: () => api<{ data: MerchantBranch[] }>(`/merchants/${merchantId}/branches`),
    enabled: Boolean(merchantId),
  });

  const invite = useMutation({
    mutationFn: () => {
      const val = contact.trim();
      const body = val.includes('@') ? { email: val } : { phone: val };
      return api(`/merchants/${merchantId}/staff`, {
        method: 'POST',
        body: { ...body, role, permissions: perms, allBranches, branchIds: allBranches ? [] : branchIds },
      });
    },
    onSuccess: () => {
      setContact('');
      setError('');
      setAllBranches(true);
      setBranchIds([]);
      onToast('Invitation sent');
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'staff'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not invite team member'),
  });

  const updateStaff = useMutation({
    mutationFn: () =>
      api(`/merchants/${merchantId}/staff/${editingStaffId}`, {
        method: 'PATCH',
        body: {
          role: editRole,
          permissions: editPerms,
          allBranches: editAllBranches,
          branchIds: editAllBranches ? [] : editBranchIds,
        },
      }),
    onSuccess: () => {
      setEditingStaffId(null);
      setError('');
      onToast('Staff access updated');
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'staff'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not update staff member'),
  });

  const revoke = useMutation({
    mutationFn: (staffId: string) => api(`/merchants/${merchantId}/staff/${staffId}`, { method: 'DELETE' }),
    onSuccess: () => {
      onToast('Staff access revoked');
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'staff'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not revoke staff'),
  });

  const toggleInList = (list: string[], setList: (next: string[]) => void, id: string) =>
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!contact.trim()) return;
    invite.mutate();
  };

  const branchList = branches.data?.data ?? [];

  return (
    <section className="space-y-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6">
      <div>
        <h2 className="flex items-center gap-2 text-base font-medium text-[var(--text-primary)]">
          <Users className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
          Team &amp; permissions
        </h2>
        <p className="text-xs text-[var(--text-muted)]">Invite users by phone or email and scope permissions per branch</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 p-4">
        <div className="flex flex-wrap gap-2">
          <input
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="Verified phone or email"
            className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as 'MANAGER' | 'STAFF')}
            className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)]"
          >
            <option value="STAFF">Staff</option>
            <option value="MANAGER">Manager</option>
          </select>
          <button
            type="submit"
            disabled={invite.isPending}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--text-primary)] px-4 text-xs font-medium text-[var(--bg-card)] hover:opacity-90 disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" strokeWidth={1.5} />
            Invite
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {ALL_PERMS.map((p) => (
            <label
              key={p}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-1 text-xs text-[var(--text-secondary)]"
            >
              <input
                type="checkbox"
                checked={perms.includes(p)}
                onChange={() => toggleInList(perms, setPerms, p)}
                className="accent-[#1A73E8]"
              />
              {p.replace(/_/g, ' ').toLowerCase()}
            </label>
          ))}
        </div>

        {branchList.length > 0 && (
          <div className="space-y-1.5 border-t border-[var(--border-hairline)] pt-2.5 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={allBranches}
                onChange={(e) => setAllBranches(e.target.checked)}
                className="accent-[#1A73E8]"
              />
              Access all branches (including future ones)
            </label>
            {!allBranches && (
              <div className="flex flex-wrap gap-2">
                {branchList.map((b) => (
                  <label
                    key={b.id}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
                  >
                    <input
                      type="checkbox"
                      checked={branchIds.includes(b.id)}
                      onChange={() => toggleInList(branchIds, setBranchIds, b.id)}
                      className="accent-[#1A73E8]"
                    />
                    {b.name}
                  </label>
                ))}
              </div>
            )}
          </div>
        )}

        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      </form>

      {staff.isError ? (
        <p className="text-xs text-[var(--text-muted)]">You need MANAGE_STAFF permission to view the team</p>
      ) : (
        <ul className="divide-y divide-[var(--border-hairline)]">
          {(staff.data?.data ?? []).map((s) => (
            <li key={s.id} className="space-y-3 py-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium text-[var(--text-primary)]">{s.user.displayName}</span>
                    <span className="rounded-md bg-[var(--bg-raised)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                      {s.role}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                        s.status === 'ACTIVE'
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                          : s.status === 'INVITED'
                            ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                            : 'bg-[var(--bg-raised)] text-[var(--text-muted)]'
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>
                  <div className="truncate text-xs text-[var(--text-muted)]">
                    {s.user.phone ?? s.user.email ?? '—'} · {s.permissions.length} permission(s) ·{' '}
                    {s.allBranches ? 'All branches' : `${s.branchAccess?.length ?? 0} branch(es)`}
                  </div>
                </div>
                {s.role !== 'OWNER' && s.status !== 'REVOKED' && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (editingStaffId === s.id) {
                          setEditingStaffId(null);
                          return;
                        }
                        setEditingStaffId(s.id);
                        setEditRole(s.role === 'MANAGER' ? 'MANAGER' : 'STAFF');
                        setEditPerms(s.permissions);
                        setEditAllBranches(s.allBranches);
                        setEditBranchIds((s.branchAccess ?? []).map((b) => b.branchId));
                      }}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                      aria-label="Edit staff access"
                    >
                      <Pencil className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() => revoke.mutate(s.id)}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-600"
                      aria-label="Revoke staff"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </div>
                )}
              </div>

              {editingStaffId === s.id && (
                <div className="space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 p-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[var(--text-secondary)]">Role:</span>
                    <select
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value as 'MANAGER' | 'STAFF')}
                      className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)]"
                    >
                      <option value="STAFF">Staff</option>
                      <option value="MANAGER">Manager</option>
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_PERMS.map((p) => (
                      <label
                        key={p}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-1 text-xs text-[var(--text-secondary)]"
                      >
                        <input
                          type="checkbox"
                          checked={editPerms.includes(p)}
                          onChange={() => toggleInList(editPerms, setEditPerms, p)}
                          className="accent-[#1A73E8]"
                        />
                        {p.replace(/_/g, ' ').toLowerCase()}
                      </label>
                    ))}
                  </div>
                  {branchList.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[var(--text-primary)]">
                        <input
                          type="checkbox"
                          checked={editAllBranches}
                          onChange={(e) => setEditAllBranches(e.target.checked)}
                          className="accent-[#1A73E8]"
                        />
                        All branches
                      </label>
                      {!editAllBranches && (
                        <div className="flex flex-wrap gap-1.5">
                          {branchList.map((b) => (
                            <label
                              key={b.id}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-1 text-xs text-[var(--text-secondary)]"
                            >
                              <input
                                type="checkbox"
                                checked={editBranchIds.includes(b.id)}
                                onChange={() => toggleInList(editBranchIds, setEditBranchIds, b.id)}
                                className="accent-[#1A73E8]"
                              />
                              {b.name}
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={updateStaff.isPending}
                      onClick={() => updateStaff.mutate()}
                      className="h-8 rounded-lg bg-[#1A73E8] px-3 text-xs font-medium text-white hover:bg-[#1558D6]"
                    >
                      Save access
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingStaffId(null)}
                      className="h-8 rounded-lg px-2.5 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-card)]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
