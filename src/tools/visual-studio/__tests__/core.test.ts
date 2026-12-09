import { describe, expect, it } from 'vitest';
import {
  buildChartSvg,
  buildMindmapSvg,
  buildPosterSvg,
  parseChartData,
  parseIndentTree,
} from '../core';

describe('visual-studio core', () => {
  it('parses chart data and builds bar/line/pie SVG', () => {
    const data = parseChartData('A, 10\nB, 20');
    expect(data).toHaveLength(2);
    expect(buildChartSvg('bar', data)).toContain('<svg');
    expect(buildChartSvg('pie', data)).toContain('<path');
  });

  it('builds mindmap and poster SVGs with XML escaping', () => {
    const tree = parseIndentTree('Root\n  Child <1>');
    expect(buildMindmapSvg(tree)).toContain('Child &lt;1&gt;');
    expect(
      buildPosterSvg({ title: 'A & B', subtitle: 'Sub', badge: 'v1', dark: true }),
    ).toContain('A &amp; B');
  });
});
