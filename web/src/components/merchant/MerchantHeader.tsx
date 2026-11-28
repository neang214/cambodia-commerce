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
  ['new', 'New Business'],
] as const;

export function MerchantHeader({ tab, onTabChange, merchants, activeMerchantId, onSelectMerchant }: MerchantHeaderProps) {
  return (
    <div className="space-y-4 border-b border-[#E4DDD0] pb-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display truncate text-3xl font-normal text-[#181614]">Merchant Center</h1>
          <p className="mt-1 truncate text-xs text-[#6B6258] sm:text-sm">Manage shops, live prices, stock, and 7-day activity.</p>
        </div>

        <div className="flex rounded-md border border-[#E4DDD0] bg-[#F3EFE7] p-0.5 text-xs font-medium">
          {TABS.map(([tKey, label]) => (
            <button
              key={tKey}
              type="button"
              onClick={() => onTabChange(tKey)}
              className={`rounded-[4px] px-3 py-1.5 transition-colors ${
                tab === tKey ? 'bg-white text-[#181614] shadow-2xs' : 'text-[#6B6258] hover:text-[#181614]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {!!merchants?.length && (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {merchants.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMerchant(m.id)}
              className={`flex min-w-0 items-center justify-between gap-2 rounded-md border p-3 text-left transition-colors ${
                m.id === activeMerchantId
                  ? 'border-[#B84A27] bg-white'
                  : 'border-[#E4DDD0] bg-white/70 hover:border-[#C8BFB0] hover:bg-white'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-[#181614]">{m.businessName}</div>
                <div className="truncate text-[11px] text-[#6B6258]">{m.verificationTier.replace(/_/g, ' ')}</div>
              </div>
              <span className="tabular shrink-0 rounded-sm bg-[#F3EFE7] px-2 py-0.5 text-[10px] font-medium text-[#6B6258]">
                {m.status}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
