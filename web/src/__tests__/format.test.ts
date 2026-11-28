import { describe, expect, it } from 'vitest';
import { formatDistance, formatKhr, formatMinuteOfDay, formatPrimaryPrice, formatUsd, stockLabel } from '../lib/format';
import { localizedName, t } from '../lib/i18n';

describe('format helpers', () => {
  it('formats USD and handles nullish/NaN values', () => {
    expect(formatUsd(12.5)).toBe('$12.50');
    expect(formatUsd('3.999')).toBe('$4.00');
    expect(formatUsd(null)).toBe('—');
    expect(formatUsd(undefined)).toBe('—');
    expect(formatUsd('not-a-number')).toBe('—');
  });

  it('formats KHR with thousands separator', () => {
    expect(formatKhr(4100)).toBe('4,100 ៛');
    expect(formatKhr(12500.4)).toBe('12,500 ៛');
    expect(formatKhr(null)).toBe('—');
  });

  it('orders primary and secondary currency by preference', () => {
    expect(formatPrimaryPrice('2.50', 10200, 'USD')).toEqual({ primary: '$2.50', secondary: '10,200 ៛' });
    expect(formatPrimaryPrice('2.50', 10200, 'KHR')).toEqual({ primary: '10,200 ៛', secondary: '$2.50' });
  });

  it('formats distances in metres and kilometres', () => {
    expect(formatDistance(null)).toBe('');
    expect(formatDistance(350)).toBe('350 m');
    expect(formatDistance(1460)).toBe('1.5 km');
    expect(formatDistance(1200)).toBe('1.2 km');
  });

  it('formats minute of day as 24-hour HH:MM', () => {
    expect(formatMinuteOfDay(0)).toBe('00:00');
    expect(formatMinuteOfDay(9 * 60 + 5)).toBe('09:05');
    expect(formatMinuteOfDay(24 * 60)).toBe('00:00');
  });

  it('maps stock statuses to labels', () => {
    expect(stockLabel('IN_STOCK').text).toBe('In stock');
    expect(stockLabel('LOW_STOCK').text).toBe('Low stock');
    expect(stockLabel('OUT_OF_STOCK').text).toBe('Out of stock');
    expect(stockLabel('PREORDER').text).toBe('Preorder');
    expect(stockLabel('UNKNOWN').text).toBe('Check shop');
  });
});

describe('i18n helpers', () => {
  it('returns localized strings for EN, KM, and ZH', () => {
    expect(t('EN', 'brand')).toBe('Cambodia Commerce');
    expect(t('KM', 'brand')).toBe('ពាណិជ្ជកម្មកម្ពុជា');
    expect(t('ZH', 'brand')).toBe('柬埔寨比价商城');
  });

  it('falls back to English product name when Khmer name is absent', () => {
    expect(localizedName('KM', 'Milk', 'ទឹកដោះគោ')).toBe('ទឹកដោះគោ');
    expect(localizedName('KM', 'Milk', null)).toBe('Milk');
    expect(localizedName('EN', 'Milk', 'ទឹកដោះគោ')).toBe('Milk');
  });
});
