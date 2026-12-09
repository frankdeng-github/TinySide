import { describe, expect, it } from 'vitest';
import radixColorPlugin from '../index';

describe('radix-color detect', () => {
  const detect = radixColorPlugin.detect!;

  it('detects hex, rgb, hsl, and oklch colors', () => {
    expect(detect('#0F766E')?.score).toBe(0.92);
    expect(detect('oklch(50% 0.1 180)')?.score).toBe(0.92);
  });

  it('detects 0x and 0b radix literals', () => {
    expect(detect('0xdeadbeef')?.score).toBe(0.78);
    expect(detect('0b101010')?.score).toBe(0.78);
  });

  it('rejects plain text', () => {
    expect(detect('hello')).toBeNull();
  });
});
