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
  Users,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useUnreadChat } from '../../hooks/useUnreadChat';
import { mobileNavClass } from '../../lib/nav';
import { isModOrAdmin } from '../../lib/roles';
import { AppShell, type AppNavItem, type AppNavSection } from '../AppShell';

export function MerchantLayout() {
  const { user } = useAuth();
  const chatUnread = useUnreadChat();
  const canModerate = isModOrAdmin(user);

  const sections: AppNavSection[] = user
    ? [
        {
          title: 'Studio',
          items: [
            { to: '/merchant', label: 'Insights', icon: BarChart3, end: true },
            { to: '/merchant/listings', label: 'Prices & Stock', icon: Package },
            { to: '/merchant/branches', label: 'Branches', icon: MapPin },
            { to: '/merchant/promotions', label: 'Promotions', icon: Percent },
            { to: '/merchant/reviews', label: 'Reviews', icon: MessageSquare },
            { to: '/merchant/submissions', label: 'Submitted Products', icon: PackageCheck },
          ],
        },
        {
          title: 'Workspace',
          items: [
            { to: '/chat', label: 'Customer Chat', icon: MessageCircle, badge: chatUnread },
            { to: '/merchant/team', label: 'Team', icon: Users },
            { to: '/merchant/verification', label: 'Verify', icon: ShieldCheck },
            { to: '/merchant/settings', label: 'Business Profile', icon: Settings },
            { to: '/merchant/new', label: '+ Business', icon: PlusCircle },
          ],
        },
      ]
    : [];

  const switchLinks: AppNavItem[] = [
    { to: '/', label: 'Storefront', icon: ArrowLeft },
    ...(canModerate ? [{ to: '/admin', label: 'Admin Console', icon: ShieldCheck }] : []),
  ];

  const headerRight = (
    <>
      <Link
        to="/"
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] md:hidden"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
        <span className="hidden sm:inline">Storefront</span>
      </Link>

      {user && (
        <Link
          to="/chat"
          aria-label="Customer Chat"
          title="Customer Chat"
          className="relative inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] md:hidden"
        >
          <MessageCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span className="hidden sm:inline">Chat</span>
          {chatUnread > 0 && <span className="h-2 w-2 rounded-full bg-[#1A73E8]" />}
        </Link>
      )}

      <Link
        to="/settings"
        aria-label="Settings"
        title="Settings"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
      >
        <Settings className="h-4 w-4" strokeWidth={1.5} />
      </Link>
    </>
  );

  const mobileNav = user ? (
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
        <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.5} />
        <span className="truncate">Storefront</span>
      </Link>
    </nav>
  ) : null;

  return (
    <AppShell
      brandTo="/merchant"
      brandBadge="Merchant Studio"
      signInRedirect="/merchant"
      sections={sections}
      switchLinks={switchLinks}
      showSidebar={Boolean(user)}
      headerRight={headerRight}
      mobileNav={mobileNav}
    />
  );
}
