import { describe, expect, it } from 'vitest';
import { computeElementGap, pxToRem, remToPx } from '../core';

describe('page-ruler core', () => {
  it('computes disjoint and overlapping element gaps', () => {
    const a = { left: 0, top: 0, right: 100, bottom: 50, width: 100, height: 50 };
    const b = { left: 120, top: 70, right: 200, bottom: 120, width: 80, height: 50 };
    expect(computeElementGap(a, b)).toEqual({ dx: 20, dy: 20, overlapping: false });

    const c = { left: 50, top: 20, right: 150, bottom: 80, width: 100, height: 60 };
    expect(computeElementGap(a, c)).toEqual({ dx: 0, dy: 0, overlapping: true });
  });

  it('converts px and rem accurately', () => {
    expect(pxToRem(24, 16)).toBe(1.5);
    expect(remToPx(1.5, 16)).toBe(24);
  });
});
