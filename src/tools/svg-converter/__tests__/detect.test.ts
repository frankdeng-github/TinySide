import { describe, expect, it } from 'vitest';
import svgConverterPlugin from '../index';

describe('svg-converter detect', () => {
  const detect = svgConverterPlugin.detect!;

  it('detects SVG markup', () => {
    expect(detect('<svg viewBox="0 0 10 10"><rect/></svg>')?.score).toBe(0.93);
  });

  it('rejects non-SVG', () => {
    expect(detect('<div>hello</div>')).toBeNull();
  });
});
