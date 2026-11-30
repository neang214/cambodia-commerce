import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, Eye, EyeOff } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { resolvePostAuthPath } from '../lib/roles';
import { useAuth } from '../context/AuthContext';

type Mode = 'login' | 'otp-login' | 'register' | 'reset';
type ContactChannel = 'phone' | 'email';

export function AuthPage() {
  const { loginWithPassword, loginWithOtp, register, resetPassword, locale } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<Mode>('login');
  const [channel, setChannel] = useState<ContactChannel>('phone');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const authConfig = useQuery({
    queryKey: ['auth', 'config'],
    queryFn: () => api<{ requireOtp: boolean }>('/auth/config', { auth: false }),
    staleTime: 5 * 60_000,
  });

  const requireOtpOnRegister = authConfig.data?.requireOtp ?? true;
  const needsCode = mode === 'otp-login' || mode === 'reset' || (mode === 'register' && requireOtpOnRegister);
  const contactValue = channel === 'phone' ? phone : email;
  const identifier = channel === 'phone' ? { phone: phone.trim() } : { email: email.trim() };

  const switchMode = (next: Mode) => {
    setMode(next);
    setOtpSent(false);
    setError('');
    setNotice('');
  };

  const requestOtp = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    const purpose = mode === 'register' ? 'SIGN_UP' : mode === 'reset' ? 'RESET_PASSWORD' : 'SIGN_IN';
    try {
      await api('/auth/otp/request', {
        method: 'POST',
        auth: false,
        body: { ...identifier, purpose },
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
    setNotice('');
    setBusy(true);
    const redirect = searchParams.get('redirect');
    try {
      if (mode === 'reset') {
        await resetPassword(identifier, code, password);
        setCode('');
        setPassword('');
        setOtpSent(false);
        setMode('login');
        setNotice('Password updated. Sign in with your new password');
        return;
      }

      const me =
        mode === 'login'
          ? await loginWithPassword(identifier, password)
          : mode === 'otp-login'
            ? await loginWithOtp(identifier, code)
            : await register({
                ...identifier,
                code: needsCode ? code : undefined,
                displayName,
                password,
                locale,
              });
      navigate(resolvePostAuthPath(redirect, me), { replace: true });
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
          {mode === 'register' ? 'Create an account' : mode === 'reset' ? 'Reset password' : 'Sign in'}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">Save price alerts, message shops, or manage your business</p>
      </div>

      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6">
        <div className="mb-5 flex gap-5 border-b border-[var(--border-hairline)] text-xs font-medium">
          {(
            [
              ['login', 'Password'],
              ['otp-login', 'Verification code'],
              ['register', 'Register'],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => switchMode(m)}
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
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-medium text-[var(--text-primary)]">
                {channel === 'phone' ? 'Phone number' : 'Email address'}
              </label>
              <div className="flex rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5 text-[11px] font-medium">
                {(['phone', 'email'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setChannel(c);
                      setOtpSent(false);
                      setError('');
                    }}
                    className={`rounded-full px-2.5 py-0.5 transition-colors ${
                      channel === c
                        ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {c === 'phone' ? 'Phone' : 'Email'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              {channel === 'phone' ? (
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="012 345 678"
                  className="tabular h-10 min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
              ) : (
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="h-10 min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
              )}

              {needsCode && (
                <button
                  type="button"
                  disabled={busy || !contactValue.trim()}
                  onClick={() => void requestOtp()}
                  className="h-10 shrink-0 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)] disabled:opacity-40"
                >
                  {otpSent ? 'Resend' : 'Send code'}
                </button>
              )}
            </div>
            {otpSent && <p className="text-xs text-[var(--accent-ink)]">Code requested. Check your SMS/email or server console</p>}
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
                className="tabular mt-1.5 h-10 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm tracking-[0.25em] text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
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
                className="mt-1.5 h-10 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
              />
            </div>
          )}

          {mode !== 'otp-login' && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-[var(--text-primary)]">
                  {mode === 'reset' ? 'New password (min 8 characters)' : mode === 'register' ? 'Password (min 8 characters)' : 'Password'}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="text-xs font-medium text-[var(--accent-ink)] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative mt-1.5">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' || mode === 'reset' ? 8 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)] pl-3 pr-10 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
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

          {notice && (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] p-3 text-xs font-medium text-[var(--accent-ink)]">
              <Check className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">{error}</div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="h-10 w-full rounded-full bg-[#1A73E8] text-sm font-medium text-white transition-colors hover:bg-[#1558D6] disabled:opacity-50"
          >
            {busy ? 'Please wait…' : mode === 'register' ? 'Create account' : mode === 'reset' ? 'Update password' : 'Sign in'}
          </button>

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full text-center text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Back to password sign in
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
