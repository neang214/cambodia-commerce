import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Building2, Check, Flag, History, PackageCheck, Scale, ShieldAlert, ShieldCheck, Sliders, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useModerationOverview } from '../hooks/useModerationOverview';
import { ModerationProductsTab } from '../components/admin/ModerationProductsTab';
import { ModerationMerchantsTab } from '../components/admin/ModerationMerchantsTab';
import { ModerationVerificationsTab } from '../components/admin/ModerationVerificationsTab';
import { ModerationPriceVotesTab } from '../components/admin/ModerationPriceVotesTab';
import { ModerationReportsTab } from '../components/admin/ModerationReportsTab';
import { AdminUsersTab } from '../components/admin/AdminUsersTab';
import { AdminCatalogFxTab } from '../components/admin/AdminCatalogFxTab';
import { AdminAuditTab } from '../components/admin/AdminAuditTab';

type AdminTab = 'products' | 'merchants' | 'verifications' | 'price-votes' | 'reports' | 'users' | 'catalog' | 'audit';

const VALID_ADMIN_TABS = new Set<AdminTab>([
  'products',
  'merchants',
  'verifications',
  'price-votes',
  'reports',
  'users',
  'catalog',
  'audit',
]);

export function AdminPage() {
  const { section } = useParams();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const overview = useModerationOverview();
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  if (loading) return <div className="h-64 rounded-xl bg-[var(--bg-raised)]" />;

  const isAdmin = user?.role === 'ADMIN';
  const isMod = user?.role === 'MODERATOR' || isAdmin;

  if (!user || !isMod) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-10 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-[var(--text-muted)]" strokeWidth={1.5} />
        <h1 className="font-display mt-3 text-lg font-medium text-[var(--text-primary)]">Restricted area</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">Moderator or admin permissions are required to access this console</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {!user && (
            <Link
              to="/auth?redirect=/admin"
              className="inline-flex h-9 items-center rounded-full bg-[#1A73E8] px-5 text-xs font-medium text-white hover:bg-[#1558D6]"
            >
              Sign in
            </Link>
          )}
          <Link
            to="/"
            className="inline-flex h-9 items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-card)]"
          >
            Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  const parsedSection = section && VALID_ADMIN_TABS.has(section as AdminTab) ? (section as AdminTab) : 'products';
  const tabs: { key: AdminTab; label: string; icon: typeof PackageCheck; adminOnly?: boolean }[] = [
    { key: 'products', label: 'Pending Products', icon: PackageCheck },
    { key: 'merchants', label: 'Merchants', icon: Building2 },
    { key: 'verifications', label: 'Verifications', icon: ShieldCheck },
    { key: 'price-votes', label: 'Price Votes', icon: Scale },
    { key: 'reports', label: 'Reports', icon: Flag },
    { key: 'users', label: 'Users', icon: Users, adminOnly: true },
    { key: 'catalog', label: 'Catalog & FX', icon: Sliders },
    { key: 'audit', label: 'Audit Logs', icon: History, adminOnly: true },
  ];
  const visibleTabs = tabs.filter((t) => !t.adminOnly || isAdmin);
  const tab: AdminTab = visibleTabs.some((t) => t.key === parsedSection) ? parsedSection : 'products';

  const selectTab = (next: AdminTab) => {
    navigate(next === 'products' ? '/admin' : `/admin/${next}`);
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-[var(--border-hairline)] pb-4">
        <h1 className="font-display text-2xl font-medium text-[var(--text-primary)]">Moderation &amp; Admin</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Review submissions, verify businesses, resolve reports, and manage live exchange rates
        </p>
      </div>

      {overview.data && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {(
              [
                { key: 'products', label: 'Pending products', count: overview.data.pendingProducts },
                { key: 'merchants', label: 'Pending merchants', count: overview.data.pendingMerchants },
                { key: 'verifications', label: 'Verifications', count: overview.data.pendingVerifications },
                { key: 'price-votes', label: 'Price disputes', count: overview.data.pendingPriceVotes },
                { key: 'reports', label: 'Open reports', count: overview.data.openReports },
              ] as const
            ).map((q) => (
              <button
                key={q.key}
                type="button"
                onClick={() => selectTab(q.key)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  tab === q.key
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:bg-[var(--bg-raised)]/50'
                }`}
              >
                <div className="truncate text-[11px] font-medium text-[var(--text-muted)]">{q.label}</div>
                <div className="tabular mt-0.5 text-lg font-semibold text-[var(--text-primary)]">{q.count}</div>
              </button>
            ))}
          </div>

          {isAdmin && overview.data.totalUsers != null && (
            <div className="flex flex-wrap gap-3 text-xs text-[var(--text-muted)]">
              <span className="tabular">Users: {overview.data.totalUsers}</span>
              <span>·</span>
              <span className="tabular">Active merchants: {overview.data.activeMerchants}</span>
              <span>·</span>
              <span className="tabular">Active branches: {overview.data.activeBranches}</span>
              <span>·</span>
              <span className="tabular">Active listings: {overview.data.activeListings}</span>
            </div>
          )}
        </div>
      )}

      {toast && (
        <div className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--text-primary)] px-3.5 py-2 text-xs font-medium text-[var(--bg-card)]">
          <Check className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.5} />
          {toast}
        </div>
      )}

      <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-[var(--border-hairline)] text-xs font-medium md:hidden">
        {visibleTabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => selectTab(key)}
            className={`-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 transition-colors ${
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

      {tab === 'products' && <ModerationProductsTab onToast={showToast} />}
      {tab === 'merchants' && <ModerationMerchantsTab onToast={showToast} />}
      {tab === 'verifications' && <ModerationVerificationsTab onToast={showToast} />}
      {tab === 'price-votes' && <ModerationPriceVotesTab onToast={showToast} />}
      {tab === 'reports' && <ModerationReportsTab onToast={showToast} />}
      {tab === 'users' && isAdmin && <AdminUsersTab currentUserId={user.id} onToast={showToast} />}
      {tab === 'catalog' && <AdminCatalogFxTab isAdmin={isAdmin} onToast={showToast} />}
      {tab === 'audit' && isAdmin && <AdminAuditTab />}
    </div>
  );
}
