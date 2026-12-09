export interface RegexMatchItem {
  index: number;
  end: number;
  text: string;
  captures: string[];
  groups?: Record<string, string>;
}

export interface HighlightSegment {
  text: string;
  isMatch: boolean;
  matchIndex?: number;
}

export type RegexRunResult =
  | {
      ok: true;
      matches: RegexMatchItem[];
      segments: HighlightSegment[];
      replaced?: string;
      elapsedMs: number;
    }
  | {
      ok: false;
      error: string;
    };

const ALLOWED_FLAGS = new Set(['g', 'i', 'm', 's', 'u']);
const MAX_MATCHES = 5_000;

export function sanitizeFlags(flags: string): string {
  const seen = new Set<string>();
  for (const ch of flags) {
    if (ALLOWED_FLAGS.has(ch)) seen.add(ch);
  }
  return Array.from(seen).join('');
}

export function runRegex(
  pattern: string,
  flags: string,
  text: string,
  replacement?: string,
): RegexRunResult {
  const start = performance.now();
  if (!pattern) {
    return {
      ok: true,
      matches: [],
      segments: text ? [{ text, isMatch: false }] : [],
      replaced: replacement !== undefined ? text : undefined,
      elapsedMs: 0,
    };
  }

  const safeFlags = sanitizeFlags(flags);
  let re: RegExp;
  try {
    re = new RegExp(pattern, safeFlags);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  const matches: RegexMatchItem[] = [];
  if (re.global) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      matches.push({
        index: m.index,
        end: m.index + m[0].length,
        text: m[0],
        captures: m.slice(1).map((c) => c ?? ''),
        groups: m.groups ? { ...m.groups } : undefined,
      });
      if (m[0].length === 0) {
        re.lastIndex++;
      }
      if (matches.length >= MAX_MATCHES) break;
    }
  } else {
    const m = re.exec(text);
    if (m) {
      matches.push({
        index: m.index,
        end: m.index + m[0].length,
        text: m[0],
        captures: m.slice(1).map((c) => c ?? ''),
        groups: m.groups ? { ...m.groups } : undefined,
      });
    }
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  matches.forEach((m, idx) => {
    if (m.index > cursor) {
      segments.push({ text: text.slice(cursor, m.index), isMatch: false });
    }
    if (m.end > m.index) {
      segments.push({ text: text.slice(m.index, m.end), isMatch: true, matchIndex: idx });
    }
    cursor = Math.max(cursor, m.end);
  });
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), isMatch: false });
  }

  let replaced: string | undefined;
  if (replacement !== undefined) {
    const repRe = new RegExp(pattern, safeFlags);
    replaced = text.replace(repRe, replacement);
  }

  return {
    ok: true,
    matches,
    segments,
    replaced,
    elapsedMs: performance.now() - start,
  };
}

export interface RegexTemplate {
  id: string;
  label: string;
  pattern: string;
  flags: string;
  sample: string;
}

export const REGEX_TEMPLATES: RegexTemplate[] = [
  {
    id: 'email',
    label: 'Email',
    pattern: '[\\w.+-]+@[\\w-]+\\.[\\w.-]+',
    flags: 'g',
    sample: 'Contact: dev@tinyside.app, support@example.org',
  },
  {
    id: 'cn-mobile',
    label: 'CN Mobile',
    pattern: '1[3-9]\\d{9}',
    flags: 'g',
    sample: 'Phone: 13800138000, invalid: 12345678901',
  },
  {
    id: 'url',
    label: 'URL',
    pattern: 'https?://[\\w.-]+(?:/[\\w./?%&=-]*)?',
    flags: 'g',
    sample: 'Visit https://github.com/frankdeng-github/TinySide',
  },
  {
    id: 'ipv4',
    label: 'IPv4',
    pattern: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b',
    flags: 'g',
    sample: 'Local: 127.0.0.1, LAN: 192.168.1.10',
  },
  {
    id: 'iso-date',
    label: 'ISO Date',
    pattern: '(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})',
    flags: 'g',
    sample: 'Release: 2026-12-09',
  },
  {
    id: 'semver',
    label: 'SemVer',
    pattern: 'v?(?<major>\\d+)\\.(?<minor>\\d+)\\.(?<patch>\\d+)',
    flags: 'g',
    sample: 'v0.1.0 -> 1.2.3',
  },
  {
    id: 'hex-color',
    label: 'Hex Color',
    pattern: '#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\\b',
    flags: 'g',
    sample: 'Accent: #0F766E, Dark: #2DD4BF',
  },
  {
    id: 'cn-id',
    label: 'CN ID Card',
    pattern: '[1-9]\\d{5}(?:19|20)\\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\\d|3[01])\\d{3}[0-9Xx]',
    flags: 'g',
    sample: '11010119900101123X',
  },
];
