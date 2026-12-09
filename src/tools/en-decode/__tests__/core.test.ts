import { describe, expect, it } from 'vitest';
import {
  computeHashes,
  decodeBase64,
  decodeHex,
  decodeHtmlEntities,
  decodeJwt,
  decodeUnicode,
  decodeUrl,
  encodeBase64,
  encodeHex,
  encodeHtmlEntities,
  encodeUnicode,
  encodeUrl,
  parseCookies,
} from '../core';

describe('en-decode core', () => {
  it('encodes and decodes UTF-8 Base64, URL, Unicode, Hex, and HTML entities', () => {
    const sample = '小锦囊 TinySide & <tag>';
    expect(decodeBase64(encodeBase64(sample))).toBe(sample);
    expect(decodeBase64(encodeBase64(sample, true))).toBe(sample);
    expect(decodeUrl(encodeUrl(sample))).toBe(sample);
    expect(decodeUnicode(encodeUnicode(sample))).toBe(sample);
    expect(decodeHex(encodeHex(sample))).toBe(sample);
    expect(decodeHtmlEntities(encodeHtmlEntities(sample))).toBe(sample);
  });

  it('computes RFC 1321 MD5 and WebCrypto SHA-256', async () => {
    const h = await computeHashes('abc');
    expect(h.md5).toBe('900150983cd24fb0d6963f7d28e17f72');
    expect(h.sha256).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('decodes JWT and flags expired tokens', () => {
    const expiredJwt =
      'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMiLCJleHAiOjE1MDAwMDAwMDB9.sig';
    const decoded = decodeJwt(expiredJwt);
    expect(decoded.payload.sub).toBe('123');
    expect(decoded.expired).toBe(true);
  });

  it('parses Cookie header string', () => {
    expect(parseCookies('sid=abc123; theme=dark')).toEqual([
      { name: 'sid', value: 'abc123' },
      { name: 'theme', value: 'dark' },
    ]);
  });
});
