import { Link } from 'react-router-dom';
import { Heart, MapPin, ShoppingBasket, Store, Tag, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { useCompareBasket } from '../context/CompareBasketContext';
import { localizedName } from '../lib/i18n';

export function SavedPage() {
  const { locale } = useAuth();
  const { products, branches, toggleProduct, toggleBranch } = useFavorites();
  const { add, has } = useCompareBasket();

  const compareAll = () => {
    for (const p of products) {
      if (!has(p.id)) add({ id: p.id, slug: p.slug, nameEn: p.nameEn, nameKm: p.nameKm, imageUrl: p.imageUrl ?? null });
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-medium text-[var(--text-primary)]">
            <Heart className="h-5 w-5 fill-rose-500 text-rose-500" strokeWidth={1.5} />
            Saved items &amp; shops
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Your bookmarked products and local storefronts</p>
        </div>

        {products.length > 0 && (
          <Link
            to="/compare"
            onClick={compareAll}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1A73E8] px-4 text-xs font-medium text-white hover:bg-[#1558D6]"
          >
            <ShoppingBasket className="h-4 w-4" strokeWidth={1.5} />
            Compare saved products
          </Link>
        )}
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-[var(--text-primary)]">Saved products ({products.length})</h2>
        {!products.length ? (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-center text-sm text-[var(--text-muted)]">
            No saved products yet. Tap the heart icon on any product to bookmark it.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3.5"
              >
                <Link to={`/products/${p.slug}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--bg-raised)]">
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt={p.nameEn} className="h-full w-full object-cover" />
                    ) : (
                      <Tag className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                    )}
                  </span>
                  <span className="line-clamp-2 text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-ink)]">
                    {localizedName(locale, p.nameEn, p.nameKm)}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => toggleProduct(p)}
                  aria-label={`Remove ${p.nameEn}`}
                  className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-[var(--text-primary)]">Saved shops ({branches.length})</h2>
        {!branches.length ? (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-center text-sm text-[var(--text-muted)]">
            No saved shops yet. Tap the heart icon on any shop page to bookmark it.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {branches.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4"
              >
                <Link to={`/branches/${b.slug}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-ink)]">
                    <Store className="h-4 w-4" strokeWidth={1.5} />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-ink)]">
                      {localizedName(locale, b.name, b.nameKm)}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                      <MapPin className="h-3 w-3" strokeWidth={1.5} />
                      View shop catalog
                    </div>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => toggleBranch(b)}
                  aria-label={`Remove ${b.name}`}
                  className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
