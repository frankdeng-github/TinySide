import { describe, expect, it } from 'vitest';
import imageBase64Plugin from '../index';

describe('image-base64 detect', () => {
  const detect = imageBase64Plugin.detect!;

  it('detects image data URIs', () => {
    expect(
      detect('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB')?.score,
    ).toBe(0.96);
  });

  it('rejects non-image strings', () => {
    expect(detect('hello world')).toBeNull();
  });
});
