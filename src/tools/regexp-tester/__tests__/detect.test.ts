import { describe, expect, it } from 'vitest';
import regexpTesterPlugin from '../index';

describe('regexp-tester detect', () => {
  const detect = regexpTesterPlugin.detect!;

  it('detects /pattern/flags literals', () => {
    expect(detect('/^\\d+$/gi')?.score).toBe(0.75);
  });

  it('rejects plain strings', () => {
    expect(detect('hello world')).toBeNull();
  });
});
