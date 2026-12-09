import { describe, expect, it } from 'vitest';
import { computeScrollOffsets, computeStitchDimensions } from '../core';

describe('page-capture core', () => {
  it('computes scroll offsets capped at maxSlices', () => {
    expect(computeScrollOffsets(2500, 1000)).toEqual([0, 1000, 1500]);
    expect(computeScrollOffsets(20_000, 1000, 5).length).toBe(5);
  });

  it('computes DPR-scaled stitch dimensions', () => {
    expect(computeStitchDimensions(1280, 2400, 2)).toEqual({ width: 2560, height: 4800 });
  });
});
