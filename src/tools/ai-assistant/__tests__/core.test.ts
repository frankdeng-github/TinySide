import { describe, expect, it } from 'vitest';
import {
  buildPresetMessages,
  extractEndpointOrigin,
  parseSseLines,
  toOpenAiMessages,
} from '../core';

describe('ai-assistant core', () => {
  it('parses incremental SSE chunks and [DONE]', () => {
    const first = parseSseLines('data: {"choices":[{"delta":{"content":"Hel"}}]}\ndata: {"cho');
    expect(first.chunks).toEqual(['Hel']);
    expect(first.done).toBe(false);

    const second = parseSseLines(`${first.rest}ices":[{"delta":{"content":"lo"}}]}\ndata: [DONE]\n`);
    expect(second.chunks).toEqual(['lo']);
    expect(second.done).toBe(true);
  });

  it('builds preset messages including translate, polish, vision-ocr, and extracts origin', () => {
    const msgs = buildPresetMessages('explain', 'const x = 1;', 'sys');
    expect(msgs[1]?.content).toContain('Explain');
    expect(buildPresetMessages('translate', '你好', 'sys')[1]?.content).toContain('Translate');
    expect(buildPresetMessages('polish', 'draft', 'sys')[1]?.content).toContain('Polish');
    expect(extractEndpointOrigin('http://localhost:11434/v1')).toBe('http://localhost:11434/*');
  });

  it('serializes multimodal vision payloads when imageDataUrl is attached', () => {
    const dataUrl = 'data:image/png;base64,AAAA';
    const [, userMsg] = buildPresetMessages('vision-ocr', '', 'sys', dataUrl);
    const payload = toOpenAiMessages('sys', [userMsg!]);
    expect(payload).toHaveLength(2);
    expect(Array.isArray(payload[1]?.content)).toBe(true);
    if (Array.isArray(payload[1]?.content)) {
      expect(payload[1].content[1]).toEqual({
        type: 'image_url',
        image_url: { url: dataUrl },
      });
    }
  });
});
