import { Plus } from 'lucide-react';
import type { MerchantTab } from '../../hooks/useMerchantCenter';
import type { MerchantAccount } from '../../types/api';

interface MerchantHeaderProps {
  tab: MerchantTab;
  onTabChange: (tab: MerchantTab) => void;
  merchants: MerchantAccount[] | undefined;
  activeMerchantId: string;
  onSelectMerchant: (id: string) => void;
}

const TABS = [
  ['insights', 'Insights'],
  ['listings', 'Prices & Stock'],
  ['branches', 'Branches'],
  ['promotions', 'Promotions'],
  ['reviews', 'Reviews'],
  ['submissions', 'Products'],
  ['team', 'Team'],
  ['verification', 'Verify'],
  ['settings', 'Profile'],
  ['new', '+ Business'],
] as const;

export function MerchantHeader({ tab, onTabChange, merchants, activeMerchantId, onSelectMerchant }: MerchantHeaderProps) {
  return (
    <div className="space-y-4 border-b border-[var(--border-hairline)] pb-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="font-display truncate text-2xl font-medium text-[var(--text-primary)]">Merchant Center</h1>
            <p className="mt-1 truncate text-xs text-[var(--text-muted)] sm:text-sm">
              Manage shops, live prices, stock, and 7-day activity
            </p>
          </div>
          <button
            type="button"
            onClick={() => onTabChange('new')}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#1A73E8] px-3 text-xs font-medium text-white hover:bg-[#1558D6] sm:hidden"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            Business
          </button>
        </div>

        <div className="no-scrollbar flex max-w-full overflow-x-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5 text-xs font-medium md:hidden">
          {TABS.map(([tKey, label]) => (
            <button
              key={tKey}
              type="button"
              onClick={() => onTabChange(tKey)}
              className={`h-8 shrink-0 whitespace-nowrap rounded-md px-3 transition-colors ${
                tab === tKey
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {!!merchants?.length && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {merchants.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMerchant(m.id)}
              className={`flex min-w-0 items-center justify-between gap-2 rounded-xl border p-3 text-left transition-colors ${
                m.id === activeMerchantId
                  ? 'border-[var(--accent)] bg-[var(--bg-card)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-card)]/70 hover:bg-[var(--bg-card)]'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-[var(--text-primary)]">{m.businessName}</div>
                <div className="truncate text-xs text-[var(--text-muted)]">{m.verificationTier.replace(/_/g, ' ')}</div>
              </div>
              <span className="tabular shrink-0 rounded-md bg-[var(--bg-raised)] px-2 py-0.5 text-xs font-medium text-[var(--text-muted)]">
                {m.status}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
