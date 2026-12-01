import { useState, type FormEvent } from 'react';
import { AlertTriangle, Check, KeyRound, Laptop, LogOut, Smartphone, Trash2 } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { t, tf } from '../../lib/i18n';
import type { Locale, SessionItem } from '../../types/api';

interface SecuritySectionProps {
  sessions: SessionItem[] | undefined;
  sessionsLoading: boolean;
  onRevokeSession: (id: string) => void;
  onRevokeOthers: () => void;
  revokingOthers: boolean;
  onDeleteAccount: () => void;
  deletingAccount: boolean;
  deleteError: string;
}

function summarizeDevice(ua: string | null, locale: Locale): { label: string; isMobile: boolean } {
  if (!ua) return { label: t(locale, 'acct_unknownDevice'), isMobile: false };
  const isMobile = /Mobile|Android|iPhone|iPad/i.test(ua);
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua)
      ? 'Chrome'
      : /Firefox\//i.test(ua)
        ? 'Firefox'
        : /Safari\//i.test(ua)
          ? 'Safari'
          : t(locale, 'acct_browser');
  const os = /iPhone|iPad/i.test(ua)
    ? 'iOS'
    : /Android/i.test(ua)
      ? 'Android'
      : /Mac OS/i.test(ua)
        ? 'macOS'
        : /Windows/i.test(ua)
          ? 'Windows'
          : /Linux/i.test(ua)
            ? 'Linux'
            : '';
  return { label: os ? `${browser} · ${os}` : browser, isMobile };
}

export function SecuritySection({
  sessions,
  sessionsLoading,
  onRevokeSession,
  onRevokeOthers,
  revokingOthers,
  onDeleteAccount,
  deletingAccount,
  deleteError,
}: SecuritySectionProps) {
  const { locale } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  const [confirmDelete, setConfirmDelete] = useState('');
  const [showDeleteBox, setShowDeleteBox] = useState(false);

  const onChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwErr('');
    setPwMsg('');
    if (newPassword.length < 8) {
      setPwErr(t(locale, 'acct_pwTooShort'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwErr(t(locale, 'acct_pwMismatch'));
      return;
    }
    setPwBusy(true);
    try {
      await api('/me/password', {
        method: 'POST',
        body: { currentPassword: currentPassword || undefined, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwMsg(t(locale, 'acct_pwUpdated'));
    } catch (err) {
      setPwErr(err instanceof ApiError ? err.message : t(locale, 'acct_pwFail'));
    } finally {
      setPwBusy(false);
    }
  };

  const otherCount = (sessions ?? []).filter((s) => !s.isCurrent).length;

  return (
    <div className="space-y-5">
      {/* Password */}
      <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
          <h2 className="text-sm font-medium text-[var(--text-primary)]">{t(locale, 'acct_changePassword')}</h2>
        </div>

        <form onSubmit={onChangePassword} className="grid gap-3 sm:grid-cols-3">
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder={t(locale, 'acct_currentPassword')}
            className="h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder={t(locale, 'acct_newPassword')}
            className="h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder={t(locale, 'acct_confirmPassword')}
            className="h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
            <button
              type="submit"
              disabled={pwBusy}
              className="h-9 rounded-lg bg-[var(--text-primary)] px-4 text-xs font-medium text-[var(--bg-card)] hover:opacity-90 disabled:opacity-50"
            >
              {pwBusy ? t(locale, 'acct_updating') : t(locale, 'acct_updatePassword')}
            </button>
            {pwMsg && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-ink)]">
                <Check className="h-4 w-4" strokeWidth={1.5} />
                {pwMsg}
              </span>
            )}
            {pwErr && <span className="text-xs text-rose-600 dark:text-rose-400">{pwErr}</span>}
          </div>
        </form>
      </section>

      {/* Active Sessions */}
      <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-[var(--text-primary)]">
            {tf(locale, 'acct_activeSessions', { n: sessions?.length ?? 0 })}
          </h2>
          {otherCount > 0 && (
            <button
              type="button"
              disabled={revokingOthers}
              onClick={onRevokeOthers}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.5} />
              {tf(locale, 'acct_signOutOthers', { n: otherCount })}
            </button>
          )}
        </div>

        {sessionsLoading ? (
          <div className="h-20 rounded-lg bg-[var(--bg-raised)]" />
        ) : !sessions?.length ? (
          <p className="text-xs text-[var(--text-muted)]">{t(locale, 'acct_noSessions')}</p>
        ) : (
          <ul className="divide-y divide-[var(--border-hairline)]">
            {sessions.map((s) => {
              const info = summarizeDevice(s.userAgent, locale);
              return (
                <li key={s.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-raised)] text-[var(--text-secondary)]">
                      {info.isMobile ? (
                        <Smartphone className="h-4 w-4" strokeWidth={1.5} />
                      ) : (
                        <Laptop className="h-4 w-4" strokeWidth={1.5} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium text-[var(--text-primary)]">{info.label}</span>
                        {s.isCurrent && (
                          <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent-ink)]">
                            {t(locale, 'acct_thisDevice')}
                          </span>
                        )}
                      </div>
                      <div className="tabular truncate text-xs text-[var(--text-muted)]">
                        {s.ipAddress ?? t(locale, 'acct_ipHidden')} ·{' '}
                        {tf(locale, 'acct_signedInDate', { date: new Date(s.createdAt).toLocaleDateString() })}
                      </div>
                    </div>
                  </div>

                  {!s.isCurrent && (
                    <button
                      type="button"
                      onClick={() => onRevokeSession(s.id)}
                      className="h-8 shrink-0 rounded-lg border border-[var(--border-hairline)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-500"
                    >
                      {t(locale, 'acct_revoke')}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Danger Zone */}
      <section className="space-y-3 rounded-xl border border-rose-500/30 bg-rose-500/5 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-sm font-medium text-rose-700 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
              {t(locale, 'acct_deleteAccount')}
            </h2>
            <p className="text-xs text-rose-700/80 dark:text-rose-300/80">{t(locale, 'acct_deleteWarning')}</p>
          </div>
          {!showDeleteBox && (
            <button
              type="button"
              onClick={() => setShowDeleteBox(true)}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-rose-500/40 bg-[var(--bg-card)] px-3 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
              {t(locale, 'acct_deleteAccount')}
            </button>
          )}
        </div>

        {showDeleteBox && (
          <div className="flex flex-wrap items-center gap-2 border-t border-rose-500/20 pt-3">
            <input
              value={confirmDelete}
              onChange={(e) => setConfirmDelete(e.target.value)}
              placeholder={t(locale, 'acct_deleteConfirmPlaceholder')}
              className="h-8 rounded-lg border border-rose-500/40 bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)] focus:outline-none"
            />
            <button
              type="button"
              disabled={confirmDelete !== 'DELETE' || deletingAccount}
              onClick={onDeleteAccount}
              className="h-8 rounded-lg bg-rose-600 px-3.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {deletingAccount ? t(locale, 'acct_deleting') : t(locale, 'acct_confirmDeletion')}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowDeleteBox(false);
                setConfirmDelete('');
              }}
              className="h-8 rounded-lg px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
            >
              {t(locale, 'acct_cancel')}
            </button>
            {deleteError && <p className="w-full text-xs text-rose-600 dark:text-rose-400">{deleteError}</p>}
          </div>
        )}
      </section>
    </div>
  );
}
