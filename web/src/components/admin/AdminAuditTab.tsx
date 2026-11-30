import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorId: string | null;
  createdAt: string;
}

export function AdminAuditTab() {
  const logs = useQuery({
    queryKey: ['admin', 'audit-logs'],
    queryFn: () => api<{ data: AuditRow[] }>('/admin/audit-logs', { query: { limit: 50 } }),
  });

  if (logs.isLoading) return <div className="h-32 rounded-xl bg-[var(--bg-raised)]" />;

  const list = logs.data?.data ?? [];
  if (!list.length) {
    return (
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-center text-sm text-[var(--text-muted)]">
        No audit entries yet
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 font-medium text-[var(--text-muted)]">
          <tr>
            <th className="px-4 py-3">Action</th>
            <th className="px-4 py-3">Entity</th>
            <th className="px-4 py-3">Target</th>
            <th className="px-4 py-3">Time</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-hairline)]">
          {list.map((row) => (
            <tr key={row.id} className="hover:bg-[var(--bg-raised)]/40">
              <td className="px-4 py-2.5 font-medium text-[var(--text-primary)]">{row.action}</td>
              <td className="px-4 py-2.5 text-[var(--text-secondary)]">{row.entityType}</td>
              <td className="tabular px-4 py-2.5 text-[var(--text-muted)]">{row.entityId.slice(0, 8)}…</td>
              <td className="tabular px-4 py-2.5 text-[var(--text-muted)]">{new Date(row.createdAt).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
