import { describe, expect, it } from 'vitest';
import idPasswordPlugin from '../index';

describe('id-password detect', () => {
  const detect = idPasswordPlugin.detect!;

  it('detects UUIDs', () => {
    expect(detect('550e8400-e29b-41d4-a716-446655440000')?.preview).toBe('UUID');
  });

  it('rejects plain text', () => {
    expect(detect('hello')).toBeNull();
  });
});
