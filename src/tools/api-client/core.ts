import { parse as losslessParse, stringify as losslessStringify } from 'lossless-json';

export interface KeyValueRow {
  key: string;
  value: string;
  enabled: boolean;
}

export function parseQueryParams(rawUrl: string): KeyValueRow[] {
  try {
    const u = new URL(rawUrl);
    const out: KeyValueRow[] = [];
    u.searchParams.forEach((value, key) => {
      out.push({ key, value, enabled: true });
    });
    return out;
  } catch {
    return [];
  }
}

export function buildUrlWithParams(rawUrl: string, params: KeyValueRow[]): string {
  try {
    const u = new URL(rawUrl);
    u.search = '';
    for (const p of params) {
      if (p.enabled && p.key) {
        u.searchParams.append(p.key, p.value);
      }
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

export function extractOriginPattern(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return `${u.origin}/*`;
  } catch {
    return null;
  }
}

export function buildCurlCommand(req: {
  method: string;
  url: string;
  headers: KeyValueRow[];
  body?: string;
}): string {
  const parts = [`curl -X ${req.method} '${req.url.replace(/'/g, "'\\''")}'`];
  for (const h of req.headers) {
    if (h.enabled && h.key) {
      parts.push(`-H '${h.key}: ${h.value.replace(/'/g, "'\\''")}'`);
    }
  }
  if (req.body && req.method !== 'GET' && req.method !== 'HEAD') {
    parts.push(`--data '${req.body.replace(/'/g, "'\\''")}'`);
  }
  return parts.join(' \\\n  ');
}

export function tryPrettyJson(text: string): { isJson: boolean; formatted: string } {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return { isJson: false, formatted: text };
  }
  try {
    const parsed = losslessParse(trimmed);
    return {
      isJson: true,
      formatted: losslessStringify(parsed, undefined, 2) ?? text,
    };
  } catch {
    return { isJson: false, formatted: text };
  }
}
