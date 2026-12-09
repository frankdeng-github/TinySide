import { describe, expect, it } from 'vitest';
import { computeCnIdCheckDigit, formatMockOutput, generateMockRows } from '../core';

describe('data-mock core', () => {
  it('generates deterministic rows and valid 18-char CN ID check digits', () => {
    const rows = generateMockRows([{ name: 'idCard', type: 'cnIdCard' }], 3, 'zh-CN', 42);
    expect(rows.length).toBe(3);
    const id = String(rows[0]!.idCard);
    expect(id).toHaveLength(18);
    expect(id[17]).toBe(computeCnIdCheckDigit(id.slice(0, 17)));
  });

  it('formats rows as CSV and SQL', () => {
    const rows = [{ id: 1, name: 'TinySide' }];
    expect(formatMockOutput(rows, 'csv')).toContain('id,name');
    expect(formatMockOutput(rows, 'sql', 'users')).toContain('INSERT INTO `users`');
  });
});
