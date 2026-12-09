import { describe, expect, it } from 'vitest';
import { runRegex } from '../core';

describe('regexp-tester core', () => {
  it('extracts matches and named/numbered capture groups', () => {
    const res = runRegex('(?<y>\\d{4})-(\\d{2})', 'g', '2026-12 and 2027-01');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.matches.length).toBe(2);
    expect(res.matches[0]?.groups?.y).toBe('2026');
    expect(res.matches[0]?.captures).toEqual(['2026', '12']);
  });

  it('handles zero-length matches safely without infinite loops', () => {
    const res = runRegex('a*', 'g', 'bb');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.matches.length).toBe(3);
  });

  it('replaces matches and reports invalid patterns', () => {
    const rep = runRegex('\\d+', 'g', 'a1 b2', '#');
    expect(rep.ok && rep.replaced).toBe('a# b#');

    const bad = runRegex('([unclosed', 'g', 'test');
    expect(bad.ok).toBe(false);
  });
});
