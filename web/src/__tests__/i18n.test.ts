import { describe, expect, it } from 'vitest';
import { detectLocale, isLocale, t } from '../lib/i18n';

describe('detectLocale', () => {
  it('uses Khmer when the browser lists it, even if English comes first', () => {
    expect(detectLocale(['km-KH'])).toBe('KM');
    expect(detectLocale(['en-US', 'km'])).toBe('KM');
  });
  it('uses Chinese when listed and Khmer is not', () => {
    expect(detectLocale(['zh-CN', 'en'])).toBe('ZH');
  });
  it('defaults to Khmer on Phnom Penh time and English elsewhere', () => {
    expect(detectLocale(['en-US'], 'Asia/Phnom_Penh')).toBe('KM');
    expect(detectLocale(['en-US'], 'America/New_York')).toBe('EN');
    expect(detectLocale([])).toBe('EN');
  });
});

describe('i18n', () => {
  it('knows the supported locales', () => {
    expect(isLocale('KM')).toBe(true);
    expect(isLocale('FR')).toBe(false);
    expect(isLocale(null)).toBe(false);
  });
  it('has Khmer and Chinese text for the new keys', () => {
    for (const key of [
      'payByKhqr',
      'scanToPay',
      'offlineNotice',
      'pillarVerified',
      'pillarBasket',
      'pillarKhqr',
      'brShareShop',
      'mCopyMenuLink',
    ] as const) {
      expect(t('KM', key)).not.toBe(t('EN', key));
      expect(t('ZH', key)).not.toBe(t('EN', key));
    }
  });
});
