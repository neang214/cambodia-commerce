import { Link, useParams } from 'react-router-dom';
import { Check, Store } from 'lucide-react';
import { parseMerchantTab, useMerchantCenter } from '../hooks/useMerchantCenter';
import { MerchantHeader } from '../components/merchant/MerchantHeader';
import { NewBusinessForm } from '../components/merchant/NewBusinessForm';
import { InsightsPanel } from '../components/merchant/InsightsPanel';
import { BranchListingsPanel } from '../components/merchant/BranchListingsPanel';
import { BranchesPanel } from '../components/merchant/BranchesPanel';
import { PromotionsPanel } from '../components/merchant/PromotionsPanel';
import { TeamPanel } from '../components/merchant/TeamPanel';
import { VerificationPanel } from '../components/merchant/VerificationPanel';
import { BusinessSettingsPanel } from '../components/merchant/BusinessSettingsPanel';
import { MerchantReviewsPanel } from '../components/merchant/MerchantReviewsPanel';
import { SubmittedProductsPanel } from '../components/merchant/SubmittedProductsPanel';

export function MerchantPage() {
  const { section } = useParams();
  const routeTab = parseMerchantTab(section);
  const m = useMerchantCenter(routeTab);

  if (m.loading) {
    return <div className="h-64 rounded-xl bg-[var(--bg-raised)]" />;
  }

  if (!m.user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-10 text-center">
        <Store className="mx-auto h-10 w-10 text-[var(--text-muted)]" strokeWidth={1.5} />
        <h1 className="font-display mt-3 text-lg font-medium text-[var(--text-primary)]">Merchant Studio</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">Sign in to manage your businesses, branches, prices, promotions, and team</p>
        <Link
          to="/auth?redirect=/merchant"
          className="mt-5 inline-flex h-9 items-center rounded-full bg-[#1A73E8] px-5 text-sm font-medium text-white hover:bg-[#1558D6]"
        >
          Sign in
        </Link>
      </div>
    );
  }

  // Brand-new sellers with 0 businesses immediately see the create-business form (including on phones).
  const hasNoBusiness = m.merchants.isSuccess && (m.merchants.data?.data.length ?? 0) === 0;
  const activeTab = hasNoBusiness ? 'new' : m.tab;

  return (
    <div className="min-w-0 space-y-5">
      <MerchantHeader
        tab={activeTab}
        onTabChange={m.changeTab}
        merchants={m.merchants.data?.data}
        activeMerchantId={m.activeMerchantId}
        onSelectMerchant={m.setSelectedId}
      />

      {m.toast && (
        <div className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white">
          <Check className="h-3.5 w-3.5 text-teal-400" />
          {m.toast}
        </div>
      )}
      {m.error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{m.error}</div>}

      {activeTab === 'new' && (
        <NewBusinessForm
          businessName={m.businessName}
          onBusinessNameChange={m.setBusinessName}
          logo={m.logo}
          onLogoChange={m.setLogo}
          isPending={m.createMerchant.isPending}
          onSubmit={m.onCreate}
        />
      )}

      {activeTab === 'insights' && m.activeMerchantId && m.insights.data && (
        <InsightsPanel
          insights={m.insights.data}
          days={m.insightDays}
          onDaysChange={m.setInsightDays}
          branchId={m.insightBranchId}
          onBranchChange={m.setInsightBranchId}
          branches={m.branches.data?.data}
        />
      )}

      {activeTab === 'listings' && m.activeMerchantId && (
        <BranchListingsPanel
          branches={m.branches.data?.data}
          activeBranchId={m.activeBranchId}
          onBranchChange={m.setSelectedBranchId}
          listings={m.listings.data?.data}
          editingPrice={m.editingPrice}
          onEditingPriceChange={m.setEditingPrice}
          onSavePrice={(input) => m.updatePrice.mutate(input)}
          onConfirmPrice={(id) => m.confirmPrice.mutate(id)}
          onStockChange={(input) => m.updateStock.mutate(input)}
          onToggleActive={(input) => m.toggleListingActive.mutate(input)}
          onToast={m.showToast}
        />
      )}

      {activeTab === 'branches' && m.activeMerchantId && (
        <BranchesPanel merchantId={m.activeMerchantId} branches={m.branches.data?.data} onToast={m.showToast} />
      )}

      {activeTab === 'promotions' && m.activeMerchantId && (
        <PromotionsPanel merchantId={m.activeMerchantId} listings={m.listings.data?.data} onToast={m.showToast} />
      )}

      {activeTab === 'reviews' && m.activeMerchantId && <MerchantReviewsPanel merchantId={m.activeMerchantId} onToast={m.showToast} />}

      {activeTab === 'submissions' && m.activeMerchantId && (
        <SubmittedProductsPanel merchantId={m.activeMerchantId} onToast={m.showToast} />
      )}

      {activeTab === 'team' && m.activeMerchantId && <TeamPanel merchantId={m.activeMerchantId} onToast={m.showToast} />}

      {activeTab === 'verification' && m.activeMerchantId && (
        <VerificationPanel merchantId={m.activeMerchantId} branches={m.branches.data?.data} onToast={m.showToast} />
      )}

      {activeTab === 'settings' && m.activeMerchantId && (
        <BusinessSettingsPanel
          merchantId={m.activeMerchantId}
          onToast={m.showToast}
          onCloseBusiness={(id) => m.closeBusiness.mutate(id)}
          closing={m.closeBusiness.isPending}
        />
      )}
    </div>
  );
}
