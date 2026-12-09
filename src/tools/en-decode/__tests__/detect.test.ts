import { describe, expect, it } from 'vitest';
import enDecodePlugin from '../index';

describe('en-decode detect', () => {
  const detect = enDecodePlugin.detect!;

  it('ranks JWT highest', () => {
    const res = detect('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig');
    expect(res?.score).toBe(0.98);
    expect(res?.preview).toBe('JWT');
  });

  it('detects Unicode escapes, URL encoding, and Base64', () => {
    expect(detect('\\u5c0f\\u9526\\u56ca')?.preview).toBe('Unicode');
    expect(detect('hello%20world%21')?.preview).toBe('URL');
    expect(detect('VGhpcyBpcyBhIHRlc3Q=')?.preview).toBe('Base64');
  });

  it('rejects plain text', () => {
    expect(detect('hello world')).toBeNull();
  });
});
