import { describe, expect, it } from 'vitest';
import { classifyTabError, isRestrictedUrl } from '../tabError';

describe('tabError helpers', () => {
  it('identifies restricted browser and store URLs', () => {
    expect(isRestrictedUrl('chrome://extensions/')).toBe(true);
    expect(isRestrictedUrl('edge://settings')).toBe(true);
    expect(isRestrictedUrl('about:blank')).toBe(true);
    expect(isRestrictedUrl('chrome-extension://abc/popup.html')).toBe(true);
    expect(isRestrictedUrl('https://chromewebstore.google.com/detail/foo')).toBe(true);
    expect(isRestrictedUrl('https://github.com/frankdeng-github/TinySide')).toBe(false);
    expect(isRestrictedUrl('http://127.0.0.1:8080/')).toBe(false);
  });

  it('classifies Chrome scripting errors accurately', () => {
    expect(classifyTabError(new Error('Cannot access a chrome:// URL'))).toBe('restricted');
    expect(classifyTabError(new Error('The extensions gallery cannot be scripted.'))).toBe('restricted');
    expect(classifyTabError(new Error('Cannot access contents of url "https://example.com/". Extension manifest must request permission to access this host.'))).toBe('permission');
    expect(classifyTabError(new Error('Network timeout'))).toBe('unknown');
  });
});
