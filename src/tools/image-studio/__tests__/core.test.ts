import { describe, expect, it } from 'vitest';
import {
  buildIcoFromPngBuffers,
  clampCropRect,
  computeAspectCropRect,
  computeResizeDimensions,
  computeSavings,
  formatByteSize,
} from '../core';

describe('image-studio core', () => {
  it('computes resize dimensions with aspect lock and bounding fit', () => {
    expect(computeResizeDimensions(1920, 1080, 960, null, true)).toEqual({
      width: 960,
      height: 540,
    });
    expect(computeResizeDimensions(1920, 1080, 500, 500, true)).toEqual({
      width: 500,
      height: 281,
    });
    expect(computeResizeDimensions(1920, 1080, 500, 500, false)).toEqual({
      width: 500,
      height: 500,
    });
  });

  it('computes centered preset aspect crop rectangles and clamps bounds', () => {
    expect(computeAspectCropRect(1600, 900, '1:1')).toEqual({
      x: 350,
      y: 0,
      width: 900,
      height: 900,
    });
    expect(clampCropRect({ x: -10, y: 800, width: 500, height: 500 }, 1000, 900)).toEqual({
      x: 0,
      y: 800,
      width: 500,
      height: 100,
    });
  });

  it('calculates byte savings and human readable sizes', () => {
    const s = computeSavings(100_000, 35_000);
    expect(s.isSmaller).toBe(true);
    expect(s.savedBytes).toBe(65_000);
    expect(Math.round(s.ratioPercent)).toBe(65);
    expect(formatByteSize(1536)).toBe('1.5 KB');
  });

  it('builds a valid multi-frame ICO binary with accurate offsets', () => {
    const png16 = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);
    const png32 = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 5, 6, 7, 8, 9, 10]);
    const ico = buildIcoFromPngBuffers([
      { size: 16, png: png16 },
      { size: 32, png: png32 },
    ]);

    const view = new DataView(ico.buffer);
    expect(view.getUint16(0, true)).toBe(0); // reserved
    expect(view.getUint16(2, true)).toBe(1); // type ICO
    expect(view.getUint16(4, true)).toBe(2); // frame count

    // Entry 0 (16px)
    expect(view.getUint8(6)).toBe(16);
    expect(view.getUint32(14, true)).toBe(png16.byteLength);
    expect(view.getUint32(18, true)).toBe(6 + 2 * 16);

    // Entry 1 (32px)
    expect(view.getUint8(22)).toBe(32);
    expect(view.getUint32(30, true)).toBe(png32.byteLength);
    expect(view.getUint32(34, true)).toBe(6 + 2 * 16 + png16.byteLength);

    // Verify embedded payload bytes
    expect(Array.from(ico.slice(38, 38 + png16.byteLength))).toEqual(Array.from(png16));
    expect(Array.from(ico.slice(38 + png16.byteLength))).toEqual(Array.from(png32));
  });
});
