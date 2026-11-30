import { ArrowLeft, Building2, Flag, History, PackageCheck, Scale, ShieldCheck, Sliders, Store, Users } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useModerationOverview } from '../../hooks/useModerationOverview';
import { mobileNavClass } from '../../lib/nav';
import { isModOrAdmin, isSellerUser } from '../../lib/roles';
import { AppShell, type AppNavItem, type AppNavSection } from '../AppShell';

export function AdminLayout() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const canModerate = isModOrAdmin(user);
  const seller = isSellerUser(user);
  const { data: counts } = useModerationOverview();

  const sections: AppNavSection[] = canModerate
    ? [
        {
          title: 'Moderation',
          items: [
            {
              to: '/admin',
              label: 'Pending Products',
              icon: PackageCheck,
              end: true,
              badge: counts?.pendingProducts ?? 0,
              badgeTone: 'warning',
            },
            {
              to: '/admin/merchants',
              label: 'Merchants',
              icon: Building2,
              badge: counts?.pendingMerchants ?? 0,
              badgeTone: 'warning',
            },
            {
              to: '/admin/verifications',
              label: 'Verifications',
              icon: ShieldCheck,
              badge: counts?.pendingVerifications ?? 0,
              badgeTone: 'warning',
            },
            {
              to: '/admin/price-votes',
              label: 'Price Votes',
              icon: Scale,
              badge: counts?.pendingPriceVotes ?? 0,
              badgeTone: 'warning',
            },
            {
              to: '/admin/reports',
              label: 'Reports',
              icon: Flag,
              badge: counts?.openReports ?? 0,
              badgeTone: 'warning',
            },
            {
              to: '/admin/catalog',
              label: 'Catalog & FX',
              icon: Sliders,
            },
          ],
        },
        ...(isAdmin
          ? [
              {
                title: 'System Admin',
                items: [
                  { to: '/admin/users', label: 'Users & Roles', icon: Users },
                  { to: '/admin/audit', label: 'Audit Logs', icon: History },
                ],
              },
            ]
          : []),
      ]
    : [];

  const switchLinks: AppNavItem[] = [
    { to: '/', label: 'Storefront', icon: ArrowLeft },
    ...(seller ? [{ to: '/merchant', label: 'Merchant Studio', icon: Store }] : []),
  ];

  const headerRight = (
    <Link
      to="/"
      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] md:hidden"
    >
      <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
      <span className="hidden sm:inline">Storefront</span>
    </Link>
  );

  const mobileNav = canModerate ? (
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
        <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.5} />
        <span className="truncate">Storefront</span>
      </Link>
    </nav>
  ) : null;

  return (
    <AppShell
      brandTo="/admin"
      brandBadge={isAdmin ? 'Admin Console' : 'Moderation'}
      signInRedirect="/admin"
      sections={sections}
      switchLinks={switchLinks}
      showSidebar={canModerate}
      headerRight={headerRight}
      mobileNav={mobileNav}
    />
  );
}
