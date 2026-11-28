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
    <section className="space-y-4 rounded-xl border border-zinc-200/90 bg-white p-5">
      <h2 className="text-sm font-semibold text-zinc-900">Contact &amp; Verification</h2>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-100 bg-zinc-50/70 px-3.5 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
              <Phone className="h-3 w-3" />
              Phone
            </div>
            <div className="tabular truncate text-sm font-medium text-zinc-900">{user.phone ?? 'Not linked'}</div>
          </div>
          {user.phone && (
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                user.phoneVerified ? 'bg-teal-50 text-teal-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              {user.phoneVerified ? <CheckCircle2 className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
              {user.phoneVerified ? 'Verified' : 'Unverified'}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-100 bg-zinc-50/70 px-3.5 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
              <Mail className="h-3 w-3" />
              Email
            </div>
            <div className="truncate text-sm font-medium text-zinc-900">{user.email ?? 'Not linked'}</div>
          </div>
          {user.email && (
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                user.emailVerified ? 'bg-teal-50 text-teal-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              {user.emailVerified ? <CheckCircle2 className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
              {user.emailVerified ? 'Verified' : 'Unverified'}
            </span>
          )}
        </div>
      </div>

      <form onSubmit={step === 'input' ? requestCode : verifyCode} className="space-y-3 border-t border-zinc-100 pt-4">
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
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-800"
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
            className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-teal-600 focus:outline-none disabled:bg-zinc-50"
          />

          {step === 'input' ? (
            <button
              type="submit"
              disabled={busy || !value.trim()}
              className="shrink-0 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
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
              className="shrink-0 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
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
              className="tabular w-40 rounded-lg border border-zinc-200 px-3 py-2 text-sm tracking-widest focus:border-teal-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || code.trim().length !== 6}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {busy ? 'Verifying…' : 'Verify & save'}
            </button>
          </div>
        )}

        {msg && <p className="text-xs font-medium text-teal-700">{msg}</p>}
        {err && <p className="text-xs text-rose-600">{err}</p>}
      </form>
    </section>
  );
}
