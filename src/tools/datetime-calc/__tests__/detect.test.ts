import { describe, expect, it } from 'vitest';
import datetimeCalcPlugin from '../index';

describe('datetime-calc detect', () => {
  const detect = datetimeCalcPlugin.detect!;

  it('detects 10-digit seconds and 13-digit ms', () => {
    expect(detect('1786543219')?.score).toBe(0.95);
    expect(detect(' 1786543219876 ')?.score).toBe(0.95);
  });

  it('detects 18-digit FILETIME and ISO 8601', () => {
    expect(detect('134011812198760000')?.score).toBe(0.7);
    expect(detect('2026-08-12T06:20:19.876Z')?.score).toBe(0.8);
  });

  it('rejects 9/11/12/19-digit noise and JWTs', () => {
    expect(detect('123456789')).toBeNull();
    expect(detect('12345678901')).toBeNull();
    expect(detect('1234567890123456789')).toBeNull();
    expect(detect('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0In0.sig')).toBeNull();
  });
});
