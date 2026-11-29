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
          setPushStatus('Browser notification permission was denied.');
          return;
        }
      } else if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
        setPushStatus('Notifications are blocked in your browser site settings.');
        return;
      }

      const token = pushToken || `web-${crypto.randomUUID()}-${crypto.randomUUID()}`;
      await api('/me/devices', {
        method: 'POST',
        body: { token, platform: 'WEB', provider: 'WEB_PUSH', appVersion: 'web-pwa-1' },
      });
      localStorage.setItem(PUSH_TOKEN_KEY, token);
      setPushToken(token);
      setPushStatus('Device registered for live price-drop & chat alerts.');
    } catch (err) {
      setPushStatus(err instanceof ApiError ? err.message : 'Could not register this browser device.');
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
      setPushStatus('Device notifications disabled.');
    } catch (err) {
      setPushStatus(err instanceof ApiError ? err.message : 'Could not unregister browser.');
    } finally {
      setPushBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-zinc-200 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Preferences &amp; Settings</h1>
        <p className="mt-1 text-sm text-zinc-500">Customize language, currency display, catalog density, and map defaults.</p>
      </div>

      <DisplaySettingsSection />

      {/* Installable App (PWA) & Push Alerts */}
      <section className="space-y-4 rounded-xl border border-zinc-200/90 bg-white p-5">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Smartphone className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Install App &amp; Browser Alerts</h2>
              <p className="text-xs text-zinc-500">
                Add Cambodia Commerce to your home screen for faster offline shell loading and instant price alerts.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {installPrompt && (
              <button
                type="button"
                onClick={() => void installApp()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
              >
                <Download className="h-3.5 w-3.5" />
                Install app
              </button>
            )}
            {user && (
              <button
                type="button"
                disabled={pushBusy}
                onClick={() => void (pushToken ? disableNotifications() : enableNotifications())}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  pushToken
                    ? 'border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                    : 'bg-teal-700 text-white hover:bg-teal-800'
                }`}
              >
                {pushToken ? <Check className="h-3.5 w-3.5 text-teal-700" /> : <Bell className="h-3.5 w-3.5" />}
                {pushToken ? 'Browser alerts active' : 'Enable browser alerts'}
              </button>
            )}
          </div>
        </div>

        {pushStatus && <p className="text-xs font-medium text-teal-800">{pushStatus}</p>}
      </section>

      <section className="flex flex-col items-start justify-between gap-4 rounded-xl border border-zinc-200/90 bg-white p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700">
            {user ? <ShieldCheck className="h-5 w-5 text-teal-700" /> : <UserIcon className="h-5 w-5 text-zinc-500" />}
          </span>
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">{user ? 'Account & Security' : 'Sign in for full features'}</h2>
            <p className="text-xs text-zinc-500">
              {user
                ? 'Manage your profile, phone/email verification, password, active devices, saved places, and price alerts.'
                : 'Sign in to manage your profile, saved locations, price alerts, and shop messages.'}
            </p>
          </div>
        </div>

        <Link
          to={user ? '/account' : '/auth'}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800"
        >
          {user ? 'Open Account' : 'Sign in'}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </section>
    </div>
  );
}
