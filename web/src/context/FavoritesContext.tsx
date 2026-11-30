import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';

export interface FavoriteProduct {
  id: string;
  slug: string;
  nameEn: string;
  nameKm: string | null;
  imageUrl?: string | null;
}

export interface FavoriteBranch {
  id: string;
  slug: string;
  name: string;
  nameKm: string | null;
}

interface FavoritesState {
  products: FavoriteProduct[];
  branches: FavoriteBranch[];
}

interface FavoritesContextValue extends FavoritesState {
  isProductSaved: (id: string) => boolean;
  isBranchSaved: (id: string) => boolean;
  toggleProduct: (p: FavoriteProduct) => void;
  toggleBranch: (b: FavoriteBranch) => void;
}

const KEY = 'cc_favorites';
const FavoritesContext = createContext<FavoritesContextValue | null>(null);

function loadFavorites(): FavoritesState {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      products: Array.isArray(raw.products) ? raw.products : [],
      branches: Array.isArray(raw.branches) ? raw.branches : [],
    };
  } catch {
    return { products: [], branches: [] };
  }
}

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [guestState, setGuestState] = useState<FavoritesState>(loadFavorites);
  const syncedUserId = useRef<string | null>(null);

  const cloudQuery = useQuery({
    queryKey: ['me', 'favorites', user?.id],
    queryFn: () => api<FavoritesState>('/me/favorites'),
    enabled: Boolean(user),
    staleTime: 2 * 60_000,
  });

  // Push any guest bookmarks to the account on sign-in, once per user session.
  useEffect(() => {
    if (!user) {
      syncedUserId.current = null;
      return;
    }
    if (syncedUserId.current === user.id) return;
    syncedUserId.current = user.id;

    const pending = loadFavorites();
    if (!pending.products.length && !pending.branches.length) return;

    void api('/me/favorites/sync', {
      method: 'POST',
      body: {
        productIds: pending.products.map((p) => p.id),
        branchIds: pending.branches.map((b) => b.id),
      },
    })
      .then(() => {
        localStorage.removeItem(KEY);
        void queryClient.invalidateQueries({ queryKey: ['me', 'favorites', user.id] });
      })
      .catch(() => {});
  }, [user, queryClient]);

  const productMut = useMutation({
    mutationFn: ({ id, saved }: { id: string; saved: boolean }) =>
      api(`/me/favorites/products/${id}`, { method: saved ? 'DELETE' : 'PUT', ...(saved ? {} : { body: {} }) }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['me', 'favorites', user?.id] }),
  });

  const branchMut = useMutation({
    mutationFn: ({ id, saved }: { id: string; saved: boolean }) =>
      api(`/me/favorites/branches/${id}`, { method: saved ? 'DELETE' : 'PUT', ...(saved ? {} : { body: {} }) }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['me', 'favorites', user?.id] }),
  });

  const persistGuest = useCallback((updater: (prev: FavoritesState) => FavoritesState) => {
    setGuestState((prev) => {
      const next = updater(prev);
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const activeState: FavoritesState = user ? (cloudQuery.data ?? guestState) : guestState;

  const toggleProduct = useCallback(
    (p: FavoriteProduct) => {
      if (!user) {
        persistGuest((prev) => {
          const exists = prev.products.some((x) => x.id === p.id);
          return {
            ...prev,
            products: exists ? prev.products.filter((x) => x.id !== p.id) : [p, ...prev.products].slice(0, 100),
          };
        });
        return;
      }

      const key = ['me', 'favorites', user.id];
      const current = queryClient.getQueryData<FavoritesState>(key) ?? { products: [], branches: [] };
      const exists = current.products.some((x) => x.id === p.id);
      queryClient.setQueryData<FavoritesState>(key, {
        ...current,
        products: exists ? current.products.filter((x) => x.id !== p.id) : [p, ...current.products].slice(0, 100),
      });
      productMut.mutate({ id: p.id, saved: exists });
    },
    [user, persistGuest, queryClient, productMut],
  );

  const toggleBranch = useCallback(
    (b: FavoriteBranch) => {
      if (!user) {
        persistGuest((prev) => {
          const exists = prev.branches.some((x) => x.id === b.id);
          return {
            ...prev,
            branches: exists ? prev.branches.filter((x) => x.id !== b.id) : [b, ...prev.branches].slice(0, 100),
          };
        });
        return;
      }

      const key = ['me', 'favorites', user.id];
      const current = queryClient.getQueryData<FavoritesState>(key) ?? { products: [], branches: [] };
      const exists = current.branches.some((x) => x.id === b.id);
      queryClient.setQueryData<FavoritesState>(key, {
        ...current,
        branches: exists ? current.branches.filter((x) => x.id !== b.id) : [b, ...current.branches].slice(0, 100),
      });
      branchMut.mutate({ id: b.id, saved: exists });
    },
    [user, persistGuest, queryClient, branchMut],
  );

  const value = useMemo<FavoritesContextValue>(
    () => ({
      ...activeState,
      isProductSaved: (id) => activeState.products.some((p) => p.id === id),
      isBranchSaved: (id) => activeState.branches.some((b) => b.id === id),
      toggleProduct,
      toggleBranch,
    }),
    [activeState, toggleProduct, toggleBranch],
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites must be used within FavoritesProvider');
  return ctx;
}
