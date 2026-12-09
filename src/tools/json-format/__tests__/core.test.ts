import { describe, expect, it } from 'vitest';
import { escapeJson, formatJson, minifyJson, sortJsonKeys, unescapeJson } from '../core';

describe('json-format core', () => {
  it('preserves 18+ digit BigInt through format, minify, and sortKeys', () => {
    const raw = '{"z":1,"id":1786543219876543210,"a":true}';
    const formatted = formatJson(raw, 2);
    expect(formatted.ok).toBe(true);
    if (!formatted.ok) return;
    expect(formatted.text).toContain('1786543219876543210');
    expect(formatted.stats.hasBigInt).toBe(true);

    const minified = minifyJson(formatted.text);
    expect(minified.ok).toBe(true);
    if (!minified.ok) return;
    expect(minified.text).toBe('{"z":1,"id":1786543219876543210,"a":true}');

    const sorted = sortJsonKeys(formatted.text, 2);
    expect(sorted.ok).toBe(true);
    if (!sorted.ok) return;
    const keysOrder = sorted.text.indexOf('"a"') < sorted.text.indexOf('"id"') &&
      sorted.text.indexOf('"id"') < sorted.text.indexOf('"z"');
    expect(keysOrder).toBe(true);
    expect(sorted.text).toContain('1786543219876543210');
  });

  it('escapes and unescapes JSON strings reversibly', () => {
    const raw = '{"hello":"world\\nline2"}';
    const escaped = escapeJson(raw);
    const unescaped = unescapeJson(escaped);
    expect(unescaped).toEqual({ ok: true, text: raw });
  });

  it('reports line and column on invalid JSON', () => {
    const bad = '{\n  "a": 1,\n  "b": \n}';
    const res = formatJson(bad, 2);
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error.line).toBeGreaterThanOrEqual(1);
    expect(res.error.column).toBeGreaterThanOrEqual(1);
  });
});
