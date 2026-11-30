import { useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, Phone, ShieldAlert } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { User } from '../../types/api';

interface ContactVerificationCardProps {
  user: User;
  onUpdated: () => Promise<void>;
}

export function ContactVerificationCard({ user, onUpdated }: ContactVerificationCardProps) {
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
      setMsg('Verification code sent. Enter the 6-digit code below.');
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Could not send verification code');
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
      setMsg(`${channel === 'phone' ? 'Phone number' : 'Email'} verified and saved.`);
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Invalid or expired code');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
      <h2 className="text-sm font-medium text-[var(--text-primary)]">Contact &amp; verification</h2>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <Phone className="h-3.5 w-3.5" strokeWidth={1.5} />
              Phone
            </div>
            <div className="tabular truncate text-sm font-medium text-[var(--text-primary)]">{user.phone ?? 'Not linked'}</div>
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
              {user.phoneVerified ? 'Verified' : 'Unverified'}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <Mail className="h-3.5 w-3.5" strokeWidth={1.5} />
              Email
            </div>
            <div className="truncate text-sm font-medium text-[var(--text-primary)]">{user.email ?? 'Not linked'}</div>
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
              {user.emailVerified ? 'Verified' : 'Unverified'}
            </span>
          )}
        </div>
      </div>

      <form onSubmit={step === 'input' ? requestCode : verifyCode} className="space-y-3 border-t border-[var(--border-hairline)] pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Contact type"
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
            <option value="email">Add / change email</option>
            <option value="phone">Add / change phone</option>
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
              {busy ? 'Sending…' : 'Send code'}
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
              Cancel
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
              placeholder="6-digit code"
              className="tabular h-9 w-40 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm tracking-widest text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || code.trim().length !== 6}
              className="h-9 rounded-lg bg-[#0F766E] px-4 text-xs font-medium text-white hover:bg-[#0D5E57] disabled:opacity-50"
            >
              {busy ? 'Verifying…' : 'Verify & save'}
            </button>
          </div>
        )}

        {msg && <p className="text-xs font-medium text-[var(--accent-ink)]">{msg}</p>}
        {err && <p className="text-xs text-rose-600 dark:text-rose-400">{err}</p>}
      </form>
    </section>
  );
}
