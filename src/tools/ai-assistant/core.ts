export type AiPresetId =
  | 'chat'
  | 'explain'
  | 'error'
  | 'json-schema'
  | 'summarize'
  | 'translate'
  | 'polish'
  | 'vision-ocr';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
  imageDataUrl?: string;
}

export type OpenAiMessagePayload =
  | { role: 'system' | 'user' | 'assistant'; content: string }
  | {
      role: 'user';
      content: Array<
        | { type: 'text'; text: string }
        | { type: 'image_url'; image_url: { url: string } }
      >;
    };

const PRESET_PREFIX: Record<AiPresetId, string> = {
  chat: '',
  explain: 'Explain the following code concisely:\n\n',
  error: 'Diagnose this error and give the exact fix:\n\n',
  'json-schema': 'Generate a strict JSON Schema (draft 2020-12) for this sample:\n\n',
  summarize: 'Summarize the following text in 3 concise bullet points:\n\n',
  translate:
    'Translate the following text accurately and naturally (Chinese <-> English auto-detect):\n\n',
  polish: 'Polish and improve the clarity, flow, and tone of the following text:\n\n',
  'vision-ocr':
    'Extract all visible text, tables, or code from the attached image faithfully. Preserve formatting:\n\n',
};

export function buildPresetMessages(
  preset: AiPresetId,
  input: string,
  systemPrompt: string,
  imageDataUrl?: string,
): ChatMessage[] {
  const trimmed = input.trim();
  const promptText = trimmed
    ? `${PRESET_PREFIX[preset]}${trimmed}`
    : PRESET_PREFIX[preset].trim() || 'Describe this image.';
  return [
    { role: 'system', content: systemPrompt },
    {
      role: 'user',
      content: promptText,
      ...(imageDataUrl ? { imageDataUrl } : {}),
    },
  ];
}

export function toOpenAiMessages(
  systemPrompt: string,
  history: ChatMessage[],
): OpenAiMessagePayload[] {
  const result: OpenAiMessagePayload[] = [{ role: 'system', content: systemPrompt }];
  for (const m of history) {
    if (m.role === 'user' && m.imageDataUrl) {
      result.push({
        role: 'user',
        content: [
          { type: 'text', text: m.content || 'Analyze this image.' },
          { type: 'image_url', image_url: { url: m.imageDataUrl } },
        ],
      });
    } else {
      result.push({ role: m.role, content: m.content });
    }
  }
  return result;
}

export function parseSseLines(buffer: string): {
  chunks: string[];
  rest: string;
  done: boolean;
} {
  const lines = buffer.split('\n');
  const rest = lines.pop() ?? '';
  const chunks: string[] = [];
  let done = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (payload === '[DONE]') {
      done = true;
      continue;
    }
    try {
      const parsed = JSON.parse(payload) as {
        choices?: Array<{ delta?: { content?: string } }>;
      };
      const delta = parsed.choices?.[0]?.delta?.content;
      if (typeof delta === 'string') chunks.push(delta);
    } catch {
      // Ignore partial/malformed SSE JSON lines
    }
  }

  return { chunks, rest, done };
}

export function extractEndpointOrigin(baseUrl: string): string | null {
  try {
    const u = new URL(baseUrl.trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return `${u.origin}/*`;
  } catch {
    return null;
  }
}
