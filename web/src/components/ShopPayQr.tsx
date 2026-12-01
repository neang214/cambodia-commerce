import { QRCodeSVG } from 'qrcode.react';
import { QrCode } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { t } from '../lib/i18n';

/** The shop's own static KHQR, so a customer can scan it with ABA, ACLEDA, Wing, Bakong or any other bank app. */
export function ShopPayQr({ payload, shopName }: { payload: string; shopName: string }) {
  const { locale } = useAuth();
  return (
    <section
      aria-label={t(locale, 'payByKhqr')}
      className="flex items-center gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-3"
    >
      {/* Always dark-on-white with a quiet zone, even in dark mode, or some bank apps cannot read it. */}
      <div className="shrink-0 rounded-lg bg-white p-2" role="img" aria-label={`KHQR ${shopName}`}>
        <QRCodeSVG value={payload} size={112} level="M" bgColor="#ffffff" fgColor="#000000" />
      </div>
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]">
          <QrCode className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
          {t(locale, 'payByKhqr')}
        </div>
        <p className="text-xs text-[var(--text-muted)]">{t(locale, 'scanToPay')}</p>
      </div>
    </section>
  );
}
