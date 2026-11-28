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
    <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="mb-6 flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
        {(
          [
            ['login', 'Password'],
            ['otp-login', 'OTP Login'],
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
            className={`flex-1 rounded-lg py-2 transition ${
              mode === m ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700">Phone number</label>
          <div className="mt-1 flex gap-2">
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="012 345 678 or +85512345678"
              className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
            {needsCode && (
              <button
                type="button"
                disabled={busy || !phone.trim()}
                onClick={() => void requestOtp()}
                className="shrink-0 rounded-xl border border-emerald-600 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
              >
                {otpSent ? 'Resend' : 'Send code'}
              </button>
            )}
          </div>
          {otpSent && (
            <p className="mt-1 text-[11px] text-emerald-700">
              Code requested. Check your SMS (or the server console in development).
            </p>
          )}
        </div>

        {needsCode && (
          <div>
            <label className="block text-xs font-medium text-slate-700">6-digit verification code</label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              maxLength={6}
              placeholder="123456"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm tracking-widest focus:border-emerald-500 focus:outline-none"
            />
          </div>
        )}

        {mode === 'register' && (
          <div>
            <label className="block text-xs font-medium text-slate-700">Display name</label>
            <input
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Sokha"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
        )}

        {mode !== 'otp-login' && (
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Password {mode === 'register' ? '(min 8 characters)' : ''}
            </label>
            <input
              type="password"
              required
              minLength={mode === 'register' ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
        )}

        {error && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
