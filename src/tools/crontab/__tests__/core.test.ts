import { describe, expect, it } from 'vitest';
import { parseCron } from '../core';

describe('crontab core', () => {
  it('parses 5-field and 6-field cron expressions', () => {
    const res5 = parseCron('*/5 * * * *', 'en', 5);
    expect(res5.ok).toBe(true);
    if (res5.ok) {
      expect(res5.nextRuns).toHaveLength(5);
      expect(res5.description.toLowerCase()).toContain('5 minutes');
    }

    const res6 = parseCron('*/10 * * * * *', 'en', 3);
    expect(res6.ok && res6.nextRuns).toHaveLength(3);
  });

  it('rejects invalid cron expressions', () => {
    expect(parseCron('invalid cron', 'en').ok).toBe(false);
    const bi = parseCron('*/5 * * * *', 'zh-en');
    expect(bi.ok).toBe(true);
    if (bi.ok) {
      expect(bi.description).toContain(' / ');
      const [primary, secondary] = bi.description.split(' / ');
      expect(primary?.toLowerCase()).toContain('5 minutes');
      expect(secondary).toContain('5 分钟');
    }
  });
});
