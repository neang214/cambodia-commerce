import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Check,
  CheckCircle2,
  Eye,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Store,
  TrendingUp,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatKhr, formatUsd, stockLabel } from '../lib/format';
import { ImagePicker } from '../components/ImagePicker';
import type {
  Currency,
  ManagedListing,
  MerchantAccount,
  MerchantBranch,
  MerchantInsights,
  StockStatus,
} from '../types/api';

type Tab = 'insights' | 'listings' | 'new';

export function MerchantPage() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string>('');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [tab, setTab] = useState<Tab>('insights');
  const [businessName, setBusinessName] = useState('');
  const [logo, setLogo] = useState<{ id: string; url: string } | null>(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [editingPrice, setEditingPrice] = useState<{ id: string; currency: Currency; value: string } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const merchants = useQuery({
    queryKey: ['merchants', 'mine'],
    queryFn: () => api<{ data: MerchantAccount[] }>('/merchants/mine'),
    enabled: Boolean(user),
  });

  const activeMerchantId = selectedId || merchants.data?.data[0]?.id || '';

  const branches = useQuery({
    queryKey: ['merchants', activeMerchantId, 'branches'],
    queryFn: () => api<{ data: MerchantBranch[] }>(`/merchants/${activeMerchantId}/branches`),
    enabled: Boolean(user && activeMerchantId),
  });

  const activeBranchId =
    selectedBranchId && branches.data?.data.some((b) => b.id === selectedBranchId)
      ? selectedBranchId
      : branches.data?.data[0]?.id || '';

  const insights = useQuery({
    queryKey: ['merchants', activeMerchantId, 'insights'],
    queryFn: () => api<MerchantInsights>(`/merchants/${activeMerchantId}/insights`, { query: { days: 7 } }),
    enabled: Boolean(user && activeMerchantId),
  });

  const listings = useQuery({
    queryKey: ['branches', activeBranchId, 'listings', 'manage'],
    queryFn: () => api<{ data: ManagedListing[] }>(`/branches/${activeBranchId}/listings/manage`, { query: { limit: 50 } }),
    enabled: Boolean(user && activeBranchId && tab === 'listings'),
  });

  const createMerchant = useMutation({
    mutationFn: (input: { businessName: string; logoMediaId?: string }) =>
      api<MerchantAccount>('/merchants', { method: 'POST', body: input }),
    onSuccess: (created) => {
      setBusinessName('');
      setLogo(null);
      setError('');
      setSelectedId(created.id);
      setTab('insights');
      showToast(`Created ${created.businessName}`);
      queryClient.invalidateQueries({ queryKey: ['merchants', 'mine'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to create business'),
  });

  const updatePrice = useMutation({
    mutationFn: (input: { id: string; currency: Currency; price: number }) =>
      api(`/listings/${input.id}/price`, { method: 'PATCH', body: { currency: input.currency, price: input.price } }),
    onSuccess: () => {
      setEditingPrice(null);
      showToast('Price updated');
      queryClient.invalidateQueries({ queryKey: ['branches', activeBranchId, 'listings', 'manage'] });
      queryClient.invalidateQueries({ queryKey: ['merchants', activeMerchantId, 'insights'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to update price'),
  });

  const confirmPrice = useMutation({
    mutationFn: (id: string) => api(`/listings/${id}/confirm-price`, { method: 'POST', body: {} }),
    onSuccess: () => {
      showToast('Price freshness confirmed');
      queryClient.invalidateQueries({ queryKey: ['branches', activeBranchId, 'listings', 'manage'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Updated less than 12h ago'),
  });

  const updateStock = useMutation({
    mutationFn: ({ id, stockStatus }: { id: string; stockStatus: StockStatus }) =>
      api(`/listings/${id}/stock`, { method: 'PATCH', body: { stockStatus } }),
    onSuccess: () => {
      showToast('Stock updated');
      queryClient.invalidateQueries({ queryKey: ['branches', activeBranchId, 'listings', 'manage'] });
    },
  });

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />;
  }

  if (!user) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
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

  const totalViews = insights.data?.daily.reduce((s, d) => s + d.views, 0) ?? 0;
  const totalShares = insights.data?.daily.reduce((s, d) => s + d.chatShares, 0) ?? 0;
  const aboveMarketCount = insights.data?.aboveMarket.length ?? 0;

  return (
    <div className="min-w-0 space-y-5">
      {/* Header + Business Switcher */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold text-slate-900 sm:text-2xl">Merchant Center</h1>
            <p className="truncate text-xs text-slate-500 sm:text-sm">
              Manage your shops, live prices, stock, and 7-day insights.
            </p>
          </div>

          <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
            {(
              [
                ['insights', 'Insights'],
                ['listings', 'Prices & Stock'],
                ['new', 'New Business'],
              ] as const
            ).map(([tKey, label]) => (
              <button
                key={tKey}
                type="button"
                onClick={() => {
                  setTab(tKey);
                  setError('');
                }}
                className={`rounded-lg px-3 py-1.5 transition ${
                  tab === tKey ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Business cards */}
        {!!merchants.data?.data.length && (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {merchants.data.data.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedId(m.id)}
                className={`flex min-w-0 items-center justify-between gap-2 rounded-xl border p-3 text-left transition ${
                  m.id === activeMerchantId
                    ? 'border-emerald-500 bg-emerald-50/50 ring-1 ring-emerald-200'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-slate-900">{m.businessName}</div>
                  <div className="truncate text-[11px] text-slate-500">
                    {m.verificationTier.replace(/_/g, ' ')}
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                  {m.status}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {toast && (
        <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white">
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>
      )}

      {/* TAB: New Business */}
      {tab === 'new' && (
        <form onSubmit={onCreate} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs md:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <label className="block text-xs font-medium text-slate-700">Business name</label>
            <input
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Phnom Penh Organic"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={createMerchant.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {createMerchant.isPending ? 'Creating…' : 'Create business'}
            </button>
          </div>
          <ImagePicker value={logo} onChange={setLogo} label="Business logo (optional)" />
        </form>
      )}

      {/* TAB: Insights */}
      {tab === 'insights' && activeMerchantId && insights.data && (
        <section className="min-w-0 space-y-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex min-w-0 items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
              <BarChart3 className="h-5 w-5 shrink-0 text-emerald-600" />
              <span className="truncate">7-Day Insights (since {insights.data.since})</span>
            </h2>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            <div className="min-w-0 rounded-xl bg-slate-50 p-3 sm:p-4">
              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <Eye className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span className="truncate">Views</span>
              </div>
              <div className="mt-1 truncate text-lg font-bold text-slate-900 sm:text-2xl">{totalViews}</div>
            </div>
            <div className="min-w-0 rounded-xl bg-slate-50 p-3 sm:p-4">
              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <MessageSquare className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                <span className="truncate">Chat Shares</span>
              </div>
              <div className="mt-1 truncate text-lg font-bold text-slate-900 sm:text-2xl">{totalShares}</div>
            </div>
            <div className="min-w-0 rounded-xl bg-slate-50 p-3 sm:p-4">
              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <TrendingUp className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span className="truncate">Above Market</span>
              </div>
              <div className="mt-1 truncate text-lg font-bold text-amber-700 sm:text-2xl">{aboveMarketCount}</div>
            </div>
          </div>

          {/* Insights lists — strictly min-w-0 + overflow-hidden so text truncates cleanly on mobile */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="min-w-0 overflow-hidden rounded-xl bg-slate-50 p-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Top listings</h3>
              {!insights.data.topListings.length ? (
                <p className="mt-2 text-xs text-slate-500">No views recorded yet.</p>
              ) : (
                <ul className="mt-2.5 space-y-2 text-sm">
                  {insights.data.topListings.slice(0, 6).map((item) => (
                    <li key={item.listingId} className="flex min-w-0 items-center justify-between gap-3">
                      <span className="min-w-0 flex-1 truncate text-slate-800" title={item.nameEn}>
                        {item.nameEn}
                      </span>
                      <span className="shrink-0 whitespace-nowrap text-xs font-medium text-slate-500">
                        {item.views} views
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="min-w-0 overflow-hidden rounded-xl bg-slate-50 p-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Priced above market</h3>
              {!insights.data.aboveMarket.length ? (
                <p className="mt-2 text-xs text-slate-500">All your active listings are competitively priced.</p>
              ) : (
                <ul className="mt-2.5 space-y-2 text-sm">
                  {insights.data.aboveMarket.slice(0, 6).map((item) => (
                    <li key={item.listingId} className="flex min-w-0 items-center justify-between gap-3">
                      <span className="min-w-0 flex-1 truncate text-slate-800" title={item.nameEn}>
                        {item.nameEn}
                      </span>
                      <span className="shrink-0 whitespace-nowrap rounded-md bg-amber-100/80 px-2 py-0.5 text-xs font-semibold text-amber-800">
                        {formatUsd(item.priceUsd)} vs {formatUsd(item.marketLowUsd)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TAB: Branches & Quick Price/Stock Manager */}
      {tab === 'listings' && activeMerchantId && (
        <section className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Package className="h-5 w-5 text-emerald-600" />
              Branch Listings
            </h2>

            {!!branches.data?.data.length && (
              <select
                value={activeBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="max-w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                {branches.data.data.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {!listings.data?.data.length ? (
            <p className="text-xs text-slate-500">No listings found for this branch.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {listings.data.data.map((l) => {
                const badge = stockLabel(l.stockStatus);
                const isEditing = editingPrice?.id === l.id;
                return (
                  <div key={l.id} className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-900">{l.product.nameEn}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-emerald-700">
                          {l.originalCurrency === 'USD' ? formatUsd(l.priceUsd) : formatKhr(l.priceKhr)}
                        </span>
                        <span>·</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ${badge.className}`}>
                          {badge.text}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const n = Number(editingPrice.value);
                            if (n > 0) updatePrice.mutate({ id: l.id, currency: editingPrice.currency, price: n });
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <select
                            value={editingPrice.currency}
                            onChange={(e) => setEditingPrice({ ...editingPrice, currency: e.target.value as Currency })}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                          >
                            <option value="USD">USD</option>
                            <option value="KHR">KHR</option>
                          </select>
                          <input
                            type="number"
                            step="any"
                            value={editingPrice.value}
                            onChange={(e) => setEditingPrice({ ...editingPrice, value: e.target.value })}
                            className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPrice(null)}
                            className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingPrice({
                                id: l.id,
                                currency: l.originalCurrency,
                                value: l.originalCurrency === 'USD' ? String(l.priceUsd) : String(l.priceKhr),
                              })
                            }
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Edit price
                          </button>
                          <button
                            type="button"
                            onClick={() => confirmPrice.mutate(l.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                            title="Confirm price is still current"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Confirm
                          </button>
                          <select
                            aria-label="Stock status"
                            value={l.stockStatus}
                            onChange={(e) => updateStock.mutate({ id: l.id, stockStatus: e.target.value as StockStatus })}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700"
                          >
                            <option value="IN_STOCK">In stock</option>
                            <option value="LOW_STOCK">Low stock</option>
                            <option value="OUT_OF_STOCK">Out of stock</option>
                            <option value="PREORDER">Preorder</option>
                          </select>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {branches.data?.data.length === 0 && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <RefreshCw className="h-3.5 w-3.5" />
              No branches yet for this business.
            </div>
          )}
        </section>
      )}
    </div>
  );
}
