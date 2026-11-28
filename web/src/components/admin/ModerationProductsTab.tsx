import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Tag, X } from 'lucide-react';
import { api } from '../../lib/api';
import type { ProductDetail } from '../../types/api';

interface ModerationProductsTabProps {
  onToast: (msg: string) => void;
}

export function ModerationProductsTab({ onToast }: ModerationProductsTabProps) {
  const queryClient = useQueryClient();

  const pending = useQuery({
    queryKey: ['moderation', 'products'],
    queryFn: () => api<{ data: ProductDetail[] }>('/moderation/products'),
  });

  const decide = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVE' | 'REJECT' }) =>
      api(`/moderation/products/${id}/decide`, { method: 'POST', body: { decision } }),
    onSuccess: (_data, vars) => {
      onToast(vars.decision === 'APPROVE' ? 'Product approved & live' : 'Product rejected');
      void queryClient.invalidateQueries({ queryKey: ['moderation', 'products'] });
    },
  });

  if (pending.isLoading) return <div className="h-32 animate-pulse rounded-xl bg-zinc-200/70" />;

  const list = pending.data?.data ?? [];
  if (!list.length) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
        No products waiting for review.
      </div>
    );
  }

  return (
    <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200/90 bg-white">
      {list.map((p) => {
        const img = p.media?.[0]?.media.url;
        return (
          <div key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
                {img ? <img src={img} alt={p.nameEn} className="h-full w-full object-cover" /> : <Tag className="h-4 w-4 text-zinc-300" />}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-zinc-900">{p.nameEn}</div>
                <div className="truncate text-xs text-zinc-500">
                  {p.category.nameEn}
                  {p.brand ? ` · ${p.brand.name}` : ''}
                  {p.sizeLabel ? ` · ${p.sizeLabel}` : ''}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                disabled={decide.isPending}
                onClick={() => decide.mutate({ id: p.id, decision: 'APPROVE' })}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
              >
                <Check className="h-3.5 w-3.5" />
                Approve
              </button>
              <button
                type="button"
                disabled={decide.isPending}
                onClick={() => decide.mutate({ id: p.id, decision: 'REJECT' })}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                <X className="h-3.5 w-3.5" />
                Reject
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
