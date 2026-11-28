import { Link } from 'react-router-dom';
import { Check, Store } from 'lucide-react';
import { useMerchantCenter } from '../hooks/useMerchantCenter';
import { MerchantHeader } from '../components/merchant/MerchantHeader';
import { NewBusinessForm } from '../components/merchant/NewBusinessForm';
import { InsightsPanel } from '../components/merchant/InsightsPanel';
import { BranchListingsPanel } from '../components/merchant/BranchListingsPanel';

export function MerchantPage() {
  const m = useMerchantCenter();

  if (m.loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />;
  }

  if (!m.user) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
        <Store className="mx-auto h-10 w-10 text-slate-300" />
        <p className="mt-3 text-sm text-slate-600">Sign in to manage your businesses, branches, prices, and analytics.</p>
        <Link to="/auth" className="mt-4 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white">
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-5">
      {/* Header + Business Switcher */}
      <MerchantHeader
        tab={m.tab}
        onTabChange={m.changeTab}
        merchants={m.merchants.data?.data}
        activeMerchantId={m.activeMerchantId}
        onSelectMerchant={m.setSelectedId}
      />

      {m.toast && (
        <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white">
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          {m.toast}
        </div>
      )}
      {m.error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{m.error}</div>}

      {/* TAB: New Business */}
      {m.tab === 'new' && (
        <NewBusinessForm
          businessName={m.businessName}
          onBusinessNameChange={m.setBusinessName}
          logo={m.logo}
          onLogoChange={m.setLogo}
          isPending={m.createMerchant.isPending}
          onSubmit={m.onCreate}
        />
      )}

      {/* TAB: Insights */}
      {m.tab === 'insights' && m.activeMerchantId && m.insights.data && <InsightsPanel insights={m.insights.data} />}

      {/* TAB: Branches & Quick Price/Stock Manager */}
      {m.tab === 'listings' && m.activeMerchantId && (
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
        />
      )}
    </div>
  );
}
