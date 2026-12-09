import { describe, expect, it } from 'vitest';
import jsonFormatPlugin from '../index';

describe('json-format detect', () => {
  const detect = jsonFormatPlugin.detect!;

  it('detects JSON objects and arrays', () => {
    expect(detect('  {"a":1}  ')?.score).toBe(0.9);
    expect(detect('[1, 2, 3]')?.score).toBe(0.9);
  });

  it('detects escaped JSON strings', () => {
    expect(detect('"{\\"a\\":1}"')?.score).toBe(0.7);
  });

  it('rejects non-JSON and JWT strings', () => {
    expect(detect('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0In0.sig')).toBeNull();
    expect(detect('hello world')).toBeNull();
    expect(detect('')).toBeNull();
  });

  it('stays fast on >50KB inputs', () => {
    const big = `{"data":"${'a'.repeat(60_000)}"}`;
    const start = performance.now();
    const res = detect(big);
    expect(res?.score).toBe(0.9);
    expect(performance.now() - start).toBeLessThan(5);
  });
});
