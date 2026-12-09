import { describe, expect, it } from 'vitest';
import {
  computeWaterfallSegments,
  DEMO_PERF_SNAPSHOT,
  rateVital,
  summarizeResources,
} from '../core';

describe('perf-monitor core', () => {
  it('rates Core Web Vitals according to Google thresholds', () => {
    expect(rateVital('lcp', 1200)).toBe('good');
    expect(rateVital('lcp', 3000)).toBe('needs-improvement');
    expect(rateVital('lcp', 5000)).toBe('poor');
    expect(rateVital('cls', 0.05)).toBe('good');
  });

  it('computes waterfall segments and resource summary', () => {
    const segs = computeWaterfallSegments(DEMO_PERF_SNAPSHOT.navigation);
    expect(segs.length).toBeGreaterThan(0);
    const sum = summarizeResources(DEMO_PERF_SNAPSHOT.resources);
    expect(sum.script?.count).toBe(1);
  });
});
