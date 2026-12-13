import { describe, expect, it } from 'vitest';
import {
  affixLines,
  analyzeTextStats,
  computeTextDiff,
  filterLines,
  formatUnifiedDiff,
  joinLines,
  splitToLines,
  transformText,
} from '../core';

describe('text-workbench core', () => {
  it('computes accurate CJK + Latin text statistics', () => {
    const stats = analyzeTextStats('Hello world\n你好世界');
    expect(stats.lines).toBe(2);
    expect(stats.nonEmptyLines).toBe(2);
    expect(stats.words).toBe(6); // 2 Latin + 4 CJK
    expect(stats.bytes).toBeGreaterThan(stats.chars);
    expect(stats.estimatedTokens).toBeGreaterThan(0);
  });

  it('computes line diffs and supports ignoreCase / ignoreWhitespace', () => {
    const res = computeTextDiff('a\nb\nc', 'a\nB\nd');
    expect(res.unchanged).toBe(1);
    expect(res.removed).toBe(2);
    expect(res.added).toBe(2);
    expect(formatUnifiedDiff(res.entries)).toContain('- b');
    expect(formatUnifiedDiff(res.entries)).toContain('+ B');

    const relaxed = computeTextDiff('  Hello  \nWorld', 'hello\nworld', {
      ignoreCase: true,
      ignoreWhitespace: true,
    });
    expect(relaxed.added).toBe(0);
    expect(relaxed.removed).toBe(0);
    expect(relaxed.unchanged).toBe(2);
  });

  it('transforms lines, naming styles, affixes, filters, and joins/splits', () => {
    expect(transformText(' b \n\n a \n b ', 'trim-lines')).toBe('b\n\na\nb');
    expect(transformText('b\n\na\nb', 'remove-blank')).toBe('b\na\nb');
    expect(transformText('b\na\nb', 'dedupe')).toBe('b\na');
    expect(transformText('10\n2\n1', 'sort-numeric')).toBe('1\n2\n10');

    expect(transformText('user_profile_id', 'camel')).toBe('userProfileId');
    expect(transformText('userProfileId', 'snake')).toBe('user_profile_id');
    expect(transformText('userProfileId', 'kebab')).toBe('user-profile-id');
    expect(transformText('user-profile-id', 'constant')).toBe('USER_PROFILE_ID');
    expect(transformText('hello world', 'pascal')).toBe('HelloWorld');

    expect(affixLines('a\nb', '"', '",')).toBe('"a",\n"b",');
    expect(joinLines('a\nb\nc', ', ')).toBe('a, b, c');
    expect(splitToLines('a,b,c', ',')).toBe('a\nb\nc');

    const kept = filterLines('apple\nbanana\napricot', '^ap', 'keep', true);
    expect(kept.ok).toBe(true);
    if (kept.ok) expect(kept.text).toBe('apple\napricot');
  });
});
