import { parse as losslessParse } from 'lossless-json';
import { describe, expect, it } from 'vitest';
import { flattenJsonTree, formatJsonPathSegment } from '../tree/flatten';

describe('json-format tree flatten', () => {
  it('formats JSONPath safely for special keys', () => {
    expect(formatJsonPathSegment('$', 'owner')).toBe('$.owner');
    expect(formatJsonPathSegment('$.items', 3)).toBe('$.items[3]');
    expect(formatJsonPathSegment('$', 'a.b')).toBe("$['a.b']");
  });

  it('flattens tree while preserving LosslessNumber BigInt', () => {
    const parsed = losslessParse('{"id":1786543219876543210,"a.b":[true,null]}');
    const rows = flattenJsonTree(parsed, new Set(['$', "$['a.b']"]));
    const idRow = rows.find((r) => r.path === '$.id');
    expect(idRow?.displayValue).toBe('1786543219876543210');
    expect(idRow?.isBigInt).toBe(true);
    expect(rows.find((r) => r.path === "$['a.b'][0]")?.valueType).toBe('boolean');
  });
});
