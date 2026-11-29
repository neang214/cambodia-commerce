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

  if (logs.isLoading) return <div className="h-32 animate-pulse rounded-xl bg-zinc-200/70" />;

  const list = logs.data?.data ?? [];
  if (!list.length) {
    return <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">No audit entries yet.</div>;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200/90 bg-white">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-zinc-100 bg-zinc-50 text-[11px] uppercase tracking-wide text-zinc-500">
          <tr>
            <th className="px-4 py-2.5">Action</th>
            <th className="px-4 py-2.5">Entity</th>
            <th className="px-4 py-2.5">Target ID</th>
            <th className="px-4 py-2.5">Time</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {list.map((row) => (
            <tr key={row.id} className="hover:bg-zinc-50/70">
              <td className="px-4 py-2.5 font-semibold text-zinc-900">{row.action}</td>
              <td className="px-4 py-2.5 text-zinc-600">{row.entityType}</td>
              <td className="tabular px-4 py-2.5 text-zinc-500">{row.entityId.slice(0, 8)}…</td>
              <td className="tabular px-4 py-2.5 text-zinc-500">{new Date(row.createdAt).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
