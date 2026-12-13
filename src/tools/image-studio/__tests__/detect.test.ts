import { describe, expect, it } from 'vitest';
import imageStudioPlugin from '../index';

describe('image-studio detect', () => {
  it('detects image data URI with lower score than image-base64', () => {
    const res = imageStudioPlugin.detect?.(
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB',
    );
    expect(res).not.toBeNull();
    expect(res!.score).toBeGreaterThan(0);
    expect(res!.score).toBeLessThan(0.96);
  });

  it('ignores non-image strings', () => {
    expect(imageStudioPlugin.detect?.('hello world')).toBeNull();
  });
});
