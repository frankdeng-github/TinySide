import { describe, expect, it } from 'vitest';
import {
  buildCurlCommand,
  buildUrlWithParams,
  extractOriginPattern,
  parseQueryParams,
  tryPrettyJson,
} from '../core';

describe('api-client core', () => {
  it('parses and rebuilds URL query params', () => {
    const params = parseQueryParams('https://example.com/api?a=1&b=2');
    expect(params).toEqual([
      { key: 'a', value: '1', enabled: true },
      { key: 'b', value: '2', enabled: true },
    ]);
    expect(buildUrlWithParams('https://example.com/api', params)).toBe(
      'https://example.com/api?a=1&b=2',
    );
  });

  it('extracts origin pattern for chrome.permissions.request', () => {
    expect(extractOriginPattern('https://api.github.com/users/octocat')).toBe(
      'https://api.github.com/*',
    );
    expect(extractOriginPattern('ftp://example.com')).toBeNull();
  });

  it('builds cURL command and pretty-prints BigInt JSON', () => {
    const curl = buildCurlCommand({
      method: 'POST',
      url: 'https://example.com/api',
      headers: [{ key: 'Content-Type', value: 'application/json', enabled: true }],
      body: '{"ok":true}',
    });
    expect(curl).toContain("curl -X POST 'https://example.com/api'");
    expect(curl).toContain("--data '{\"ok\":true}'");

    const pretty = tryPrettyJson('{"id":1786543219876543210}');
    expect(pretty.isJson).toBe(true);
    expect(pretty.formatted).toContain('1786543219876543210');
  });
});
