import { describe, expect, it } from 'vitest';
import {
  exportUserscriptFile,
  parseUserscriptMetadata,
  validateMatchPattern,
} from '../core';

describe('page-monkey core', () => {
  it('parses and exports ==UserScript== metadata', () => {
    const exported = exportUserscriptFile({
      name: 'Demo',
      matches: ['https://github.com/*'],
      runAt: 'document_end',
      code: 'console.log(1);',
    });
    const parsed = parseUserscriptMetadata(exported);
    expect(parsed).toEqual({
      name: 'Demo',
      matches: ['https://github.com/*'],
      runAt: 'document_end',
    });
  });

  it('validates match patterns', () => {
    expect(validateMatchPattern('https://example.com/*')).toBe(true);
    expect(validateMatchPattern('invalid')).toBe(false);
  });
});
