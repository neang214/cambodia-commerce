import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';

type Mode = 'login' | 'otp-login' | 'register';

export function AuthPage() {
  const { loginWithPassword, loginWithOtp, register, locale } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('login');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const authConfig = useQuery({
    queryKey: ['auth', 'config'],
    queryFn: () => api<{ requireOtp: boolean }>('/auth/config', { auth: false }),
    staleTime: 5 * 60_000,
  });

  const requireOtpOnRegister = authConfig.data?.requireOtp ?? true;
  const needsCode = mode === 'otp-login' || (mode === 'register' && requireOtpOnRegister);

  const requestOtp = async () => {
    setError('');
    setBusy(true);
    try {
      await api('/auth/otp/request', {
        method: 'POST',
        auth: false,
        body: { phone, purpose: mode === 'register' ? 'SIGN_UP' : 'SIGN_IN' },
      });
      setOtpSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not request code');
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await loginWithPassword({ phone }, password);
      } else if (mode === 'otp-login') {
        await loginWithOtp({ phone }, code);
      } else {
        await register({
          phone,
          code: needsCode ? code : undefined,
          displayName,
          password,
          locale,
        });
      }
      navigate('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-4">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-medium text-[var(--text-primary)]">
          {mode === 'register' ? 'Create an account' : 'Sign in'}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">Save price alerts, message shops, or manage your business</p>
      </div>

      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6">
        <div className="mb-6 flex gap-5 border-b border-[var(--border-hairline)] text-xs font-medium">
          {(
            [
              ['login', 'Password'],
              ['otp-login', 'SMS code'],
              ['register', 'Register'],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                setOtpSent(false);
                setError('');
              }}
              className={`-mb-px border-b-2 pb-2.5 transition-colors ${
                mode === m
                  ? 'border-[var(--accent)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-primary)]">Phone number</label>
            <div className="mt-1.5 flex gap-2">
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="012 345 678"
                className="tabular h-10 min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
              />
              {needsCode && (
                <button
                  type="button"
                  disabled={busy || !phone.trim()}
                  onClick={() => void requestOtp()}
                  className="h-10 shrink-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)] disabled:opacity-40"
                >
                  {otpSent ? 'Resend' : 'Send code'}
                </button>
              )}
            </div>
            {otpSent && <p className="mt-1.5 text-xs text-[var(--accent-ink)]">Code requested. Check your SMS or server console</p>}
          </div>

          {needsCode && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)]">6-digit verification code</label>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                maxLength={6}
                placeholder="123456"
                className="tabular mt-1.5 h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm tracking-[0.25em] text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
              />
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)]">Display name</label>
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Sokha"
                className="mt-1.5 h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
              />
            </div>
          )}

          {mode !== 'otp-login' && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)]">
                Password {mode === 'register' ? '(min 8 characters)' : ''}
              </label>
              <div className="relative mt-1.5">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 8 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] pl-3 pr-10 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" strokeWidth={1.5} /> : <Eye className="h-4 w-4" strokeWidth={1.5} />}
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">{error}</div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="h-10 w-full rounded-lg bg-[var(--text-primary)] text-sm font-medium text-[var(--bg-card)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
