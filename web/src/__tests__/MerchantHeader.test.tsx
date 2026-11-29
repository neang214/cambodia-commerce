import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MerchantHeader } from '../components/merchant/MerchantHeader';

describe('MerchantHeader', () => {
  it('exposes the + Business action and horizontally scrollable tabs for mobile sellers', async () => {
    const user = userEvent.setup();
    const onTabChange = vi.fn();

    render(<MerchantHeader tab="insights" onTabChange={onTabChange} merchants={[]} activeMerchantId="" onSelectMerchant={vi.fn()} />);

    const tabBtn = screen.getByRole('button', { name: '+ Business' });
    expect(tabBtn).toBeInTheDocument();
    expect(tabBtn.parentElement).toHaveClass('overflow-x-auto');

    await user.click(tabBtn);
    expect(onTabChange).toHaveBeenCalledWith('new');
  });
});
