import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useProductPage } from '../hooks/useProductPage';
import { ProductHero } from '../components/product/ProductHero';
import { OffersSection } from '../components/product/OffersSection';
import { SimilarProducts } from '../components/product/SimilarProducts';
import { PriceHistorySection } from '../components/product/PriceHistorySection';
import { t } from '../lib/i18n';
import { AlertModal } from '../components/product/AlertModal';
import { ReportModal } from '../components/ReportModal';

export function ProductPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [reportTarget, setReportTarget] = useState<{ type: 'PRODUCT' | 'LISTING'; id: string; name: string } | null>(null);
  const {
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
  } = useProductPage();

  if (product.isLoading) {
    return <div className="mx-auto h-72 max-w-6xl rounded-xl bg-[var(--bg-raised)]" />;
  }
  if (!product.data) {
    return (
      <div className="mx-auto max-w-6xl rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-sm text-[var(--text-muted)]">
        {t(locale, 'prod_notFound')}
      </div>
    );
  }

  const searchId = searchParams.get('searchId');
  const offerList = offers.data?.data ?? [];
  const cheapest = offerList[0];
  const highestUsd = offerList.length > 1 ? Math.max(...offerList.map((o) => Number(o.finalPriceUsd))) : null;
  const savingsUsd = cheapest && highestUsd ? highestUsd - Number(cheapest.finalPriceUsd) : 0;
  const onStartChat = (branchId: string) => void startChat(branchId);

  const openReport = (type: 'PRODUCT' | 'LISTING', id: string, name: string) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    setReportTarget({ type, id, name });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <ProductHero
        product={product.data}
        locale={locale}
        cheapest={cheapest}
        offerCount={offerList.length}
        savingsUsd={savingsUsd}
        alertSaved={alertSaved}
        onTrackPriceDrop={trackPriceDrop}
        onStartChat={onStartChat}
        onReportProduct={() => openReport('PRODUCT', product.data!.id, product.data!.nameEn)}
      />

      {/* Shop offers */}
      <OffersSection
        locale={locale}
        productImageUrl={product.data.media[0]?.media.url}
        productName={product.data.nameEn}
        offers={offerList}
        hasData={Boolean(offers.data)}
        isLoading={offers.isLoading}
        sort={sort}
        onSortChange={setSort}
        availableOnly={availableOnly}
        onAvailableOnlyChange={setAvailableOnly}
        searchId={searchId}
        votedIds={votedIds}
        onVote={vote}
        onStartChat={onStartChat}
        onReportListing={(offer) => openReport('LISTING', offer.listingId, `${product.data!.nameEn} at ${offer.branch.name}`)}
      />

      {/* Same or similar products that other shops sell, cheaper or dearer */}
      <SimilarProducts productKey={product.data.id} locale={locale} />

      <PriceHistorySection locale={locale} snapshots={history.data?.data} />

      {alertModalOpen && (
        <AlertModal
          productId={product.data.id}
          productName={product.data.nameEn}
          currentPriceUsd={cheapest ? Number(cheapest.finalPriceUsd) : undefined}
          currentPriceKhr={cheapest ? cheapest.finalPriceKhr : undefined}
          onClose={() => setAlertModalOpen(false)}
          onSuccess={notifyAlertSaved}
        />
      )}

      {reportTarget && (
        <ReportModal
          targetType={reportTarget.type}
          targetId={reportTarget.id}
          targetName={reportTarget.name}
          onClose={() => setReportTarget(null)}
        />
      )}
    </div>
  );
}
