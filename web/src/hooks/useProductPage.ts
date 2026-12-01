import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { t } from '../lib/i18n';
import type { ChatRoom, PriceSnapshot, ProductDetail, ProductOffer } from '../types/api';

export type OfferSort = 'price' | 'freshness';
export type VoteType = 'VERIFIED' | 'OUTDATED';

export function useProductPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const { locale, user } = useAuth();
  const [sort, setSort] = useState<OfferSort>('price');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [alertSaved, setAlertSaved] = useState('');
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [votedIds, setVotedIds] = useState<Record<string, string>>({});

  const product = useQuery({
    queryKey: ['product', idOrSlug],
    queryFn: () => api<ProductDetail>(`/products/${idOrSlug}`),
    enabled: Boolean(idOrSlug),
  });

  const offers = useQuery({
    queryKey: ['product', idOrSlug, 'prices', sort, availableOnly],
    queryFn: () =>
      api<{ data: ProductOffer[] }>(`/products/${idOrSlug}/prices`, {
        query: { sort, available: availableOnly ? 'true' : undefined },
        auth: false,
      }),
    enabled: Boolean(idOrSlug),
  });

  const cheapestListingId = offers.data?.data[0]?.listingId;

  const history = useQuery({
    queryKey: ['listing', cheapestListingId, 'history'],
    queryFn: () => api<{ data: PriceSnapshot[] }>(`/listings/${cheapestListingId}/price-history`, { auth: false }),
    enabled: Boolean(cheapestListingId),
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
      setAlertSaved(err instanceof ApiError ? err.message : t(locale, 'prod_couldNotChat'));
      setTimeout(() => setAlertSaved(''), 3500);
    }
  };

  const trackPriceDrop = () => {
    if (!user) return navigate('/auth');
    setAlertModalOpen(true);
  };

  const notifyAlertSaved = (msg: string) => {
    setAlertSaved(msg);
    setTimeout(() => setAlertSaved(''), 3500);
  };

  const vote = (listingId: string, type: VoteType) => {
    if (!user) return navigate('/auth');
    votePrice.mutate({ listingId, type });
  };

  return {
    user,
    locale,
    sort,
    setSort,
    availableOnly,
    setAvailableOnly,
    alertSaved,
    alertModalOpen,
    setAlertModalOpen,
    notifyAlertSaved,
    votedIds,
    product,
    offers,
    history,
    startChat,
    trackPriceDrop,
    vote,
  };
}
