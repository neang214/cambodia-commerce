import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';

type Mode = 'login' | 'otp-login' | 'register';

export function AuthPage() {
  const { loginWithPassword, loginWithOtp, register, locale } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('login');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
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
        <h1 className="font-display text-3xl font-normal text-[#181614]">{mode === 'register' ? 'Create an account' : 'Sign in'}</h1>
        <p className="mt-1 text-sm text-[#6B6258]">Save price alerts, message shops, or manage your business.</p>
      </div>

      <div className="rounded-md border border-[#E4DDD0] bg-white p-6">
        <div className="mb-6 flex gap-5 border-b border-[#E4DDD0] text-xs font-medium">
          {(
            [
              ['login', 'Password'],
              ['otp-login', 'SMS Code'],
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
                mode === m ? 'border-[#B84A27] text-[#181614]' : 'border-transparent text-[#6B6258] hover:text-[#181614]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#181614]">Phone number</label>
            <div className="mt-1.5 flex gap-2">
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="012 345 678 or +85512345678"
                className="tabular min-w-0 flex-1 rounded-md border border-[#CFC6B6] bg-[#FAF8F4]/50 px-3 py-2 text-sm text-[#181614] focus:border-[#181614] focus:bg-white focus:outline-none"
              />
              {needsCode && (
                <button
                  type="button"
                  disabled={busy || !phone.trim()}
                  onClick={() => void requestOtp()}
                  className="shrink-0 rounded-md border border-[#181614] px-3 text-xs font-medium text-[#181614] transition-colors hover:bg-[#181614] hover:text-white disabled:opacity-40"
                >
                  {otpSent ? 'Resend' : 'Send code'}
                </button>
              )}
            </div>
            {otpSent && (
              <p className="mt-1.5 text-[11px] text-[#1F6B4E]">Code requested. Check your SMS (or the server console in development).</p>
            )}
          </div>

          {needsCode && (
            <div>
              <label className="block text-xs font-medium text-[#181614]">6-digit verification code</label>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                maxLength={6}
                placeholder="123456"
                className="tabular mt-1.5 w-full rounded-md border border-[#CFC6B6] bg-[#FAF8F4]/50 px-3 py-2 text-sm tracking-[0.25em] text-[#181614] focus:border-[#181614] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[#181614]">Display name</label>
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Sokha"
                className="mt-1.5 w-full rounded-md border border-[#CFC6B6] bg-[#FAF8F4]/50 px-3 py-2 text-sm text-[#181614] focus:border-[#181614] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          {mode !== 'otp-login' && (
            <div>
              <label className="block text-xs font-medium text-[#181614]">Password {mode === 'register' ? '(min 8 characters)' : ''}</label>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[#CFC6B6] bg-[#FAF8F4]/50 px-3 py-2 text-sm text-[#181614] focus:border-[#181614] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          {error && <div className="rounded-md border border-[#E5C4B6] bg-[#FBF2EE] p-3 text-xs text-[#8F3519]">{error}</div>}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-md bg-[#181614] py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#312D29] disabled:opacity-50"
          >
            {busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
