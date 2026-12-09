import { describe, expect, it } from 'vitest';
import { pushColorHistory, rgbToFormats } from '../core';

describe('color-picker core', () => {
  it('formats RGB to HEX, RGB, and HSL', () => {
    expect(rgbToFormats(15, 118, 110)).toEqual({
      hex: '#0F766E',
      rgb: 'rgb(15, 118, 110)',
      hsl: 'hsl(175, 77%, 26%)',
    });
  });

  it('deduplicates and caps color history', () => {
    const next = pushColorHistory(['#111111', '#222222'], '#111111', 2);
    expect(next).toEqual(['#111111', '#222222']);
  });
});
