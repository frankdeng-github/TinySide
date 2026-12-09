import { isLosslessNumber, parse as losslessParse, stringify as losslessStringify } from 'lossless-json';

export type DiffKind = 'added' | 'removed' | 'changed';

export interface DiffEntry {
  path: string;
  kind: DiffKind;
  left?: string;
  right?: string;
}

export interface LineDiffRow {
  kind: 'same' | 'add' | 'del';
  leftLine?: number;
  rightLine?: number;
  text: string;
}

export interface JsonDiffOptions {
  sortKeys?: boolean;
}

export type JsonDiffResult =
  | {
      ok: true;
      entries: DiffEntry[];
      lines: LineDiffRow[];
      counts: { added: number; removed: number; changed: number };
      elapsedMs: number;
    }
  | {
      ok: false;
      side: 'left' | 'right';
      message: string;
    };

function formatPath(parent: string, key: string | number): string {
  if (typeof key === 'number') return `${parent}[${key}]`;
  if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key)) return `${parent}.${key}`;
  return `${parent}['${key.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}']`;
}

function sortKeysDeep(node: unknown): unknown {
  if (isLosslessNumber(node) || node === null || typeof node !== 'object') {
    return node;
  }
  if (Array.isArray(node)) {
    return node.map(sortKeysDeep);
  }
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(node as Record<string, unknown>).sort((a, b) => a.localeCompare(b))) {
    out[k] = sortKeysDeep((node as Record<string, unknown>)[k]);
  }
  return out;
}

function repr(node: unknown): string {
  if (isLosslessNumber(node)) return node.value;
  if (node === null || typeof node !== 'object') return JSON.stringify(node);
  return losslessStringify(node) ?? String(node);
}

function walkDiff(left: unknown, right: unknown, path: string, out: DiffEntry[]) {
  const leftIsNum = isLosslessNumber(left);
  const rightIsNum = isLosslessNumber(right);

  if (leftIsNum && rightIsNum) {
    if (left.value !== right.value) {
      out.push({ path, kind: 'changed', left: left.value, right: right.value });
    }
    return;
  }

  if (leftIsNum !== rightIsNum) {
    out.push({ path, kind: 'changed', left: repr(left), right: repr(right) });
    return;
  }

  if (left === null || right === null || typeof left !== 'object' || typeof right !== 'object') {
    if (!Object.is(left, right)) {
      out.push({ path, kind: 'changed', left: repr(left), right: repr(right) });
    }
    return;
  }

  const leftArr = Array.isArray(left);
  const rightArr = Array.isArray(right);
  if (leftArr !== rightArr) {
    out.push({ path, kind: 'changed', left: repr(left), right: repr(right) });
    return;
  }

  if (leftArr && rightArr) {
    const maxLen = Math.max(left.length, right.length);
    for (let i = 0; i < maxLen; i++) {
      const p = formatPath(path, i);
      if (i >= left.length) {
        out.push({ path: p, kind: 'added', right: repr(right[i]) });
      } else if (i >= right.length) {
        out.push({ path: p, kind: 'removed', left: repr(left[i]) });
      } else {
        walkDiff(left[i], right[i], p, out);
      }
    }
    return;
  }

  const leftObj = left as Record<string, unknown>;
  const rightObj = right as Record<string, unknown>;
  const allKeys = new Set([...Object.keys(leftObj), ...Object.keys(rightObj)]);
  for (const k of allKeys) {
    const p = formatPath(path, k);
    const inLeft = Object.prototype.hasOwnProperty.call(leftObj, k);
    const inRight = Object.prototype.hasOwnProperty.call(rightObj, k);
    if (!inLeft && inRight) {
      out.push({ path: p, kind: 'added', right: repr(rightObj[k]) });
    } else if (inLeft && !inRight) {
      out.push({ path: p, kind: 'removed', left: repr(leftObj[k]) });
    } else {
      walkDiff(leftObj[k], rightObj[k], p, out);
    }
  }
}

function computeLineDiff(leftText: string, rightText: string): LineDiffRow[] {
  const a = leftText.split('\n');
  const b = rightText.split('\n');

  // Cap LCS at 2000x2000 to prevent memory spikes on huge documents
  if (a.length * b.length > 4_000_000) {
    const rows: LineDiffRow[] = [];
    const max = Math.max(a.length, b.length);
    for (let i = 0; i < max; i++) {
      const la = a[i];
      const rb = b[i];
      if (la === rb && la !== undefined) {
        rows.push({ kind: 'same', leftLine: i + 1, rightLine: i + 1, text: la });
      } else {
        if (la !== undefined) rows.push({ kind: 'del', leftLine: i + 1, text: la });
        if (rb !== undefined) rows.push({ kind: 'add', rightLine: i + 1, text: rb });
      }
    }
    return rows;
  }

  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    const row = dp[i]!;
    const nextRow = dp[i + 1]!;
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        row[j] = (nextRow[j + 1] ?? 0) + 1;
      } else {
        row[j] = Math.max(nextRow[j] ?? 0, row[j + 1] ?? 0);
      }
    }
  }

  const rows: LineDiffRow[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      rows.push({ kind: 'same', leftLine: i + 1, rightLine: j + 1, text: a[i]! });
      i++;
      j++;
    } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) {
      rows.push({ kind: 'del', leftLine: i + 1, text: a[i]! });
      i++;
    } else {
      rows.push({ kind: 'add', rightLine: j + 1, text: b[j]! });
      j++;
    }
  }
  while (i < m) {
    rows.push({ kind: 'del', leftLine: i + 1, text: a[i]! });
    i++;
  }
  while (j < n) {
    rows.push({ kind: 'add', rightLine: j + 1, text: b[j]! });
    j++;
  }
  return rows;
}

export function diffJson(
  leftRaw: string,
  rightRaw: string,
  options: JsonDiffOptions = {},
): JsonDiffResult {
  const start = performance.now();
  let leftVal: unknown;
  let rightVal: unknown;

  try {
    leftVal = losslessParse(leftRaw);
  } catch (err) {
    return {
      ok: false,
      side: 'left',
      message: err instanceof Error ? err.message : String(err),
    };
  }

  try {
    rightVal = losslessParse(rightRaw);
  } catch (err) {
    return {
      ok: false,
      side: 'right',
      message: err instanceof Error ? err.message : String(err),
    };
  }

  if (options.sortKeys) {
    leftVal = sortKeysDeep(leftVal);
    rightVal = sortKeysDeep(rightVal);
  }

  const entries: DiffEntry[] = [];
  walkDiff(leftVal, rightVal, '$', entries);

  const leftPretty = losslessStringify(leftVal, undefined, 2) ?? '';
  const rightPretty = losslessStringify(rightVal, undefined, 2) ?? '';
  const lines = computeLineDiff(leftPretty, rightPretty);

  let added = 0;
  let removed = 0;
  let changed = 0;
  for (const e of entries) {
    if (e.kind === 'added') added++;
    else if (e.kind === 'removed') removed++;
    else changed++;
  }

  return {
    ok: true,
    entries,
    lines,
    counts: { added, removed, changed },
    elapsedMs: performance.now() - start,
  };
}
