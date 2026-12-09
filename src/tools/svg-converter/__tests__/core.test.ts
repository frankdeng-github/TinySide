import { describe, expect, it } from 'vitest';
import { computeExportDimensions, extractSvgDimensions, sanitizeSvg } from '../core';

describe('svg-converter core', () => {
  it('sanitizes XSS scripts and event handlers from SVG', () => {
    const dirty = '<svg width="64" height="64" onload="alert(1)"><script>alert(1)</script><rect width="64" height="64"/></svg>';
    const clean = sanitizeSvg(dirty);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onload');
    expect(clean).toContain('<rect');
  });

  it('extracts dimensions from attributes or viewBox and scales', () => {
    expect(extractSvgDimensions('<svg viewBox="0 0 120 80"></svg>')).toEqual({
      width: 120,
      height: 80,
    });
    expect(computeExportDimensions(120, 80, 2)).toEqual({ width: 240, height: 160 });
  });
});
