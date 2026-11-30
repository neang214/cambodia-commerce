import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  MapPin,
  MessageCircle,
  MessageSquare,
  Package,
  PackageCheck,
  Percent,
  PlusCircle,
  Settings,
  ShieldCheck,
  Store,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useUnreadChat } from '../../hooks/useUnreadChat';
import { mobileNavClass, sidebarNavClass } from '../../lib/nav';
import { NotificationBell } from '../NotificationBell';
import { AccountHeaderControl, BrandMarkLink, ThemeToggleButton } from '../ShellControls';

const STUDIO_NAV = [
  { to: '/merchant', label: 'Insights', icon: BarChart3, end: true },
  { to: '/merchant/listings', label: 'Prices & Stock', icon: Package },
  { to: '/merchant/branches', label: 'Branches', icon: MapPin },
  { to: '/merchant/promotions', label: 'Promotions', icon: Percent },
  { to: '/merchant/reviews', label: 'Reviews', icon: MessageSquare },
  { to: '/merchant/submissions', label: 'Submitted Products', icon: PackageCheck },
  { to: '/merchant/team', label: 'Team', icon: Users },
  { to: '/merchant/verification', label: 'Verify', icon: ShieldCheck },
  { to: '/merchant/settings', label: 'Business Profile', icon: Settings },
  { to: '/merchant/new', label: '+ Business', icon: PlusCircle },
];

/** Dedicated Seller Studio workspace shell isolating merchant workflows from buyer shopping chrome. */
export function MerchantLayout() {
  const { user } = useAuth();
  const chatUnread = useUnreadChat();

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-card)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <BrandMarkLink to="/merchant" badge="Merchant Studio" />

          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-ink)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Storefront</span>
            </Link>

            <Link
              to="/chat"
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--accent-ink)]"
              aria-label="Customer messages"
              title="Customer messages"
            >
              <MessageCircle className="h-4 w-4" strokeWidth={1.5} />
              {chatUnread > 0 && (
                <span className="tabular absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#1A73E8] px-1 text-[10px] font-semibold text-white">
                  {chatUnread}
                </span>
              )}
            </Link>

            <ThemeToggleButton />
            <NotificationBell />

            <Link
              to="/settings"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              aria-label="Settings"
              title="Settings"
            >
              <Settings className="h-4 w-4" strokeWidth={1.5} />
            </Link>

            <AccountHeaderControl signInRedirect="/merchant" />
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-6 px-4 py-6 pb-24 sm:px-6 sm:py-8 md:pb-12">
        {user && (
          <aside className="hidden w-52 shrink-0 flex-col justify-between md:flex">
            <nav aria-label="Merchant Studio navigation" className="sticky top-20 space-y-1">
              {STUDIO_NAV.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={sidebarNavClass}>
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">{label}</span>
                </NavLink>
              ))}

              <div className="my-3 border-t border-[var(--border-hairline)]" />

              <Link
                to="/chat"
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                <MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span className="min-w-0 flex-1 truncate">Customer Chat</span>
                {chatUnread > 0 && (
                  <span className="tabular rounded-full bg-[#1A73E8] px-1.5 py-0.5 text-[10px] font-semibold text-white">{chatUnread}</span>
                )}
              </Link>
              <Link
                to="/"
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                <Store className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span className="truncate">View Public Shop</span>
              </Link>
            </nav>
          </aside>
        )}

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>

      {user && (
        <nav
          aria-label="Mobile merchant navigation"
          className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[var(--border-hairline)] bg-[var(--bg-card)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
        >
          <NavLink to="/merchant" end className={mobileNavClass}>
            <BarChart3 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="truncate">Insights</span>
          </NavLink>
          <NavLink to="/merchant/listings" className={mobileNavClass}>
            <Package className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="truncate">Prices</span>
          </NavLink>
          <NavLink to="/merchant/branches" className={mobileNavClass}>
            <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="truncate">Branches</span>
          </NavLink>
          <NavLink to="/merchant/promotions" className={mobileNavClass}>
            <Percent className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="truncate">Promos</span>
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
