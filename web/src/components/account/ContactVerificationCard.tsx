import { useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, Phone, ShieldAlert } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { t } from '../../lib/i18n';
import type { User } from '../../types/api';

interface ContactVerificationCardProps {
  user: User;
  onUpdated: () => Promise<void>;
}

export function ContactVerificationCard({ user, onUpdated }: ContactVerificationCardProps) {
  const { locale } = useAuth();
  const [channel, setChannel] = useState<'phone' | 'email'>('email');
  const [value, setValue] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'input' | 'verify'>('input');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const requestCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      await api('/me/contact/request', {
        method: 'POST',
        body: channel === 'phone' ? { phone: value.trim() } : { email: value.trim() },
      });
      setStep('verify');
      setMsg(t(locale, 'acct_codeSent'));
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : t(locale, 'acct_codeSendFail'));
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (e: FormEvent) => {
    e.preventDefault();
    if (code.trim().length !== 6) return;
    setBusy(true);
    setErr('');
    try {
      await api('/me/contact/verify', {
        method: 'POST',
        body: { ...(channel === 'phone' ? { phone: value.trim() } : { email: value.trim() }), code: code.trim() },
      });
      await onUpdated();
      setStep('input');
      setValue('');
      setCode('');
      setMsg(t(locale, channel === 'phone' ? 'acct_phoneVerifiedSaved' : 'acct_emailVerifiedSaved'));
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : t(locale, 'acct_codeInvalid'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
      <h2 className="text-sm font-medium text-[var(--text-primary)]">{t(locale, 'acct_contactTitle')}</h2>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <Phone className="h-3.5 w-3.5" strokeWidth={1.5} />
              {t(locale, 'acct_phone')}
            </div>
            <div className="tabular truncate text-sm font-medium text-[var(--text-primary)]">
              {user.phone ?? t(locale, 'acct_notLinked')}
            </div>
          </div>
          {user.phone && (
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${
                user.phoneVerified
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                  : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
            >
              {user.phoneVerified ? (
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              {user.phoneVerified ? t(locale, 'acct_verified') : t(locale, 'acct_unverified')}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <Mail className="h-3.5 w-3.5" strokeWidth={1.5} />
              {t(locale, 'acct_email')}
            </div>
            <div className="truncate text-sm font-medium text-[var(--text-primary)]">{user.email ?? t(locale, 'acct_notLinked')}</div>
          </div>
          {user.email && (
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${
                user.emailVerified
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                  : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
            >
              {user.emailVerified ? (
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              {user.emailVerified ? t(locale, 'acct_verified') : t(locale, 'acct_unverified')}
            </span>
          )}
        </div>
      </div>

      <form onSubmit={step === 'input' ? requestCode : verifyCode} className="space-y-3 border-t border-[var(--border-hairline)] pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={t(locale, 'acct_contactType')}
            value={channel}
            disabled={step === 'verify'}
            onChange={(e) => {
              setChannel(e.target.value as 'phone' | 'email');
              setValue('');
              setErr('');
              setMsg('');
            }}
            className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs font-medium text-[var(--text-primary)]"
          >
            <option value="email">{t(locale, 'acct_addEmail')}</option>
            <option value="phone">{t(locale, 'acct_addPhone')}</option>
          </select>

          <input
            type={channel === 'email' ? 'email' : 'text'}
            required
            disabled={step === 'verify'}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={channel === 'email' ? 'name@example.com' : '012 345 678'}
            className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none disabled:opacity-60"
          />

          {step === 'input' ? (
            <button
              type="submit"
              disabled={busy || !value.trim()}
              className="h-9 shrink-0 rounded-lg bg-[var(--text-primary)] px-4 text-xs font-medium text-[var(--bg-card)] hover:opacity-90 disabled:opacity-50"
            >
              {busy ? t(locale, 'acct_sending') : t(locale, 'acct_sendCode')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setStep('input');
                setCode('');
                setErr('');
                setMsg('');
              }}
              className="h-9 shrink-0 rounded-lg border border-[var(--border-hairline)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
            >
              {t(locale, 'acct_cancel')}
            </button>
          )}
        </div>

        {step === 'verify' && (
          <div className="flex items-center gap-2">
            <input
              required
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={t(locale, 'acct_codePlaceholder')}
              className="tabular h-9 w-40 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm tracking-widest text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || code.trim().length !== 6}
              className="h-9 rounded-lg bg-[#1A73E8] px-4 text-xs font-medium text-white hover:bg-[#1558D6] disabled:opacity-50"
            >
              {busy ? t(locale, 'acct_verifying') : t(locale, 'acct_verifySave')}
            </button>
          </div>
        )}

        {msg && <p className="text-xs font-medium text-[var(--accent-ink)]">{msg}</p>}
        {err && <p className="text-xs text-rose-600 dark:text-rose-400">{err}</p>}
      </form>
    </section>
  );
}
