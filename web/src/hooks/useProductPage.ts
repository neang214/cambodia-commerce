import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { ChatRoom, PriceSnapshot, ProductDetail, ProductOffer } from '../types/api';

export type OfferSort = 'price' | 'freshness';
export type VoteType = 'VERIFIED' | 'OUTDATED';

export function useProductPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { locale, user } = useAuth();
  const [sort, setSort] = useState<OfferSort>('price');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [alertSaved, setAlertSaved] = useState('');
  const [votedIds, setVotedIds] = useState<Record<string, string>>({});

  const product = useQuery({
    queryKey: ['product', idOrSlug],
    queryFn: () => api<ProductDetail>(`/products/${idOrSlug}`),
    enabled: Boolean(idOrSlug),
  });

  const offers = useQuery({
    queryKey: ['product', product.data?.id, 'prices', sort, availableOnly],
    queryFn: () =>
      api<{ data: ProductOffer[] }>(`/products/${product.data!.id}/prices`, {
        query: { sort, available: availableOnly ? 'true' : undefined },
        auth: false,
      }),
    enabled: Boolean(product.data?.id),
  });

  const cheapestListingId = offers.data?.data[0]?.listingId;

  const history = useQuery({
    queryKey: ['listing', cheapestListingId, 'history'],
    queryFn: () => api<{ data: PriceSnapshot[] }>(`/listings/${cheapestListingId}/price-history`, { auth: false }),
    enabled: Boolean(cheapestListingId),
  });

  const createAlert = useMutation({
    mutationFn: (type: 'PRICE_DROP' | 'RESTOCK') => api('/me/alerts', { method: 'POST', body: { productId: product.data!.id, type } }),
    onSuccess: (_data, type) => {
      void queryClient.invalidateQueries({ queryKey: ['me', 'alerts'] });
      setAlertSaved(type === 'PRICE_DROP' ? 'Price-drop alert active' : 'Restock alert active');
      setTimeout(() => setAlertSaved(''), 3000);
    },
    onError: (err) => setAlertSaved(err instanceof ApiError ? err.message : 'Could not set alert'),
  });

  const votePrice = useMutation({
    mutationFn: ({ listingId, type }: { listingId: string; type: VoteType }) =>
      api(`/listings/${listingId}/votes`, { method: 'POST', body: { type } }),
    onSuccess: (_data, vars) => {
      setVotedIds((prev) => ({ ...prev, [vars.listingId]: vars.type }));
    },
  });

  const startChat = async (branchId: string) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      const room = await api<ChatRoom>('/chat/rooms', { method: 'POST', body: { branchId } });
      navigate(`/chat?roomId=${room.id}`);
    } catch (err) {
      setAlertSaved(err instanceof ApiError ? err.message : 'Could not start chat');
      setTimeout(() => setAlertSaved(''), 3500);
    }
  };

  const trackPriceDrop = () => {
    if (!user) return navigate('/auth');
    createAlert.mutate('PRICE_DROP');
  };

  const vote = (listingId: string, type: VoteType) => {
    if (!user) return navigate('/auth');
    votePrice.mutate({ listingId, type });
  };

  return {
    locale,
    sort,
    setSort,
    availableOnly,
    setAvailableOnly,
    alertSaved,
    votedIds,
    product,
    offers,
    history,
    startChat,
    trackPriceDrop,
    vote,
  };
}
