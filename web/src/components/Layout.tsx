import { Heart, Home, MapPin, MessageCircle, Settings, ShieldCheck, ShoppingBasket, Store, User as UserIcon } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCompareBasket } from '../context/CompareBasketContext';
import { useUnreadChat } from '../hooks/useUnreadChat';
import { t } from '../lib/i18n';
import { mobileNavClass } from '../lib/nav';
import { isModOrAdmin, isSellerUser } from '../lib/roles';
import { AppShell, type AppNavItem, type AppNavSection } from './AppShell';

export function Layout() {
  const { user, locale, currency, setCurrency } = useAuth();
  const { items: basketItems } = useCompareBasket();
  const chatUnread = useUnreadChat();
  const canModerate = isModOrAdmin(user);
  const seller = isSellerUser(user);

  const sections: AppNavSection[] = [
    {
      title: 'Explore',
      items: [
        { to: '/', label: t(locale, 'catalog'), icon: Home, end: true },
        { to: '/nearby', label: t(locale, 'nearby'), icon: MapPin },
        { to: '/compare', label: t(locale, 'compare'), icon: ShoppingBasket, badge: basketItems.length },
        { to: '/saved', label: 'Saved', icon: Heart },
        { to: '/chat', label: t(locale, 'chat'), icon: MessageCircle, badge: chatUnread },
      ],
    },
    {
      title: 'Preferences',
      items: [
        ...(user ? [{ to: '/account', label: t(locale, 'account'), icon: UserIcon }] : []),
        { to: '/settings', label: t(locale, 'settings'), icon: Settings },
      ],
    },
  ];

  const switchLinks: AppNavItem[] = [
    { to: '/merchant', label: seller ? 'Merchant Studio' : 'Sell on App', icon: Store },
    ...(canModerate ? [{ to: '/admin', label: t(locale, 'admin'), icon: ShieldCheck }] : []),
  ];

  const headerRight = (
    <>
      <div
        role="group"
        aria-label="Display currency"
        className="flex items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5 text-xs font-medium"
      >
        {(['USD', 'KHR'] as const).map((c) => {
          const active = currency === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => setCurrency(c)}
              aria-pressed={active}
              className={`rounded-full px-2 py-0.5 transition-colors sm:px-2.5 sm:py-1 ${
                active ? 'bg-[#1A73E8] text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {c}
            </button>
          );
        })}
      </div>

      <Link
        to="/settings"
        aria-label={t(locale, 'settings')}
        title={t(locale, 'settings')}
        className="hidden h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] sm:inline-flex md:hidden"
      >
        <Settings className="h-4 w-4" strokeWidth={1.5} />
      </Link>
    </>
  );

  const mobileNav = (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[var(--border-hairline)] bg-[var(--bg-card)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <NavLink to="/" end className={mobileNavClass}>
        <Home className="h-4 w-4 shrink-0" strokeWidth={1.5} />
        <span className="truncate">{t(locale, 'catalog')}</span>
      </NavLink>
      <NavLink to="/nearby" className={mobileNavClass}>
        <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.5} />
        <span className="truncate">{t(locale, 'nearby')}</span>
      </NavLink>
      <NavLink to="/compare" className={mobileNavClass}>
        <span className="relative inline-flex">
          <ShoppingBasket className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          {basketItems.length > 0 && (
            <span className="tabular absolute -top-1.5 -right-2 rounded-full bg-[#1A73E8] px-1 text-[9px] leading-[14px] font-medium text-white">
              {basketItems.length}
            </span>
          )}
        </span>
        <span className="truncate">{t(locale, 'compare')}</span>
      </NavLink>
      <NavLink to="/chat" className={mobileNavClass}>
        <span className="relative inline-flex">
          <MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          {chatUnread > 0 && (
            <span className="tabular absolute -top-1.5 -right-2 rounded-full bg-[#1A73E8] px-1 text-[9px] leading-[14px] font-medium text-white">
              {chatUnread > 9 ? '9+' : chatUnread}
            </span>
          )}
        </span>
        <span className="truncate">{t(locale, 'chat')}</span>
      </NavLink>
      <NavLink to={user ? '/account' : '/settings'} className={mobileNavClass}>
        <UserIcon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
        <span className="truncate">{user ? t(locale, 'account') : t(locale, 'settings')}</span>
      </NavLink>
    </nav>
  );

  return <AppShell brandTo="/" sections={sections} switchLinks={switchLinks} headerRight={headerRight} mobileNav={mobileNav} />;
}
