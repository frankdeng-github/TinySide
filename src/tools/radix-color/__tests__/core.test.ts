import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  convertRadixAll,
  formatColorAll,
  parseBigIntInBase,
  parseColor,
} from '../core';

describe('radix-color core', () => {
  it('converts 128-bit BigInt across bases losslessly', () => {
    const big = '340282366920938463463374607431768211455'; // 2^128 - 1
    const res = convertRadixAll(big, 10, 32);
    expect(res.hex).toBe('FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF');
    expect(res.bits).toBe(128);
    expect(parseBigIntInBase('-0xff', 16)).toBe(-255n);
  });

  it('parses and converts colors to HEX, RGB, HSL, and OKLCH', () => {
    const c = parseColor('#0F766E')!;
    expect(c).toEqual({ r: 15, g: 118, b: 110, a: 1 });
    const all = formatColorAll(c);
    expect(all.hex).toBe('#0F766E');
    expect(all.rgb).toBe('rgb(15, 118, 110)');
    expect(all.oklch).toMatch(/^oklch\(/);
  });

  it('computes WCAG 2.1 contrast ratio accurately', () => {
    const black = parseColor('#000000')!;
    const white = parseColor('#FFFFFF')!;
    const res = contrastRatio(black, white);
    expect(res.ratio).toBe(21);
    expect(res.aaaNormal).toBe(true);
  });
});
