export type AiPresetId = 'chat' | 'explain' | 'error' | 'json-schema' | 'summarize';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export function buildPresetMessages(
  preset: AiPresetId,
  input: string,
  systemPrompt: string,
): ChatMessage[] {
  const prefix: Record<AiPresetId, string> = {
    chat: '',
    explain: 'Explain the following code concisely:\n\n',
    error: 'Diagnose this error and give the exact fix:\n\n',
    'json-schema': 'Generate a strict JSON Schema (draft 2020-12) for this sample:\n\n',
    summarize: 'Summarize the following text in 3 bullet points:\n\n',
  };
  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `${prefix[preset]}${input}` },
  ];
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
