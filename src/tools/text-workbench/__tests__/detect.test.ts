import { describe, expect, it } from 'vitest';
import textWorkbenchPlugin from '../index';

describe('text-workbench detect', () => {
  it('detects unified diff patches', () => {
    const patch = `--- a/file.txt\n+++ b/file.txt\n@@ -1,2 +1,2 @@\n-old\n+new`;
    const res = textWorkbenchPlugin.detect?.(patch);
    expect(res).not.toBeNull();
    expect(res!.score).toBeGreaterThanOrEqual(0.8);
  });

  it('ignores plain text', () => {
    expect(textWorkbenchPlugin.detect?.('just some ordinary text')).toBeNull();
  });
});
