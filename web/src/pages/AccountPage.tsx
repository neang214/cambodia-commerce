import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, LogOut, MapPin, Shield, Sliders, Store, User as UserIcon } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAccountData } from '../hooks/useAccountData';
import { ImagePicker } from '../components/ImagePicker';
import { ContactVerificationCard } from '../components/account/ContactVerificationCard';
import { SecuritySection } from '../components/account/SecuritySection';
import { SavedPlacesSection } from '../components/settings/SavedPlacesSection';
import { AlertsSection } from '../components/settings/AlertsSection';

type AccountTab = 'profile' | 'security' | 'activity';

export function AccountPage() {
  const a = useAccountData();
  const [tab, setTab] = useState<AccountTab>('profile');

  if (a.loading) {
    return <div className="mx-auto max-w-4xl h-64 animate-pulse rounded-xl bg-zinc-200/70" />;
  }

  if (!a.user) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-zinc-200/90 bg-white p-10 text-center">
        <UserIcon className="mx-auto h-10 w-10 text-zinc-300" />
        <h1 className="mt-3 text-lg font-bold text-zinc-900">Sign in to your account</h1>
        <p className="mt-1 text-sm text-zinc-500">Manage your profile, security, saved places, and price alerts.</p>
        <Link
          to="/auth"
          className="mt-5 inline-block rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Sign in or Register
        </Link>
      </div>
    );
  }

  const u = a.user;
  const initials = u.displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
  const deleteError = a.deleteAccount.error instanceof ApiError ? a.deleteAccount.error.message : '';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Account Status Summary */}
      <section className="rounded-xl border border-zinc-200/90 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            {u.avatarUrl ? (
              <img src={u.avatarUrl} alt={u.displayName} className="h-14 w-14 shrink-0 rounded-full border border-zinc-200 object-cover" />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-teal-700 text-base font-bold text-white">
                {initials || 'U'}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-bold text-zinc-900">{u.displayName}</h1>
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700">{u.role}</span>
              </div>
              <div className="mt-0.5 truncate text-xs text-zinc-500">
                {u.phone ?? u.email ?? 'No contact linked'} · Joined {new Date(u.createdAt).toLocaleDateString()}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/settings"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Sliders className="h-3.5 w-3.5" />
              App Settings
            </Link>
            <button
              type="button"
              onClick={() => void a.logout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>

        {/* Status counters */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-zinc-100 pt-4 sm:grid-cols-4">
          <div className="rounded-lg bg-zinc-50 px-3 py-2.5">
            <div className="text-[11px] font-medium text-zinc-500">Price Alerts</div>
            <div className="tabular mt-0.5 text-lg font-bold text-zinc-900">{a.alerts.data?.data.length ?? 0}</div>
          </div>
          <div className="rounded-lg bg-zinc-50 px-3 py-2.5">
            <div className="text-[11px] font-medium text-zinc-500">Saved Places</div>
            <div className="tabular mt-0.5 text-lg font-bold text-zinc-900">{a.locations.data?.data.length ?? 0}</div>
          </div>
          <div className="rounded-lg bg-zinc-50 px-3 py-2.5">
            <div className="text-[11px] font-medium text-zinc-500">Active Devices</div>
            <div className="tabular mt-0.5 text-lg font-bold text-zinc-900">{a.sessions.data?.data.length ?? 1}</div>
          </div>
          <div className="rounded-lg bg-zinc-50 px-3 py-2.5">
            <div className="text-[11px] font-medium text-zinc-500">Shop Teams</div>
            <div className="tabular mt-0.5 text-lg font-bold text-zinc-900">{u.memberships.length}</div>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-zinc-200 text-xs font-semibold">
        {(
          [
            ['profile', 'Profile & Contact', UserIcon],
            ['security', 'Security & Devices', Shield],
            ['activity', 'Places & Alerts', Bell],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 transition-colors ${
              tab === key ? 'border-teal-700 text-teal-700' : 'border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB: Profile & Contact */}
      {tab === 'profile' && (
        <div className="space-y-5">
          <section className="space-y-4 rounded-xl border border-zinc-200/90 bg-white p-5">
            <h2 className="text-sm font-semibold text-zinc-900">Profile Details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-600">Display name</label>
                <input
                  value={a.displayName}
                  onChange={(e) => a.setDisplayName(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <ImagePicker value={a.avatar} onChange={a.setAvatar} label="Update avatar photo" />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={a.saveProfile.isPending}
                onClick={() => a.saveProfile.mutate(undefined)}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                {a.saveProfile.isPending ? 'Saving…' : 'Save changes'}
              </button>
              {u.avatarUrl && (
                <button
                  type="button"
                  disabled={a.saveProfile.isPending}
                  onClick={() => a.saveProfile.mutate({ removeAvatar: true })}
                  className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
                >
                  Remove avatar
                </button>
              )}
              {a.profileMsg && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700">
                  <Check className="h-3.5 w-3.5" />
                  {a.profileMsg}
                </span>
              )}
              {a.profileErr && <span className="text-xs text-rose-600">{a.profileErr}</span>}
            </div>
          </section>

          <ContactVerificationCard user={u} onUpdated={a.refreshUser} />

          {u.memberships.length > 0 && (
            <section className="space-y-3 rounded-xl border border-zinc-200/90 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
                  <Store className="h-4 w-4 text-teal-700" />
                  Shop Memberships
                </h2>
                <Link to="/merchant" className="text-xs font-semibold text-teal-700 hover:underline">
                  Open Merchant Center
                </Link>
              </div>
              <ul className="divide-y divide-zinc-100">
                {u.memberships.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-zinc-900">{m.merchant.businessName}</div>
                      <div className="text-xs text-zinc-500">
                        Role: {m.role} · {m.allBranches ? 'All branches' : `${m.branchAccess.length} branch(es)`}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {m.status === 'INVITED' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void api(`/staff-invites/${m.id}/accept`, { method: 'POST', body: {} }).then(a.refreshUser)}
                            className="rounded-lg bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => void api(`/staff-invites/${m.id}/decline`, { method: 'POST', body: {} }).then(a.refreshUser)}
                            className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
                          >
                            Decline
                          </button>
                        </>
                      ) : (
                        <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700">{m.status}</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* TAB: Security & Devices */}
      {tab === 'security' && (
        <SecuritySection
          sessions={a.sessions.data?.data}
          sessionsLoading={a.sessions.isLoading}
          onRevokeSession={(id) => a.revokeSession.mutate(id)}
          onRevokeOthers={() => a.revokeOtherSessions.mutate()}
          revokingOthers={a.revokeOtherSessions.isPending}
          onDeleteAccount={() => a.deleteAccount.mutate()}
          deletingAccount={a.deleteAccount.isPending}
          deleteError={deleteError}
        />
      )}

      {/* TAB: Saved Places & Alerts */}
      {tab === 'activity' && (
        <div className="space-y-5">
          <SavedPlacesSection
            locLabel={a.locLabel}
            onLocLabelChange={a.setLocLabel}
            onSubmit={a.saveCurrentLocation}
            isSaving={a.addLocation.isPending}
            locError={a.locError}
            locations={a.locations.data?.data}
            onSetDefault={(id) => a.setDefaultLocation.mutate(id)}
            onDelete={(id) => a.deleteLocation.mutate(id)}
          />
          <AlertsSection
            alerts={a.alerts.data?.data}
            onToggle={(id, status) => a.toggleAlert.mutate({ id, status })}
            onDelete={(id) => a.deleteAlert.mutate(id)}
          />
        </div>
      )}

      <div className="flex items-center gap-1.5 text-xs text-zinc-400">
        <MapPin className="h-3.5 w-3.5" />
        Need display, language, or currency options? Visit{' '}
        <Link to="/settings" className="font-medium text-teal-700 hover:underline">
          Settings
        </Link>
        .
      </div>
    </div>
  );
}
