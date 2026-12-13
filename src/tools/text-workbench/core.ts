export interface TextStats {
  chars: number;
  charsNoSpaces: number;
  words: number;
  lines: number;
  nonEmptyLines: number;
  bytes: number;
  estimatedTokens: number;
}

export interface TextDiffOptions {
  ignoreWhitespace?: boolean;
  ignoreCase?: boolean;
}

export interface TextDiffEntry {
  kind: 'added' | 'removed' | 'unchanged';
  line: string;
  leftLine?: number;
  rightLine?: number;
}

export interface TextDiffResult {
  entries: TextDiffEntry[];
  added: number;
  removed: number;
  unchanged: number;
  elapsedMs: number;
}

export type TextTransformOp =
  | 'trim-lines'
  | 'remove-blank'
  | 'dedupe'
  | 'sort-asc'
  | 'sort-desc'
  | 'sort-numeric'
  | 'sort-length'
  | 'reverse-lines'
  | 'add-line-numbers'
  | 'upper'
  | 'lower'
  | 'title'
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'kebab'
  | 'constant';

const encoder = new TextEncoder();

export function analyzeTextStats(text: string): TextStats {
  if (!text) {
    return {
      chars: 0,
      charsNoSpaces: 0,
      words: 0,
      lines: 0,
      nonEmptyLines: 0,
      bytes: 0,
      estimatedTokens: 0,
    };
  }
  const chars = text.length;
  const charsNoSpaces = text.replace(/\s+/g, '').length;
  const rawLines = text.split(/\r?\n/);
  const lines = rawLines.length;
  const nonEmptyLines = rawLines.filter((l) => l.trim().length > 0).length;
  const bytes = encoder.encode(text).byteLength;

  // Count CJK characters individually + Latin/alphanumeric word runs
  const cjkMatches = text.match(/[\u4E00-\u9FFF\u3400-\u4DBF\u3040-\u30FF\uAC00-\uD7AF]/g);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const withoutCjk = text.replace(/[\u4E00-\u9FFF\u3400-\u4DBF\u3040-\u30FF\uAC00-\uD7AF]/g, ' ');
  const latinWords = withoutCjk.trim() ? withoutCjk.trim().split(/\s+/).length : 0;
  const words = cjkCount + latinWords;
  const estimatedTokens = Math.max(1, Math.ceil(cjkCount * 1.4 + latinWords * 1.3));

  return {
    chars,
    charsNoSpaces,
    words,
    lines,
    nonEmptyLines,
    bytes,
    estimatedTokens,
  };
}

function normalizeForDiff(line: string, opts: TextDiffOptions): string {
  let out = line;
  if (opts.ignoreWhitespace) {
    out = out.trim().replace(/\s+/g, ' ');
  }
  if (opts.ignoreCase) {
    out = out.toLowerCase();
  }
  return out;
}

const MAX_LCS_CELLS = 4_000_000;

export function computeTextDiff(
  leftText: string,
  rightText: string,
  options: TextDiffOptions = {},
): TextDiffResult {
  const start = performance.now();
  const leftLines = leftText === '' ? [] : leftText.split(/\r?\n/);
  const rightLines = rightText === '' ? [] : rightText.split(/\r?\n/);

  const leftNorm = leftLines.map((l) => normalizeForDiff(l, options));
  const rightNorm = rightLines.map((l) => normalizeForDiff(l, options));

  // Trim shared prefix and suffix to shrink DP matrix dramatically
  let prefix = 0;
  while (
    prefix < leftNorm.length &&
    prefix < rightNorm.length &&
    leftNorm[prefix] === rightNorm[prefix]
  ) {
    prefix++;
  }

  let suffix = 0;
  while (
    suffix < leftNorm.length - prefix &&
    suffix < rightNorm.length - prefix &&
    leftNorm[leftNorm.length - 1 - suffix] === rightNorm[rightNorm.length - 1 - suffix]
  ) {
    suffix++;
  }

  const entries: TextDiffEntry[] = [];
  for (let i = 0; i < prefix; i++) {
    entries.push({
      kind: 'unchanged',
      line: rightLines[i]!,
      leftLine: i + 1,
      rightLine: i + 1,
    });
  }

  const m = leftNorm.length - prefix - suffix;
  const n = rightNorm.length - prefix - suffix;

  if (m > 0 && n > 0 && m * n <= MAX_LCS_CELLS) {
    const cols = n + 1;
    const dp = new Int32Array((m + 1) * cols);

    for (let i = m - 1; i >= 0; i--) {
      const lVal = leftNorm[prefix + i];
      const rowOffset = i * cols;
      const nextRowOffset = (i + 1) * cols;
      for (let j = n - 1; j >= 0; j--) {
        if (lVal === rightNorm[prefix + j]) {
          dp[rowOffset + j] = dp[nextRowOffset + j + 1]! + 1;
        } else {
          const down = dp[nextRowOffset + j]!;
          const right = dp[rowOffset + j + 1]!;
          dp[rowOffset + j] = down >= right ? down : right;
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (leftNorm[prefix + i] === rightNorm[prefix + j]) {
        entries.push({
          kind: 'unchanged',
          line: rightLines[prefix + j]!,
          leftLine: prefix + i + 1,
          rightLine: prefix + j + 1,
        });
        i++;
        j++;
      } else if (dp[(i + 1) * cols + j]! >= dp[i * cols + j + 1]!) {
        entries.push({
          kind: 'removed',
          line: leftLines[prefix + i]!,
          leftLine: prefix + i + 1,
        });
        i++;
      } else {
        entries.push({
          kind: 'added',
          line: rightLines[prefix + j]!,
          rightLine: prefix + j + 1,
        });
        j++;
      }
    }
    while (i < m) {
      entries.push({
        kind: 'removed',
        line: leftLines[prefix + i]!,
        leftLine: prefix + i + 1,
      });
      i++;
    }
    while (j < n) {
      entries.push({
        kind: 'added',
        line: rightLines[prefix + j]!,
        rightLine: prefix + j + 1,
      });
      j++;
    }
  } else {
    // Fallback for huge files or one-sided diff: linear comparison
    for (let i = 0; i < m; i++) {
      entries.push({
        kind: 'removed',
        line: leftLines[prefix + i]!,
        leftLine: prefix + i + 1,
      });
    }
    for (let j = 0; j < n; j++) {
      entries.push({
        kind: 'added',
        line: rightLines[prefix + j]!,
        rightLine: prefix + j + 1,
      });
    }
  }

  for (let s = 0; s < suffix; s++) {
    const li = leftLines.length - suffix + s;
    const ri = rightLines.length - suffix + s;
    entries.push({
      kind: 'unchanged',
      line: rightLines[ri]!,
      leftLine: li + 1,
      rightLine: ri + 1,
    });
  }

  let added = 0;
  let removed = 0;
  let unchanged = 0;
  for (const e of entries) {
    if (e.kind === 'added') added++;
    else if (e.kind === 'removed') removed++;
    else unchanged++;
  }

  return {
    entries,
    added,
    removed,
    unchanged,
    elapsedMs: performance.now() - start,
  };
}

export function formatUnifiedDiff(entries: TextDiffEntry[]): string {
  return entries
    .map((e) => {
      if (e.kind === 'added') return `+ ${e.line}`;
      if (e.kind === 'removed') return `- ${e.line}`;
      return `  ${e.line}`;
    })
    .join('\n');
}

function splitWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^a-zA-Z0-9\u4E00-\u9FFF]+/)
    .filter(Boolean);
}

