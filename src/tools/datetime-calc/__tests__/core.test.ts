import { describe, expect, it } from 'vitest';
import {
  addDuration,
  filetimeToUnixMs,
  formatAllOutputs,
  generateCodeSnippet,
  parseTimestampInput,
  unixMsToFiletime,
} from '../core';

describe('datetime-calc core', () => {
  it('parses Unix seconds, milliseconds, microseconds, and ISO 8601', () => {
    expect(parseTimestampInput('1786543219')?.unit).toBe('s');
    expect(parseTimestampInput('1786543219876')?.unit).toBe('ms');
    expect(parseTimestampInput('1786543219876000')?.unit).toBe('us');
    expect(parseTimestampInput('2026-08-12T06:20:19.876Z')?.unit).toBe('iso');
  });

  it('converts Windows FILETIME with exact BigInt precision', () => {
    // 1970-01-01T00:00:00.000Z === 116444736000000000
    expect(unixMsToFiletime(0)).toBe('116444736000000000');
    expect(filetimeToUnixMs(116444736000000000n)).toBe(0);

    const parsed = parseTimestampInput('134011812198760000');
    expect(parsed?.unit).toBe('filetime');
    expect(parsed?.filetime).toBe('134011812198760000');
  });

  it('formats across timezones including DST', () => {
    // Winter vs Summer in America/New_York
    const winter = parseTimestampInput('2026-01-15T12:00:00Z')!;
    const summer = parseTimestampInput('2026-07-15T12:00:00Z')!;
    expect(formatAllOutputs(winter, 'America/New_York').local).toContain('07:00:00');
    expect(formatAllOutputs(summer, 'America/New_York').local).toContain('08:00:00');
  });

  it('adds and subtracts durations and generates code snippets', () => {
    const base = 1786543219876;
    const plus1Day = addDuration(base, 1, 'days', 1);
    expect(plus1Day - base).toBe(86_400_000);
    expect(generateCodeSnippet('js', base)).toContain('1786543219876');
    expect(generateCodeSnippet('sql', base)).toContain('FROM_UNIXTIME');
  });
});
