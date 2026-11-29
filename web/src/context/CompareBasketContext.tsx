import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

export interface BasketItem {
  id: string;
  slug: string;
  nameEn: string;
  nameKm?: string | null;
  imageUrl?: string | null;
  quantity: number;
}

interface CompareBasketValue {
  items: BasketItem[];
  add: (item: Omit<BasketItem, 'quantity'>) => void;
  remove: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  clear: () => void;
  has: (id: string) => boolean;
}

const KEY = 'cc_compare_basket';
const CompareBasketContext = createContext<CompareBasketValue | null>(null);

function loadBasket(): BasketItem[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(raw) ? raw.slice(0, 12) : [];
  } catch {
    return [];
  }
}

export function CompareBasketProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<BasketItem[]>(loadBasket);

  const persist = (next: BasketItem[]) => {
    localStorage.setItem(KEY, JSON.stringify(next));
    return next;
  };

  const add = useCallback((item: Omit<BasketItem, 'quantity'>) => {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.id === item.id);
      if (idx >= 0) return persist(prev.map((i, k) => (k === idx ? { ...i, quantity: Math.min(20, i.quantity + 1) } : i)));
      if (prev.length >= 12) return prev;
      return persist([...prev, { ...item, quantity: 1 }]);
    });
  }, []);

  const remove = useCallback((id: string) => {
    setItems((prev) => persist(prev.filter((i) => i.id !== id)));
  }, []);

  const setQty = useCallback((id: string, qty: number) => {
    setItems((prev) =>
      persist(qty <= 0 ? prev.filter((i) => i.id !== id) : prev.map((i) => (i.id === id ? { ...i, quantity: Math.min(20, qty) } : i))),
    );
  }, []);

  const clear = useCallback(() => {
    setItems(persist([]));
  }, []);

  const has = useCallback((id: string) => items.some((i) => i.id === id), [items]);

  const value = useMemo(() => ({ items, add, remove, setQty, clear, has }), [items, add, remove, setQty, clear, has]);

  return <CompareBasketContext.Provider value={value}>{children}</CompareBasketContext.Provider>;
}

export function useCompareBasket() {
  const ctx = useContext(CompareBasketContext);
  if (!ctx) throw new Error('useCompareBasket must be used within CompareBasketProvider');
  return ctx;
}
