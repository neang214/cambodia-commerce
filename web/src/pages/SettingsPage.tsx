import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, Check, Download, ShieldCheck, Smartphone, User as UserIcon } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { DisplaySettingsSection } from '../components/settings/DisplaySettingsSection';

const PUSH_TOKEN_KEY = 'cc_web_push_token';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function SettingsPage() {
  const { user } = useAuth();
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [pushToken, setPushToken] = useState(() => localStorage.getItem(PUSH_TOKEN_KEY) ?? '');
  const [pushStatus, setPushStatus] = useState('');
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const installApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === 'accepted') setInstallPrompt(null);
  };

  const enableNotifications = async () => {
    if (!user) return;
    setPushBusy(true);
    setPushStatus('');
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          setPushStatus('Browser notification permission was denied');
          return;
        }
      } else if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
        setPushStatus('Notifications are blocked in your browser site settings');
        return;
      }

      const token = pushToken || `web-${crypto.randomUUID()}-${crypto.randomUUID()}`;
      await api('/me/devices', {
        method: 'POST',
        body: { token, platform: 'WEB', provider: 'WEB_PUSH', appVersion: 'web-pwa-1' },
      });
      localStorage.setItem(PUSH_TOKEN_KEY, token);
      setPushToken(token);
      setPushStatus('Device registered for live price-drop and chat alerts');
    } catch (err) {
      setPushStatus(err instanceof ApiError ? err.message : 'Could not register this browser device');
    } finally {
      setPushBusy(false);
    }
  };

  const disableNotifications = async () => {
    if (!pushToken) return;
    setPushBusy(true);
    setPushStatus('');
    try {
      await api('/me/devices', { method: 'DELETE', body: { token: pushToken } });
      localStorage.removeItem(PUSH_TOKEN_KEY);
      setPushToken('');
      setPushStatus('Device notifications disabled');
    } catch (err) {
      setPushStatus(err instanceof ApiError ? err.message : 'Could not unregister browser');
    } finally {
      setPushBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-[var(--border-hairline)] pb-4">
        <h1 className="font-display text-2xl font-medium text-[var(--text-primary)]">Preferences &amp; Settings</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">Theme, language, currency display, catalog density, and device alerts</p>
      </div>

      <DisplaySettingsSection />

      <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-ink)]">
              <Smartphone className="h-4 w-4" strokeWidth={1.5} />
            </span>
            <div>
              <h2 className="text-sm font-medium text-[var(--text-primary)]">Install app &amp; browser alerts</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Add Cambodia Commerce to your home screen for offline shell caching and instant price alerts
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {installPrompt && (
              <button
                type="button"
                onClick={() => void installApp()}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] px-4 text-xs font-medium text-[var(--accent-ink)] transition-colors hover:opacity-90"
              >
                <Download className="h-4 w-4" strokeWidth={1.5} />
                Install app
              </button>
            )}
            {user && (
              <button
                type="button"
                disabled={pushBusy}
                onClick={() => void (pushToken ? disableNotifications() : enableNotifications())}
                className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-medium transition-colors ${
                  pushToken
                    ? 'border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-primary)]'
                    : 'bg-[#0F766E] text-white hover:bg-[#0D5E57]'
                }`}
              >
                {pushToken ? (
                  <Check className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
                ) : (
                  <Bell className="h-4 w-4" strokeWidth={1.5} />
                )}
                {pushToken ? 'Browser alerts active' : 'Enable browser alerts'}
              </button>
            )}
          </div>
        </div>

        {pushStatus && <p className="text-xs font-medium text-[var(--accent-ink)]">{pushStatus}</p>}
      </section>

      <section className="flex flex-col items-start justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-raised)] text-[var(--text-secondary)]">
            {user ? (
              <ShieldCheck className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
            ) : (
              <UserIcon className="h-4 w-4" strokeWidth={1.5} />
            )}
          </span>
          <div>
            <h2 className="text-sm font-medium text-[var(--text-primary)]">{user ? 'Account & security' : 'Sign in for saved alerts'}</h2>
            <p className="text-xs text-[var(--text-muted)]">
              {user
                ? 'Profile, phone/email verification, password, active devices, saved places, and price alerts'
                : 'Sign in to save places, track price alerts, and message shops'}
            </p>
          </div>
        </div>

        <Link
          to={user ? '/account' : '/auth'}
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-[var(--text-primary)] px-4 text-xs font-medium text-[var(--bg-card)] transition-opacity hover:opacity-90"
        >
          {user ? 'Open account' : 'Sign in'}
          <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
        </Link>
      </section>
    </div>
  );
}
