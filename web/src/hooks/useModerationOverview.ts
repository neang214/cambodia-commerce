import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { isModOrAdmin } from '../lib/roles';
import { useAuth } from '../context/AuthContext';

export interface ModerationOverview {
  pendingProducts: number;
  pendingMerchants: number;
  pendingVerifications: number;
  openReports: number;
  pendingPriceVotes: number;
  totalUsers?: number;
  activeMerchants?: number;
  activeBranches?: number;
  activeListings?: number;
}

/** Shared moderation queue counters and system KPIs for Admin Console layouts. */
export function useModerationOverview() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['moderation', 'overview'],
    queryFn: () => api<ModerationOverview>('/moderation/overview'),
    enabled: isModOrAdmin(user),
    refetchInterval: 45_000,
    staleTime: 20_000,
  });
}
