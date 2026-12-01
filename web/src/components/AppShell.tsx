import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, type LucideIcon } from 'lucide-react';
import { sidebarIconNavClass, sidebarNavClass } from '../lib/nav';
import { NotificationBell } from './NotificationBell';
import { OfflineBanner } from './OfflineBanner';
import { AccountHeaderControl, BrandMarkLink, CurrencySelect, LocaleSelect, ThemeToggleButton } from './ShellControls';

export interface AppNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  badge?: number;
  badgeTone?: 'accent' | 'warning';
}

export interface AppNavSection {
  title?: string;
  items: AppNavItem[];
}

interface AppShellProps {
  brandTo: string;
  brandBadge?: string;
  signInRedirect?: string;
  sections: AppNavSection[];
  switchLinks?: AppNavItem[];
  showSidebar?: boolean;
  headerLeft?: ReactNode;
  headerRight?: ReactNode;
  mobileNav?: ReactNode;
  footer?: ReactNode;
  contentClassName?: string;
}

const SIDEBAR_STORAGE_KEY = 'cc_sidebar_collapsed';

function readCollapsedPref(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function AppShell({
  brandTo,
  brandBadge,
  signInRedirect,
  sections,
  switchLinks = [],
  showSidebar = true,
  headerLeft,
  headerRight,
  mobileNav,
  footer,
  contentClassName,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsedPref);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage write failures (private browsing / quota).
      }
      return next;
    });
  };

  return (
    <div className="flex min-h-screen w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {showSidebar && (
        <aside
          id="workspace-sidebar"
          aria-label="Workspace navigation"
          className={`hidden border-r border-[var(--border-hairline)] bg-[var(--bg-card)] transition-[width] duration-200 md:sticky md:top-0 md:flex md:h-screen md:shrink-0 md:flex-col ${
            collapsed ? 'w-[72px]' : 'w-64'
          }`}
        >
          <div
            className={`flex h-14 shrink-0 items-center border-b border-[var(--border-hairline)] px-3 ${
              collapsed ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            {!collapsed && (
              <div className="min-w-0 flex-1 overflow-hidden">
                <BrandMarkLink to={brandTo} />
              </div>
            )}
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-expanded={!collapsed}
              aria-controls="workspace-sidebar"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
              )}
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-2.5 py-3">
            {sections.map((section, idx) => (
              <div key={section.title ?? `section-${idx}`} className="space-y-1">
                {section.title && !collapsed && (
                  <div className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                    {section.title}
                  </div>
                )}
                {collapsed && idx > 0 && <div className="mx-2 my-2 border-t border-[var(--border-hairline)]" />}
                <nav className="space-y-1" aria-label={section.title ?? 'Primary navigation'}>
                  {section.items.map(({ to, label, icon: Icon, end, badge = 0, badgeTone = 'accent' }) => {
                    const dotColor = badgeTone === 'warning' ? 'bg-[var(--warning-ink)]' : 'bg-[#1A73E8]';
                    const pillClass =
                      badgeTone === 'warning' ? 'bg-[var(--warning-soft)] text-[var(--warning-ink)]' : 'bg-[#1A73E8] text-white';
                    return (
                      <NavLink
                        key={to}
                        to={to}
                        end={end}
                        title={collapsed ? label : undefined}
                        aria-label={label}
                        className={collapsed ? sidebarIconNavClass : sidebarNavClass}
                      >
                        <span className="relative inline-flex shrink-0 items-center justify-center">
                          <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                          {collapsed && badge > 0 && (
                            <span className={`absolute -top-1 -right-1 h-2 w-2 rounded-full ring-2 ring-[var(--bg-card)] ${dotColor}`} />
                          )}
                        </span>
                        {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
                        {!collapsed && badge > 0 && (
                          <span className={`tabular shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-medium ${pillClass}`}>
                            {badge > 99 ? '99+' : badge}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </nav>
              </div>
            ))}
          </div>

          {switchLinks.length > 0 && (
            <div className="shrink-0 space-y-1 border-t border-[var(--border-hairline)] p-2.5">
              {switchLinks.map(({ to, label, icon: Icon, badge = 0 }) => (
                <Link
                  key={to}
                  to={to}
                  title={collapsed ? label : undefined}
                  aria-label={label}
                  className={
                    collapsed
                      ? 'mx-auto flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]'
                      : 'flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]'
                  }
                >
                  <span className="relative inline-flex shrink-0 items-center justify-center">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                    {collapsed && badge > 0 && (
                      <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-[#1A73E8] ring-2 ring-[var(--bg-card)]" />
                    )}
                  </span>
                  {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
                  {!collapsed && badge > 0 && (
                    <span className="tabular shrink-0 rounded-full bg-[#1A73E8] px-1.5 py-0.5 text-[11px] font-medium text-white">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          )}
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 h-14 shrink-0 border-b border-[var(--border-hairline)] bg-[var(--bg-card)]/90 backdrop-blur-md">
          <div className="flex h-full w-full items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <div className={showSidebar && !collapsed ? 'flex min-w-0 items-center md:hidden' : 'flex min-w-0 items-center'}>
                <BrandMarkLink to={brandTo} badge={brandBadge} />
              </div>
              {showSidebar && !collapsed && brandBadge && (
                <span className="hidden rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-ink)] md:inline-flex">
                  {brandBadge}
                </span>
              )}
              {headerLeft && <div className="hidden min-w-0 items-center gap-2 md:flex">{headerLeft}</div>}
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {headerRight}
              <CurrencySelect />
              <LocaleSelect />
              <ThemeToggleButton />
              <NotificationBell />
              <AccountHeaderControl signInRedirect={signInRedirect} />
            </div>
          </div>
        </header>

        <OfflineBanner />

        <main className={contentClassName ?? 'w-full min-w-0 flex-1 px-4 py-4 pb-24 sm:px-6 sm:py-6 lg:px-8 md:pb-6'}>
          <Outlet />
        </main>

        {footer}
      </div>

      {mobileNav}
    </div>
  );
}
