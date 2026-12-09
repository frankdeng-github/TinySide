import { describe, expect, it } from 'vitest';
import crontabPlugin from '../index';

describe('crontab detect', () => {
  const detect = crontabPlugin.detect!;

  it('detects 5-field and 6-field cron expressions', () => {
    expect(detect('*/5 * * * *')?.score).toBe(0.85);
    expect(detect('0 9 * * 1-5')?.score).toBe(0.85);
  });

  it('rejects plain text', () => {
    expect(detect('hello world')).toBeNull();
  });
});
