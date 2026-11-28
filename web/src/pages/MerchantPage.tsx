import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Plus, Store } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ImagePicker } from '../components/ImagePicker';
import type { MerchantAccount, MerchantInsights } from '../types/api';

export function MerchantPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string>('');
  const [businessName, setBusinessName] = useState('');
  const [logo, setLogo] = useState<{ id: string; url: string } | null>(null);
  const [error, setError] = useState('');

  const merchants = useQuery({
    queryKey: ['merchants', 'mine'],
    queryFn: () => api<{ data: MerchantAccount[] }>('/merchants/mine'),
    enabled: Boolean(user),
  });

  const activeMerchantId = selectedId || merchants.data?.data[0]?.id || '';

  const insights = useQuery({
    queryKey: ['merchants', activeMerchantId, 'insights'],
    queryFn: () => api<MerchantInsights>(`/merchants/${activeMerchantId}/insights`, { query: { days: 7 } }),
    enabled: Boolean(user && activeMerchantId),
  });

  const createMerchant = useMutation({
    mutationFn: (input: { businessName: string; logoMediaId?: string }) =>
      api<MerchantAccount>('/merchants', { method: 'POST', body: input }),
    onSuccess: (created) => {
      setBusinessName('');
      setLogo(null);
      setError('');
      setSelectedId(created.id);
      queryClient.invalidateQueries({ queryKey: ['merchants', 'mine'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to create business'),
  });

  if (!user) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <Store className="mx-auto h-10 w-10 text-slate-300" />
        <p className="mt-3 text-sm text-slate-600">Sign in to manage your businesses, branches, prices, and analytics.</p>
        <Link to="/auth" className="mt-4 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white">
          Sign in
        </Link>
      </div>
    );
  }

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) return;
    createMerchant.mutate({ businessName: businessName.trim(), logoMediaId: logo?.id });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Merchant Center</h1>
          <p className="text-sm text-slate-500">Manage your shops, listings, and 7-day market insights.</p>
        </div>

        <form onSubmit={onCreate} className="grid gap-3 md:grid-cols-2 md:items-end">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">New business name</label>
            <div className="flex gap-2">
              <input
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Phnom Penh Organic"
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={createMerchant.isPending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Create
              </button>
            </div>
          </div>

          <ImagePicker value={logo} onChange={setLogo} label="Business logo (optional)" />
        </form>
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {merchants.data?.data.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setSelectedId(m.id)}
            className={`rounded-xl border p-4 text-left transition ${
              m.id === activeMerchantId ? 'border-emerald-500 bg-emerald-50/40' : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">{m.businessName}</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">{m.status}</span>
            </div>
            <div className="mt-1 text-xs text-slate-500">Tier: {m.verificationTier.replace(/_/g, ' ')}</div>
          </button>
        ))}
      </div>

      {activeMerchantId && insights.data && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <BarChart3 className="h-5 w-5 text-emerald-600" />
            7-Day Insights (since {insights.data.since})
          </h2>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Top listings</h3>
              {!insights.data.topListings.length ? (
                <p className="mt-2 text-xs text-slate-500">No views recorded yet.</p>
              ) : (
                <ul className="mt-2 space-y-2 text-sm">
                  {insights.data.topListings.slice(0, 5).map((item) => (
                    <li key={item.listingId} className="flex justify-between">
                      <span className="truncate text-slate-800">{item.nameEn}</span>
                      <span className="shrink-0 text-xs text-slate-500">{item.views} views</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Priced above market</h3>
              {!insights.data.aboveMarket.length ? (
                <p className="mt-2 text-xs text-slate-500">All your active listings are competitively priced.</p>
              ) : (
                <ul className="mt-2 space-y-2 text-sm">
                  {insights.data.aboveMarket.slice(0, 5).map((item) => (
                    <li key={item.listingId} className="flex justify-between">
                      <span className="truncate text-slate-800">{item.nameEn}</span>
                      <span className="shrink-0 text-xs text-amber-700">
                        ${item.priceUsd} vs ${item.marketLowUsd}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
