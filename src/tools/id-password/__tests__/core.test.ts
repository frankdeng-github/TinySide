import { describe, expect, it } from 'vitest';
import {
  decodeSnowflake,
  generateNanoId,
  generatePassword,
  generateSnowflake,
  generateUuidV4,
  generateUuidV7,
} from '../core';

describe('id-password core', () => {
  it('generates UUID v4, UUID v7, and NanoID', () => {
    expect(generateUuidV4()).toMatch(/^[0-9a-f-]{36}$/);
    expect(generateUuidV7()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-/);
    expect(generateNanoId(21)).toHaveLength(21);
  });

  it('round-trips Snowflake 64-bit IDs with BigInt', () => {
    const id = generateSnowflake(3, 2, 7);
    const decoded = decodeSnowflake(id);
    expect(decoded.datacenterId).toBe(2);
    expect(decoded.workerId).toBe(3);
    expect(decoded.sequence).toBe(7);
  });

  it('generates passwords with accurate entropy estimate', () => {
    const res = generatePassword({
      length: 16,
      upper: true,
      lower: true,
      digits: true,
      symbols: false,
    });
    expect(res.password).toHaveLength(16);
    expect(res.entropyBits).toBeGreaterThan(90);
  });
});
