import { describe, expect, it } from 'vitest';
import codeFormatterPlugin from '../index';

describe('code-formatter detect', () => {
  const detect = codeFormatterPlugin.detect!;

  it('detects SQL and HTML/XML snippets', () => {
    expect(detect('SELECT id FROM users')?.preview).toBe('SQL');
    expect(detect('<!DOCTYPE html><html></html>')?.preview).toBe('HTML / XML');
  });

  it('rejects plain text', () => {
    expect(detect('hello world')).toBeNull();
  });
});
