import { describe, expect, it } from 'vitest';
import { formatJson } from '../core';

function build10MbJson(): string {
  const item =
    '{"id":1786543219876543210,"name":"TinySide","active":true,"tags":["json","time","worker"],"meta":{"score":99.5,"note":"benchmark payload"}}';
  const count = Math.ceil((10 * 1024 * 1024) / (item.length + 1));
  return `[${Array.from({ length: count }, () => item).join(',')}]`;
}

describe('json-format 10MB benchmark', () => {
  it('parses and formats 10MB JSON within 1500ms', () => {
    const payload10Mb = build10MbJson();
    const start = performance.now();
    const res = formatJson(payload10Mb, 2);
    const elapsedMs = performance.now() - start;
    expect(res.ok).toBe(true);
    console.log(`[bench] 10MB formatJson elapsed: ${elapsedMs.toFixed(1)} ms`);
    expect(elapsedMs).toBeLessThanOrEqual(1500);
  });
});
