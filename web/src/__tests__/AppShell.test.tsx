import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Home, Store } from 'lucide-react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../components/AppShell';

vi.mock('../components/NotificationBell', () => ({
  NotificationBell: () => <div data-testid="notification-bell" />,
}));

vi.mock('../components/OfflineBanner', () => ({
  OfflineBanner: () => null,
}));

vi.mock('../components/ShellControls', () => ({
  BrandMarkLink: ({ badge }: { badge?: string }) => <span data-testid="brand-mark">{badge ?? 'Brand'}</span>,
  LocaleSelect: () => <select aria-label="Language" defaultValue="EN" />,
  CurrencySelect: () => <select aria-label="Display currency" defaultValue="USD" />,
  ThemeToggleButton: () => <button type="button">Theme</button>,
  AccountHeaderControl: () => <button type="button">Account</button>,
}));

function renderShell(showSidebar = true) {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route
          element={
            <AppShell
              brandTo="/"
              brandBadge="Workspace"
              showSidebar={showSidebar}
              sections={[
                {
                  title: 'Explore',
                  items: [{ to: '/', label: 'Catalog', icon: Home, end: true, badge: 3 }],
                },
              ]}
              switchLinks={[{ to: '/merchant', label: 'Merchant Studio', icon: Store }]}
            />
          }
        >
          <Route index element={<div>Main content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('AppShell', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('toggles sidebar collapse state and persists preference', async () => {
    const user = userEvent.setup();
    renderShell();

    expect(screen.getByText('Main content')).toBeInTheDocument();
    expect(screen.getByText('Explore')).toBeInTheDocument();
    expect(screen.getByText('Catalog')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('Merchant Studio')).toBeInTheDocument();

    const collapseBtn = screen.getByRole('button', { name: 'Collapse sidebar' });
    expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');

    await user.click(collapseBtn);

    expect(window.localStorage.getItem('cc_sidebar_collapsed')).toBe('1');
    const expandBtn = screen.getByRole('button', { name: 'Expand sidebar' });
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Explore')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Catalog' })).toHaveAttribute('title', 'Catalog');
  });

  it('omits sidebar when showSidebar is false', () => {
    renderShell(false);
    expect(screen.queryByRole('complementary', { name: 'Workspace navigation' })).not.toBeInTheDocument();
    expect(screen.getByText('Main content')).toBeInTheDocument();
  });
});
