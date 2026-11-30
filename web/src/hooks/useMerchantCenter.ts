import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { Currency, ManagedListing, MerchantAccount, MerchantBranch, MerchantInsights, StockStatus } from '../types/api';

export type MerchantTab =
  'insights' | 'listings' | 'branches' | 'promotions' | 'reviews' | 'submissions' | 'team' | 'verification' | 'settings' | 'new';

const VALID_TABS = new Set<MerchantTab>([
  'insights',
  'listings',
  'branches',
  'promotions',
  'reviews',
  'submissions',
  'team',
  'verification',
  'settings',
  'new',
]);

export function parseMerchantTab(section: string | undefined): MerchantTab {
  return section && VALID_TABS.has(section as MerchantTab) ? (section as MerchantTab) : 'insights';
}

export interface EditingPrice {
  id: string;
  currency: Currency;
  value: string;
}

export interface MediaRef {
  id: string;
  url: string;
}

export function useMerchantCenter(routeTab: MerchantTab = 'insights') {
  const { user, loading, refreshUser } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string>('');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [insightDays, setInsightDays] = useState<7 | 30>(7);
  const [insightBranchId, setInsightBranchId] = useState('');
  const tab = routeTab;
  const [businessName, setBusinessName] = useState('');
  const [logo, setLogo] = useState<MediaRef | null>(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [editingPrice, setEditingPrice] = useState<EditingPrice | null>(null);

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
    selectedBranchId && branches.data?.data.some((b) => b.id === selectedBranchId) ? selectedBranchId : branches.data?.data[0]?.id || '';

  const insights = useQuery({
    queryKey: ['merchants', activeMerchantId, 'insights', insightDays, insightBranchId],
    queryFn: () =>
      api<MerchantInsights>(`/merchants/${activeMerchantId}/insights`, {
        query: { days: insightDays, branchId: insightBranchId || undefined },
      }),
    enabled: Boolean(user && activeMerchantId),
  });

  const listings = useQuery({
    queryKey: ['branches', activeBranchId, 'listings', 'manage'],
    queryFn: () => api<{ data: ManagedListing[] }>(`/branches/${activeBranchId}/listings/manage`, { query: { limit: 50 } }),
    enabled: Boolean(user && activeBranchId && (tab === 'listings' || tab === 'promotions')),
  });

  const createMerchant = useMutation({
    mutationFn: (input: { businessName: string; logoMediaId?: string }) =>
      api<MerchantAccount>('/merchants', { method: 'POST', body: input }),
    onSuccess: (created) => {
      setBusinessName('');
      setLogo(null);
      setError('');
      setSelectedId(created.id);
      navigate('/merchant');
      showToast(`Created ${created.businessName}`);
      void refreshUser();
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

  const toggleListingActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => api(`/listings/${id}`, { method: 'PATCH', body: { isActive } }),
    onSuccess: (_d, vars) => {
      showToast(vars.isActive ? 'Listing restored' : 'Listing hidden');
      queryClient.invalidateQueries({ queryKey: ['branches', activeBranchId, 'listings', 'manage'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not update listing'),
  });

  const closeBusiness = useMutation({
    mutationFn: (merchantId: string) => api(`/merchants/${merchantId}/close`, { method: 'POST', body: {} }),
    onSuccess: () => {
      setSelectedId('');
      showToast('Business closed');
      queryClient.invalidateQueries({ queryKey: ['merchants', 'mine'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not close business'),
  });

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) return;
    createMerchant.mutate({ businessName: businessName.trim(), logoMediaId: logo?.id });
  };

  const changeTab = (next: MerchantTab) => {
    setError('');
    navigate(next === 'insights' ? '/merchant' : `/merchant/${next}`);
  };

  return {
    user,
    loading,
    tab,
    changeTab,
    businessName,
    setBusinessName,
    logo,
    setLogo,
    error,
    toast,
    showToast,
    editingPrice,
    setEditingPrice,
    setSelectedId,
    setSelectedBranchId,
    merchants,
    activeMerchantId,
    branches,
    activeBranchId,
    insightDays,
    setInsightDays,
    insightBranchId,
    setInsightBranchId,
    insights,
    listings,
    createMerchant,
    updatePrice,
    confirmPrice,
    updateStock,
    toggleListingActive,
    closeBusiness,
    onCreate,
  };
}
