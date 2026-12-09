export interface ParsedUserscriptMeta {
  name: string;
  matches: string[];
  runAt: 'document_start' | 'document_end' | 'document_idle';
}

export function validateMatchPattern(pattern: string): boolean {
  const p = pattern.trim();
  if (!p) return false;
  if (p === '<all_urls>') return true;
  return /^(https?|file|\*):\/\/(\*|\*\.[^/*]+|[^/*]+)\/.*$/.test(p);
}

export function parseUserscriptMetadata(source: string): ParsedUserscriptMeta {
  const nameMatch = /@name\s+([^\r\n]+)/i.exec(source);
  const matches: string[] = [];
  const matchRegex = /@match\s+([^\r\n]+)/gi;
  let m: RegExpExecArray | null;
  while ((m = matchRegex.exec(source)) !== null) {
    if (m[1]?.trim()) matches.push(m[1].trim());
  }
  const runAtMatch = /@run-at\s+(document-start|document-end|document-idle|document_start|document_end|document_idle)/i.exec(
    source,
  );
  const rawRunAt = runAtMatch?.[1]?.replace('-', '_') ?? 'document_idle';
  const runAt =
    rawRunAt === 'document_start' || rawRunAt === 'document_end' ? rawRunAt : 'document_idle';

  return {
    name: nameMatch?.[1]?.trim() || 'Untitled Script',
    matches: matches.length > 0 ? matches : ['https://example.com/*'],
    runAt,
  };
}

export function exportUserscriptFile(script: {
  name: string;
  matches: string[];
  runAt: string;
  code: string;
}): string {
  const header = [
    '// ==UserScript==',
    `// @name         ${script.name}`,
    ...script.matches.map((m) => `// @match        ${m}`),
    `// @run-at       ${script.runAt.replace('_', '-')}`,
    '// ==/UserScript==',
    '',
  ].join('\n');
  return `${header}${script.code}`;
}