function convertIdentifierCase(
  line: string,
  style: 'title' | 'camel' | 'pascal' | 'snake' | 'kebab' | 'constant',
): string {
  const words = splitWords(line);
  if (words.length === 0) return line;
  const lower = words.map((w) => w.toLowerCase());
  const cap = (w: string) => (w ? w[0]!.toUpperCase() + w.slice(1) : '');

  switch (style) {
    case 'title':
      return lower.map(cap).join(' ');
    case 'camel':
      return lower[0]! + lower.slice(1).map(cap).join('');
    case 'pascal':
      return lower.map(cap).join('');
    case 'snake':
      return lower.join('_');
    case 'kebab':
      return lower.join('-');
    case 'constant':
      return lower.join('_').toUpperCase();
  }
}

export function transformText(text: string, op: TextTransformOp): string {
  const lines = text.split(/\r?\n/);

  switch (op) {
    case 'trim-lines':
      return lines.map((l) => l.trim()).join('\n');
    case 'remove-blank':
      return lines.filter((l) => l.trim().length > 0).join('\n');
    case 'dedupe': {
      const seen = new Set<string>();
      const out: string[] = [];
      for (const l of lines) {
        if (!seen.has(l)) {
          seen.add(l);
          out.push(l);
        }
      }
      return out.join('\n');
    }
    case 'sort-asc':
      return [...lines].sort((a, b) => a.localeCompare(b)).join('\n');
    case 'sort-desc':
      return [...lines].sort((a, b) => b.localeCompare(a)).join('\n');
    case 'sort-numeric':
      return [...lines]
        .sort((a, b) => {
          const na = Number.parseFloat(a);
          const nb = Number.parseFloat(b);
          if (Number.isNaN(na) && Number.isNaN(nb)) return a.localeCompare(b);
          if (Number.isNaN(na)) return 1;
          if (Number.isNaN(nb)) return -1;
          return na - nb;
        })
        .join('\n');
    case 'sort-length':
      return [...lines].sort((a, b) => a.length - b.length || a.localeCompare(b)).join('\n');
    case 'reverse-lines':
      return [...lines].reverse().join('\n');
    case 'add-line-numbers':
      return lines.map((l, idx) => `${idx + 1}. ${l}`).join('\n');
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'title':
    case 'camel':
    case 'pascal':
    case 'snake':
    case 'kebab':
    case 'constant':
      return lines.map((l) => (l.trim() ? convertIdentifierCase(l, op) : l)).join('\n');
  }
}

export function affixLines(text: string, prefix: string, suffix: string): string {
  return text
    .split(/\r?\n/)
    .map((l) => `${prefix}${l}${suffix}`)
    .join('\n');
}

export function filterLines(
  text: string,
  query: string,
  mode: 'keep' | 'remove',
  useRegex: boolean,
): { ok: true; text: string; matched: number } | { ok: false; error: string } {
  if (!query) {
    return { ok: true, text, matched: text ? text.split(/\r?\n/).length : 0 };
  }
  let matcher: (line: string) => boolean;
  if (useRegex) {
    try {
      const re = new RegExp(query, 'i');
      matcher = (line) => re.test(line);
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Invalid RegExp' };
    }
  } else {
    const needle = query.toLowerCase();
    matcher = (line) => line.toLowerCase().includes(needle);
  }

  const lines = text.split(/\r?\n/);
  let matched = 0;
  const kept = lines.filter((line) => {
    const hit = matcher(line);
    if (hit) matched++;
    return mode === 'keep' ? hit : !hit;
  });
  return { ok: true, text: kept.join('\n'), matched };
}

export function joinLines(text: string, delimiter: string): string {
  const realDelim = delimiter.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
  return text.split(/\r?\n/).join(realDelim);
}

export function splitToLines(text: string, delimiter: string): string {
  if (!delimiter) return text;
  const realDelim = delimiter.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
  return text.split(realDelim).join('\n');
}
