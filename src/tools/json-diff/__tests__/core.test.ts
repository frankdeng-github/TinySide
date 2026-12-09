import { describe, expect, it } from 'vitest';
import { diffJson } from '../core';

describe('json-diff core', () => {
  it('detects added, removed, and changed keys with BigInt precision', () => {
    const left = '{"id":1786543219876543210,"oldKey":true,"same":"ok"}';
    const right = '{"id":1786543219876543211,"newKey":42,"same":"ok"}';
    const res = diffJson(left, right);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.counts).toEqual({ added: 1, removed: 1, changed: 1 });
    const idChange = res.entries.find((e) => e.path === '$.id');
    expect(idChange).toEqual({
      path: '$.id',
      kind: 'changed',
      left: '1786543219876543210',
      right: '1786543219876543211',
    });
  });

  it('sorts keys before diffing when sortKeys is true', () => {
    const res = diffJson('{"b":1,"a":2}', '{"a":2,"b":1}', { sortKeys: true });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.entries).toEqual([]);
  });

  it('reports which side has invalid JSON', () => {
    const res = diffJson('{"a":1}', '{bad}');
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.side).toBe('right');
  });
});
