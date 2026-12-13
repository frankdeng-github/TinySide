import { describe, expect, it } from 'vitest';
import pdfToolkitPlugin from '../index';

describe('pdf-toolkit detect', () => {
  it('returns null for arbitrary text inputs', () => {
    expect(pdfToolkitPlugin.detect?.('hello pdf')).toBeNull();
  });
});
