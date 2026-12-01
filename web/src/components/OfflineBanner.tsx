import { WifiOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOnline } from '../hooks/useOnline';
import { t } from '../lib/i18n';

/** Warns that listings may come from the saved copy, so a shopper does not trust an old price. */
export function OfflineBanner() {
  const online = useOnline();
  const { locale } = useAuth();
  if (online) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-[var(--text-primary)] sm:px-6 lg:px-8"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-amber-600" strokeWidth={1.5} />
      {t(locale, 'offlineNotice')}
    </div>
  );
}
