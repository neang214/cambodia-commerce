import { Link, NavLink, Outlet } from 'react-router-dom';
import { ArrowLeft, Building2, Flag, History, PackageCheck, Scale, ShieldCheck, Sliders, Store, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useModerationOverview, type ModerationOverview } from '../../hooks/useModerationOverview';
import { isModOrAdmin } from '../../lib/roles';
import { mobileNavClass, sidebarNavClass } from '../../lib/nav';
import { NotificationBell } from '../NotificationBell';
import { AccountHeaderControl, BrandMarkLink, ThemeToggleButton } from '../ShellControls';

const MOD_NAV: {
  to: string;
  label: string;
  icon: typeof PackageCheck;
  end?: boolean;
  countKey?: keyof Pick<
    ModerationOverview,
    'pendingProducts' | 'pendingMerchants' | 'pendingVerifications' | 'pendingPriceVotes' | 'openReports'
  >;
}[] = [
  { to: '/admin', label: 'Pending Products', icon: PackageCheck, end: true, countKey: 'pendingProducts' },
  { to: '/admin/merchants', label: 'Merchants', icon: Building2, countKey: 'pendingMerchants' },
  { to: '/admin/verifications', label: 'Verifications', icon: ShieldCheck, countKey: 'pendingVerifications' },
  { to: '/admin/price-votes', label: 'Price Votes', icon: Scale, countKey: 'pendingPriceVotes' },
  { to: '/admin/reports', label: 'Reports', icon: Flag, countKey: 'openReports' },
  { to: '/admin/catalog', label: 'Catalog & FX', icon: Sliders },
];

const ADMIN_NAV = [
  { to: '/admin/users', label: 'Users & Roles', icon: Users },
  { to: '/admin/audit', label: 'Audit Logs', icon: History },
];

/** Dedicated Operations & Moderation workspace layout for MODERATOR and ADMIN accounts. */
export function AdminLayout() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const authorized = isModOrAdmin(user);
  const overview = useModerationOverview();
  const counts = overview.data;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-card)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <BrandMarkLink to="/admin" badge={isAdmin ? 'Admin Console' : 'Moderation'} />

          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-ink)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Storefront</span>
            </Link>

            <ThemeToggleButton />
            <NotificationBell />
            <AccountHeaderControl signInRedirect="/admin" />
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-6 px-4 py-6 pb-24 sm:px-6 sm:py-8 md:pb-12">
        {authorized && (
          <aside className="hidden w-56 shrink-0 md:block">
            <nav aria-label="Admin Console navigation" className="sticky top-20 space-y-5">
              <div className="space-y-1">
                <div className="px-3.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Moderation</div>
                {MOD_NAV.map(({ to, label, icon: Icon, end, countKey }) => {
                  const badge = countKey && counts ? counts[countKey] : 0;
                  return (
                    <NavLink key={to} to={to} end={end} className={sidebarNavClass}>
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                      {badge > 0 && (
                        <span className="tabular shrink-0 rounded-full bg-[#1A73E8] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          {badge}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>

              {isAdmin && (
                <div className="space-y-1 border-t border-[var(--border-hairline)] pt-4">
                  <div className="px-3.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">System Admin</div>
                  {ADMIN_NAV.map(({ to, label, icon: Icon }) => (
                    <NavLink key={to} to={to} className={sidebarNavClass}>
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      <span className="truncate">{label}</span>
                    </NavLink>
                  ))}
                </div>
              )}
            </nav>
          </aside>
        )}

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>

      {authorized && (
        <nav
          aria-label="Mobile admin navigation"
          className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[var(--border-hairline)] bg-[var(--bg-card)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
        >
          <NavLink to="/admin" end className={mobileNavClass}>
            <PackageCheck className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="truncate">Products</span>
          </NavLink>
          <NavLink to="/admin/merchants" className={mobileNavClass}>
            <Building2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="truncate">Merchants</span>
          </NavLink>
          <NavLink to="/admin/verifications" className={mobileNavClass}>
            <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="truncate">Verify</span>
          </NavLink>
          <NavLink to="/admin/reports" className={mobileNavClass}>
            <Flag className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="truncate">Reports</span>
          </NavLink>
          <Link to="/" className={mobileNavClass({ isActive: false })}>
            <Store className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="truncate">Storefront</span>
          </Link>
        </nav>
      )}
    </div>
  );
}
