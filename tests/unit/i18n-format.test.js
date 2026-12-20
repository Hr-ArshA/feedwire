import { describe, expect, it } from 'vitest';
import { MESSAGES } from '../../app/composables/useI18n.js';
import {
  deviceLabel,
  formatNumber,
  intervalLabel,
  timeAgo,
} from '../../app/utils/format.js';

describe('ui i18n and formatting', () => {
  it('keeps the en and fa dictionaries in sync', () => {
    expect(Object.keys(MESSAGES.fa).sort()).toEqual(Object.keys(MESSAGES.en).sort());
  });

  it('uses Persian digits and units in fa', () => {
    expect(formatNumber(1234, 'fa')).toMatch(/[۰-۹]/);
    expect(formatNumber(1234, 'en')).toBe('1,234');
    expect(timeAgo(new Date(Date.now() - 3 * 3600 * 1000), 'fa')).toContain('۳ ساعت پیش');
    expect(intervalLabel(0, 'fa')).toBe('متوقف');
    expect(intervalLabel(60, 'en')).toBe('1h');
  });

  it('formats relative time and devices', () => {
    expect(timeAgo(new Date(Date.now() - 3 * 3600 * 1000), 'en')).toBe('3h ago');
    expect(
      deviceLabel('Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36', 'en')
    ).toBe('Chrome on Windows');
  });
});
