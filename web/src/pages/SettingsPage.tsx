import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DisplaySettingsSection } from '../components/settings/DisplaySettingsSection';

export function SettingsPage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-zinc-200 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Preferences &amp; Settings</h1>
        <p className="mt-1 text-sm text-zinc-500">Customize language, currency display, catalog density, and map defaults.</p>
      </div>

      <DisplaySettingsSection />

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
