import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, Heart, LogOut, MapPin, Shield, ShieldCheck, Sliders, Store, User as UserIcon } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { t, tf } from '../lib/i18n';
import { isModOrAdmin, isSellerUser } from '../lib/roles';
import { useAccountData } from '../hooks/useAccountData';
import { ImagePicker } from '../components/ImagePicker';
import { ContactVerificationCard } from '../components/account/ContactVerificationCard';
import { SecuritySection } from '../components/account/SecuritySection';
import { SavedPlacesSection } from '../components/settings/SavedPlacesSection';
import { AlertsSection } from '../components/settings/AlertsSection';

type AccountTab = 'profile' | 'security' | 'activity';

export function AccountPage() {
  const a = useAccountData();
  const { locale } = useAuth();
  const [tab, setTab] = useState<AccountTab>('profile');

  if (a.loading) {
    return <div className="mx-auto h-64 max-w-4xl rounded-xl bg-[var(--bg-raised)]" />;
  }

  if (!a.user) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-10 text-center">
        <UserIcon className="mx-auto h-10 w-10 text-[var(--text-muted)]" strokeWidth={1.5} />
        <h1 className="font-display mt-3 text-lg font-medium text-[var(--text-primary)]">{t(locale, 'acct_signInTitle')}</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">{t(locale, 'acct_signInDesc')}</p>
        <Link
          to="/auth"
          className="mt-5 inline-flex h-9 items-center rounded-lg bg-[#1A73E8] px-5 text-sm font-medium text-white hover:bg-[#1558D6]"
        >
          {t(locale, 'acct_signInOrRegister')}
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
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            {u.avatarUrl ? (
              <img
                src={u.avatarUrl}
                alt={u.displayName}
                className="h-14 w-14 shrink-0 rounded-full border border-[var(--border-hairline)] object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#1A73E8] text-base font-medium text-white">
                {initials || 'U'}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-medium text-[var(--text-primary)]">{u.displayName}</h1>
                <span className="rounded-md bg-[var(--bg-raised)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                  {u.role}
                </span>
              </div>
              <div className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                {u.phone ?? u.email ?? t(locale, 'acct_noContact')} ·{' '}
                {tf(locale, 'acct_joined', { date: new Date(u.createdAt).toLocaleDateString() })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isModOrAdmin(u) && (
              <Link
                to="/admin"
                className="inline-flex h-9 items-center gap-2 rounded-full bg-[#1A73E8] px-3.5 text-xs font-medium text-white hover:bg-[#1558D6]"
              >
                <ShieldCheck className="h-4 w-4" strokeWidth={1.5} />
                {t(locale, 'acct_adminConsole')}
              </Link>
            )}
            <Link
              to={isSellerUser(u) ? '/merchant' : '/merchant/new'}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-ink)]"
            >
              <Store className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
              {isSellerUser(u) ? t(locale, 'acct_merchantStudio') : t(locale, 'acct_sellOnApp')}
            </Link>
            <Link
              to="/saved"
              className="inline-flex h-9 items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
            >
              <Heart className="h-4 w-4 text-rose-500" strokeWidth={1.5} />
              {t(locale, 'acct_saved')}
            </Link>
            <Link
              to="/settings"
              className="inline-flex h-9 items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
            >
              <Sliders className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
              {t(locale, 'acct_appSettings')}
            </Link>
            <button
              type="button"
              onClick={() => void a.logout()}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
            >
              <LogOut className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
              {t(locale, 'signOut')}
            </button>
          </div>
        </div>

        {/* Status counters */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-4">
          <div className="rounded-lg bg-[var(--bg-raised)]/70 px-3 py-2.5">
            <div className="text-xs font-medium text-[var(--text-muted)]">{t(locale, 'acct_priceAlerts')}</div>
            <div className="tabular mt-0.5 text-lg font-medium text-[var(--text-primary)]">{a.alerts.data?.data.length ?? 0}</div>
          </div>
          <div className="rounded-lg bg-[var(--bg-raised)]/70 px-3 py-2.5">
            <div className="text-xs font-medium text-[var(--text-muted)]">{t(locale, 'acct_savedPlaces')}</div>
            <div className="tabular mt-0.5 text-lg font-medium text-[var(--text-primary)]">{a.locations.data?.data.length ?? 0}</div>
          </div>
          <div className="rounded-lg bg-[var(--bg-raised)]/70 px-3 py-2.5">
            <div className="text-xs font-medium text-[var(--text-muted)]">{t(locale, 'acct_activeDevices')}</div>
            <div className="tabular mt-0.5 text-lg font-medium text-[var(--text-primary)]">{a.sessions.data?.data.length ?? 1}</div>
          </div>
          <div className="rounded-lg bg-[var(--bg-raised)]/70 px-3 py-2.5">
            <div className="text-xs font-medium text-[var(--text-muted)]">{t(locale, 'acct_shopTeams')}</div>
            <div className="tabular mt-0.5 text-lg font-medium text-[var(--text-primary)]">{u.memberships.length}</div>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="no-scrollbar flex gap-1 overflow-x-auto whitespace-nowrap border-b border-[var(--border-hairline)] text-xs font-medium">
        {(
          [
            ['profile', t(locale, 'acct_tabProfile'), UserIcon],
            ['security', t(locale, 'acct_tabSecurity'), Shield],
            ['activity', t(locale, 'acct_tabActivity'), Bell],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 transition-colors ${
              tab === key
                ? 'border-[var(--accent)] text-[var(--accent-ink)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className="h-4 w-4" strokeWidth={1.5} />
            {label}
          </button>
        ))}
      </div>

      {/* TAB: Profile & Contact */}
      {tab === 'profile' && (
        <div className="space-y-5">
          <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
            <h2 className="text-sm font-medium text-[var(--text-primary)]">{t(locale, 'acct_profileDetails')}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">{t(locale, 'acct_displayName')}</label>
                <input
                  value={a.displayName}
                  onChange={(e) => a.setDisplayName(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
              </div>
              <ImagePicker value={a.avatar} onChange={a.setAvatar} label={t(locale, 'acct_updateAvatar')} />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={a.saveProfile.isPending}
                onClick={() => a.saveProfile.mutate(undefined)}
                className="h-9 rounded-lg bg-[var(--text-primary)] px-4 text-xs font-medium text-[var(--bg-card)] hover:opacity-90 disabled:opacity-50"
              >
                {a.saveProfile.isPending ? t(locale, 'acct_saving') : t(locale, 'acct_saveChanges')}
              </button>
              {u.avatarUrl && (
                <button
                  type="button"
                  disabled={a.saveProfile.isPending}
                  onClick={() => a.saveProfile.mutate({ removeAvatar: true })}
                  className="h-9 rounded-lg border border-[var(--border-hairline)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
                >
                  {t(locale, 'acct_removeAvatar')}
                </button>
              )}
              {a.profileMsg && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-ink)]">
                  <Check className="h-4 w-4" strokeWidth={1.5} />
                  {a.profileMsg}
                </span>
              )}
              {a.profileErr && <span className="text-xs text-rose-600 dark:text-rose-400">{a.profileErr}</span>}
            </div>
          </section>

          <ContactVerificationCard user={u} onUpdated={a.refreshUser} />

          {u.memberships.length > 0 && (
            <section className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                  <Store className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
                  {t(locale, 'acct_shopMemberships')}
                </h2>
                <Link to="/merchant" className="text-xs font-medium text-[var(--accent-ink)] hover:underline">
                  {t(locale, 'acct_openMerchant')}
                </Link>
              </div>
              <ul className="divide-y divide-[var(--border-hairline)]">
                {u.memberships.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[var(--text-primary)]">{m.merchant.businessName}</div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {tf(locale, 'acct_roleLine', { role: m.role })} ·{' '}
                        {m.allBranches ? t(locale, 'acct_allBranches') : tf(locale, 'acct_branchCount', { n: m.branchAccess.length })}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {m.status === 'INVITED' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void api(`/staff-invites/${m.id}/accept`, { method: 'POST', body: {} }).then(a.refreshUser)}
                            className="h-8 rounded-lg bg-[#1A73E8] px-3 text-xs font-medium text-white hover:bg-[#1558D6]"
                          >
                            {t(locale, 'acct_accept')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void api(`/staff-invites/${m.id}/decline`, { method: 'POST', body: {} }).then(a.refreshUser)}
                            className="h-8 rounded-lg border border-[var(--border-hairline)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
                          >
                            {t(locale, 'acct_decline')}
                          </button>
                        </>
                      ) : (
                        <span className="rounded-md bg-[var(--bg-raised)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                          {m.status}
                        </span>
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

      <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
        <MapPin className="h-4 w-4" strokeWidth={1.5} />
        {t(locale, 'acct_settingsHint')}{' '}
        <Link to="/settings" className="font-medium text-[var(--accent-ink)] hover:underline">
          {t(locale, 'settings')}
        </Link>
      </div>
    </div>
  );
}
