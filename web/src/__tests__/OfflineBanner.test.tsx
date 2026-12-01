import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OfflineBanner } from '../components/OfflineBanner';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ locale: 'EN' }) }));

const setOnline = (value: boolean) => Object.defineProperty(navigator, 'onLine', { value, configurable: true });

describe('OfflineBanner', () => {
  afterEach(() => setOnline(true));

  it('is hidden while online', () => {
    setOnline(true);
    render(<OfflineBanner />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('appears when the connection drops and goes away when it returns', () => {
    setOnline(true);
    render(<OfflineBanner />);
    act(() => {
      setOnline(false);
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByRole('status').textContent).toMatch(/offline/i);
    act(() => {
      setOnline(true);
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.queryByRole('status')).toBeNull();
  });
});
