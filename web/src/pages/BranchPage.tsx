import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Clock, MapPin, MessageCircle, Phone, Send, Star } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatMinuteOfDay, stockLabel } from '../lib/format';
import { localizedName, t } from '../lib/i18n';
import { PriceTag } from '../components/PriceTag';
import type { BranchDetail, BranchListingItem, ChatRoom } from '../types/api';

const DAYS = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function BranchPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const { locale, user } = useAuth();

  const branch = useQuery({
    queryKey: ['branch', idOrSlug],
    queryFn: () => api<BranchDetail>(`/branches/${idOrSlug}`),
    enabled: Boolean(idOrSlug),
  });

  const listings = useQuery({
    queryKey: ['branch', branch.data?.id, 'listings'],
    queryFn: () => api<{ data: BranchListingItem[] }>(`/branches/${branch.data!.id}/listings`, { auth: false }),
    enabled: Boolean(branch.data?.id),
  });

  const startChat = async () => {
    if (!branch.data) return;
    if (!user) {
      navigate('/auth');
      return;
    }
    const room = await api<ChatRoom>('/chat/rooms', { method: 'POST', body: { branchId: branch.data.id } });
    navigate(`/chat?roomId=${room.id}`);
  };

  if (branch.isLoading) return <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />;
  if (!branch.data) {
    return <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-600">Shop not found.</div>;
  }

  const b = branch.data;

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">{localizedName(locale, b.name, b.nameKm)}</h1>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  b.isOpenNow ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {b.isOpenNow ? t(locale, 'openNow') : t(locale, 'closed')}
              </span>
            </div>
            <p className="flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin className="h-4 w-4 text-slate-400" />
              {b.addressLine}
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              {b.phone && (
                <a href={`tel:${b.phone}`} className="inline-flex items-center gap-1 hover:text-emerald-700">
                  <Phone className="h-3.5 w-3.5" />
                  {b.phone}
                </a>
              )}
              {b.telegramUrl && (
                <a href={b.telegramUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sky-600 hover:underline">
                  <Send className="h-3.5 w-3.5" />
                  Telegram
                </a>
              )}
              {b.ratingCount > 0 && (
                <span className="inline-flex items-center gap-1 text-amber-600">
                  <Star className="h-3.5 w-3.5 fill-amber-400" />
                  {b.ratingAvg} ({b.ratingCount})
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void startChat()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            {t(locale, 'startChat')}
          </button>
        </div>

        {b.hours.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <h2 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Clock className="h-3.5 w-3.5" />
              Opening hours (Phnom Penh time)
            </h2>
            <div className="flex flex-wrap gap-2 text-xs text-slate-700">
              {b.hours.map((h, i) => (
                <span key={i} className="rounded-lg bg-slate-50 px-2.5 py-1 ring-1 ring-slate-200/80">
                  <strong>{DAYS[h.dayOfWeek]}</strong> {formatMinuteOfDay(h.openMinute)}–{formatMinuteOfDay(h.closeMinute)}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Products at this shop</h2>
        {listings.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-xl bg-slate-200/70" />
            ))}
          </div>
        ) : !listings.data?.data.length ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No active listings yet.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {listings.data.data.map((l) => {
              const badge = stockLabel(l.stockStatus);
              return (
                <Link
                  key={l.id}
                  to={`/products/${l.product.slug}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 hover:border-emerald-300"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-900">
                      {localizedName(locale, l.product.nameEn, l.product.nameKm)}
                    </div>
                    <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${badge.className}`}>
                      {badge.text}
                    </span>
                  </div>
                  <PriceTag
                    priceUsd={l.finalPriceUsd}
                    priceKhr={l.finalPriceKhr}
                    originalUsd={l.priceUsd}
                    originalKhr={l.priceKhr}
                    size="sm"
                  />
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
