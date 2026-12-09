import { describe, expect, it } from 'vitest';
import { buildPresetMessages, extractEndpointOrigin, parseSseLines } from '../core';

describe('ai-assistant core', () => {
  it('parses incremental SSE chunks and [DONE]', () => {
    const first = parseSseLines('data: {"choices":[{"delta":{"content":"Hel"}}]}\ndata: {"cho');
    expect(first.chunks).toEqual(['Hel']);
    expect(first.done).toBe(false);

    const second = parseSseLines(`${first.rest}ices":[{"delta":{"content":"lo"}}]}\ndata: [DONE]\n`);
    expect(second.chunks).toEqual(['lo']);
    expect(second.done).toBe(true);
  });

  it('builds preset messages and extracts origin', () => {
    const msgs = buildPresetMessages('explain', 'const x = 1;', 'sys');
    expect(msgs[1]?.content).toContain('Explain');
    expect(extractEndpointOrigin('http://localhost:11434/v1')).toBe('http://localhost:11434/*');
  });
});
