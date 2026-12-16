import { describe, expect, it } from 'vitest';
import { DOCS_BASE_URL, getDocsUrl } from '../docsLink';

describe('docsLink', () => {
  it('defaults to English docs URL for en and zh-en locales', () => {
    expect(getDocsUrl('en')).toBe(DOCS_BASE_URL);
    expect(getDocsUrl('zh-en')).toBe(DOCS_BASE_URL);
  });

  it('passes ?lang=zh-CN when the user is in Simplified Chinese mode', () => {
    expect(getDocsUrl('zh-CN')).toBe(`${DOCS_BASE_URL}?lang=zh-CN`);
  });
});
