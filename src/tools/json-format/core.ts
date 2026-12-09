import { isLosslessNumber, parse as losslessParse, stringify as losslessStringify } from 'lossless-json';

export type JsonIndent = 2 | 4 | '\t';

export interface JsonStats {
  bytes: number;
  depth: number;
  keys: number;
  hasBigInt: boolean;
  elapsedMs: number;
}

export interface JsonParseError {
  message: string;
  line: number;
  column: number;
  offset: number;
}

export type JsonOpResult =
  | { ok: true; text: string; stats: JsonStats }
  | { ok: false; error: JsonParseError };

export function isUnsafeBigInt(val: unknown): boolean {
  if (!isLosslessNumber(val)) return false;
  const str = val.value;
  if (!/^-?\d+$/.test(str)) return false;
  try {
    const big = BigInt(str);
    return big > BigInt(Number.MAX_SAFE_INTEGER) || big < BigInt(Number.MIN_SAFE_INTEGER);
  } catch {
    return false;
  }
}

function offsetToLineCol(input: string, offset: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, input.length));
  let line = 1;
  let lastNewline = -1;
  for (let i = 0; i < clamped; i++) {
    if (input.charCodeAt(i) === 10) {
      line++;
      lastNewline = i;
    }
  }
  return { line, column: clamped - lastNewline };
}

function extractErrorLocation(input: string, err: unknown): JsonParseError {
  const message = err instanceof Error ? err.message : String(err);
  const posMatch = /position\s+(\d+)/i.exec(message) ?? /char\s+(\d+)/i.exec(message);
  const offset = posMatch?.[1] ? Number.parseInt(posMatch[1], 10) : 0;
  const { line, column } = offsetToLineCol(input, offset);
  return { message, line, column, offset };
}

function computeStats(node: unknown, bytes: number, elapsedMs: number): JsonStats {
  let maxDepth = 0;
  let keys = 0;
  let hasBigInt = false;

  const stack: Array<{ val: unknown; depth: number }> = [{ val: node, depth: 1 }];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current.depth > maxDepth) maxDepth = current.depth;
    const v = current.val;
    if (isLosslessNumber(v)) {
      if (isUnsafeBigInt(v)) hasBigInt = true;
      continue;
    }
    if (Array.isArray(v)) {
      for (let i = v.length - 1; i >= 0; i--) {
        stack.push({ val: v[i], depth: current.depth + 1 });
      }
    } else if (v !== null && typeof v === 'object') {
      const entries = Object.entries(v as Record<string, unknown>);
      keys += entries.length;
      for (let i = entries.length - 1; i >= 0; i--) {
        const entry = entries[i];
        if (entry) stack.push({ val: entry[1], depth: current.depth + 1 });
      }
    }
  }

  return { bytes, depth: maxDepth, keys, hasBigInt, elapsedMs };
}

function sortKeysDeep(node: unknown): unknown {
  // Always check isLosslessNumber BEFORE typeof node === 'object'
  if (isLosslessNumber(node) || node === null || typeof node !== 'object') {
    return node;
  }
  if (Array.isArray(node)) {
    return node.map(sortKeysDeep);
  }
  const sorted: Record<string, unknown> = {};
  const keys = Object.keys(node as Record<string, unknown>).sort((a, b) => a.localeCompare(b));
  for (const k of keys) {
    sorted[k] = sortKeysDeep((node as Record<string, unknown>)[k]);
  }
  return sorted;
}

export function formatJson(input: string, indent: JsonIndent = 2): JsonOpResult {
  const start = performance.now();
  try {
    const parsed = losslessParse(input);
    const text = losslessStringify(parsed, undefined, indent) ?? '';
    const bytes = new TextEncoder().encode(text).byteLength;
    return {
      ok: true,
      text,
      stats: computeStats(parsed, bytes, performance.now() - start),
    };
  } catch (err) {
    return { ok: false, error: extractErrorLocation(input, err) };
  }
}

export function minifyJson(input: string): JsonOpResult {
  const start = performance.now();
  try {
    const parsed = losslessParse(input);
    const text = losslessStringify(parsed) ?? '';
    const bytes = new TextEncoder().encode(text).byteLength;
    return {
      ok: true,
      text,
      stats: computeStats(parsed, bytes, performance.now() - start),
    };
  } catch (err) {
    return { ok: false, error: extractErrorLocation(input, err) };
  }
}

export function sortJsonKeys(input: string, indent: JsonIndent = 2): JsonOpResult {
  const start = performance.now();
  try {
    const parsed = losslessParse(input);
    const sorted = sortKeysDeep(parsed);
    const text = losslessStringify(sorted, undefined, indent) ?? '';
    const bytes = new TextEncoder().encode(text).byteLength;
    return {
      ok: true,
      text,
      stats: computeStats(sorted, bytes, performance.now() - start),
    };
  } catch (err) {
    return { ok: false, error: extractErrorLocation(input, err) };
  }
}

export function escapeJson(input: string): string {
  return JSON.stringify(input);
}

export function unescapeJson(input: string): { ok: true; text: string } | { ok: false; error: string } {
  const trimmed = input.trim();
  try {
    const parsed = JSON.parse(trimmed);
    if (typeof parsed === 'string') {
      return { ok: true, text: parsed };
    }
    return { ok: true, text: trimmed };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
