import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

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
  const [state, setState] = useState<FavoritesState>(loadFavorites);

  const persist = useCallback((updater: (prev: FavoritesState) => FavoritesState) => {
    setState((prev) => {
      const next = updater(prev);
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const toggleProduct = useCallback(
    (p: FavoriteProduct) => {
      persist((prev) => {
        const exists = prev.products.some((x) => x.id === p.id);
        return {
          ...prev,
          products: exists ? prev.products.filter((x) => x.id !== p.id) : [p, ...prev.products].slice(0, 100),
        };
      });
    },
    [persist],
  );

  const toggleBranch = useCallback(
    (b: FavoriteBranch) => {
      persist((prev) => {
        const exists = prev.branches.some((x) => x.id === b.id);
        return {
          ...prev,
          branches: exists ? prev.branches.filter((x) => x.id !== b.id) : [b, ...prev.branches].slice(0, 100),
        };
      });
    },
    [persist],
  );

  const value = useMemo<FavoritesContextValue>(
    () => ({
      ...state,
      isProductSaved: (id) => state.products.some((p) => p.id === id),
      isBranchSaved: (id) => state.branches.some((b) => b.id === id),
      toggleProduct,
      toggleBranch,
    }),
    [state, toggleProduct, toggleBranch],
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites must be used within FavoritesProvider');
  return ctx;
}
