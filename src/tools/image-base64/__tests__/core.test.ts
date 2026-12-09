import { describe, expect, it } from 'vitest';
import {
  buildCssSnippet,
  buildHtmlImgSnippet,
  guessMimeFromBase64,
  parseImageDataUri,
} from '../core';

describe('image-base64 core', () => {
  it('parses data URIs and guesses MIME from magic bytes', () => {
    const uri = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB';
    const parsed = parseImageDataUri(uri);
    expect(parsed?.mime).toBe('image/png');
    expect(guessMimeFromBase64('/9j/4AAQ')).toBe('image/jpeg');
  });

  it('builds CSS and HTML snippets', () => {
    expect(buildCssSnippet('data:image/png;base64,abc')).toContain('background-image: url(');
    expect(buildHtmlImgSnippet('data:image/png;base64,abc')).toContain('<img src=');
  });
});
