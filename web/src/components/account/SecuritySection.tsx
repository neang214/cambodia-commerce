import { useState, type FormEvent } from 'react';
import { AlertTriangle, Check, KeyRound, Laptop, LogOut, Smartphone, Trash2 } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { SessionItem } from '../../types/api';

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

function summarizeDevice(ua: string | null): { label: string; isMobile: boolean } {
  if (!ua) return { label: 'Unknown device', isMobile: false };
  const isMobile = /Mobile|Android|iPhone|iPad/i.test(ua);
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua)
      ? 'Chrome'
      : /Firefox\//i.test(ua)
        ? 'Firefox'
        : /Safari\//i.test(ua)
          ? 'Safari'
          : 'Browser';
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
      setPwErr('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwErr('Passwords do not match.');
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
      setPwMsg('Password updated. Other devices have been signed out.');
    } catch (err) {
      setPwErr(err instanceof ApiError ? err.message : 'Could not update password');
    } finally {
      setPwBusy(false);
    }
  };

  const otherCount = (sessions ?? []).filter((s) => !s.isCurrent).length;

  return (
    <div className="space-y-5">
      {/* Password */}
      <section className="space-y-4 rounded-xl border border-zinc-200/90 bg-white p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-teal-700" />
          <h2 className="text-sm font-semibold text-zinc-900">Change Password</h2>
        </div>

        <form onSubmit={onChangePassword} className="grid gap-3 sm:grid-cols-3">
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
            className="rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
            <button
              type="submit"
              disabled={pwBusy}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              {pwBusy ? 'Updating…' : 'Update password'}
            </button>
            {pwMsg && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700">
                <Check className="h-3.5 w-3.5" />
                {pwMsg}
              </span>
            )}
            {pwErr && <span className="text-xs text-rose-600">{pwErr}</span>}
          </div>
        </form>
      </section>

      {/* Active Sessions */}
      <section className="space-y-4 rounded-xl border border-zinc-200/90 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-zinc-900">Active Sessions ({sessions?.length ?? 0})</h2>
          {otherCount > 0 && (
            <button
              type="button"
              disabled={revokingOthers}
              onClick={onRevokeOthers}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out other devices ({otherCount})
            </button>
          )}
        </div>

        {sessionsLoading ? (
          <div className="h-20 animate-pulse rounded-lg bg-zinc-100" />
        ) : !sessions?.length ? (
          <p className="text-xs text-zinc-500">No active sessions found.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {sessions.map((s) => {
              const info = summarizeDevice(s.userAgent);
              return (
                <li key={s.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600">
                      {info.isMobile ? <Smartphone className="h-4 w-4" /> : <Laptop className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium text-zinc-900">{info.label}</span>
                        {s.isCurrent && (
                          <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700">This device</span>
                        )}
                      </div>
                      <div className="tabular truncate text-xs text-zinc-500">
                        {s.ipAddress ?? 'IP hidden'} · Signed in {new Date(s.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>

                  {!s.isCurrent && (
                    <button
                      type="button"
                      onClick={() => onRevokeSession(s.id)}
                      className="shrink-0 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                    >
                      Revoke
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Danger Zone */}
      <section className="space-y-3 rounded-xl border border-rose-200/80 bg-rose-50/40 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-rose-800">
              <AlertTriangle className="h-4 w-4" />
              Delete Account
            </h2>
            <p className="text-xs text-rose-700/90">
              Permanently removes your personal info, saved places, alerts, and signs you out everywhere. Close active business accounts
              first.
            </p>
          </div>
          {!showDeleteBox && (
            <button
              type="button"
              onClick={() => setShowDeleteBox(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete account
            </button>
          )}
        </div>

        {showDeleteBox && (
          <div className="flex flex-wrap items-center gap-2 border-t border-rose-200/70 pt-3">
            <input
              value={confirmDelete}
              onChange={(e) => setConfirmDelete(e.target.value)}
              placeholder='Type "DELETE" to confirm'
              className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:outline-none"
            />
            <button
              type="button"
              disabled={confirmDelete !== 'DELETE' || deletingAccount}
              onClick={onDeleteAccount}
              className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {deletingAccount ? 'Deleting…' : 'Confirm deletion'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowDeleteBox(false);
                setConfirmDelete('');
              }}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-white"
            >
              Cancel
            </button>
            {deleteError && <p className="w-full text-xs text-rose-700">{deleteError}</p>}
          </div>
        )}
      </section>
    </div>
  );
}
