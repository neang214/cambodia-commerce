import { Link } from 'react-router-dom';
import { Check, Store } from 'lucide-react';
import { useMerchantCenter } from '../hooks/useMerchantCenter';
import { MerchantHeader } from '../components/merchant/MerchantHeader';
import { NewBusinessForm } from '../components/merchant/NewBusinessForm';
import { InsightsPanel } from '../components/merchant/InsightsPanel';
import { BranchListingsPanel } from '../components/merchant/BranchListingsPanel';
import { BranchesPanel } from '../components/merchant/BranchesPanel';
import { PromotionsPanel } from '../components/merchant/PromotionsPanel';
import { TeamPanel } from '../components/merchant/TeamPanel';
import { VerificationPanel } from '../components/merchant/VerificationPanel';

export function MerchantPage() {
  const m = useMerchantCenter();

  if (m.loading) {
    return <div className="h-64 rounded-xl bg-[var(--bg-raised)]" />;
  }

  if (!m.user) {
    return (
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-10 text-center">
        <Store className="mx-auto h-10 w-10 text-[var(--text-muted)]" strokeWidth={1.5} />
        <p className="mt-3 text-sm text-[var(--text-muted)]">Sign in to manage your businesses, branches, prices, promotions, and team</p>
        <Link
          to="/auth"
          className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#0F766E] px-5 text-sm font-medium text-white hover:bg-[#0D5E57]"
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

      {activeTab === 'insights' && m.activeMerchantId && m.insights.data && <InsightsPanel insights={m.insights.data} />}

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

      {activeTab === 'team' && m.activeMerchantId && <TeamPanel merchantId={m.activeMerchantId} onToast={m.showToast} />}

      {activeTab === 'verification' && m.activeMerchantId && (
        <VerificationPanel merchantId={m.activeMerchantId} branches={m.branches.data?.data} onToast={m.showToast} />
      )}
    </div>
  );
}
