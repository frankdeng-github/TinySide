import { describe, expect, it } from 'vitest';
import { extractPaletteFromPixels, pushColorHistory, rgbToFormats } from '../core';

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

  it('extracts distinct dominant palette colors from RGBA pixels', () => {
    const pixels = new Uint8ClampedArray([
      // 3 red pixels
      220, 20, 20, 255, 222, 22, 22, 255, 221, 21, 21, 255,
      // 2 teal pixels
      15, 118, 110, 255, 16, 120, 112, 255,
      // 1 transparent pixel (should be ignored)
      0, 0, 255, 0,
    ]);
    const palette = extractPaletteFromPixels(pixels, 4);
    expect(palette).toHaveLength(2);
    expect(palette[0]).toMatch(/^#D[BCDE]/); // Red dominant first
    expect(palette[1]).toMatch(/^#0F7|^#107/); // Teal second
  });
});
