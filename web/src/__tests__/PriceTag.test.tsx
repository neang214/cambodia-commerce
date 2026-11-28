import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PriceTag } from '../components/PriceTag';
import { PreferencesProvider } from '../context/PreferencesContext';

const mockUseAuth = vi.fn();
vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

function renderWithPrefs(ui: React.ReactElement) {
  return render(<PreferencesProvider>{ui}</PreferencesProvider>);
}

describe('PriceTag', () => {
  beforeEach(() => {
    localStorage.clear();
    mockUseAuth.mockReturnValue({ currency: 'USD' });
  });

  it('shows USD primary and KHR secondary prices by default', () => {
    renderWithPrefs(<PriceTag priceUsd="5.50" priceKhr={22500} />);
    expect(screen.getByText('$5.50')).toBeInTheDocument();
    expect(screen.getByText('22,500 ៛')).toBeInTheDocument();
  });

  it('renders original strikethrough price when discounted', () => {
    renderWithPrefs(<PriceTag priceUsd="4.00" priceKhr={16400} originalUsd="5.00" originalKhr={20500} />);
    expect(screen.getByText('$4.00')).toBeInTheDocument();
    expect(screen.getByText('$5.00')).toHaveClass('line-through');
  });

  it('hides secondary currency when disabled in preferences', () => {
    localStorage.setItem('cc_ui_prefs', JSON.stringify({ showSecondaryCurrency: false }));
    renderWithPrefs(<PriceTag priceUsd="5.50" priceKhr={22500} />);
    expect(screen.getByText('$5.50')).toBeInTheDocument();
    expect(screen.queryByText('22,500 ៛')).not.toBeInTheDocument();
  });

  it('flips primary currency when user prefers KHR', () => {
    mockUseAuth.mockReturnValue({ currency: 'KHR' });
    renderWithPrefs(<PriceTag priceUsd="5.50" priceKhr={22500} />);
    expect(screen.getByText('22,500 ៛')).toHaveClass('text-emerald-700');
  });
});
