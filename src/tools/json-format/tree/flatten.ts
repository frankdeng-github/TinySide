import { isLosslessNumber } from 'lossless-json';
import { isUnsafeBigInt } from '../core';

export type JsonNodeValueType = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';

export interface FlatTreeNode {
  path: string;
  key: string | null;
  valueType: JsonNodeValueType;
  displayValue: string;
  rawValueText: string;
  isBigInt: boolean;
  depth: number;
  expandable: boolean;
  expanded: boolean;
  childCount: number;
}

export function formatJsonPathSegment(parentPath: string, key: string | number): string {
  if (typeof key === 'number') {
    return `${parentPath}[${key}]`;
  }
  if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key)) {
    return `${parentPath}.${key}`;
  }
  const escaped = key.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return `${parentPath}['${escaped}']`;
}

export function flattenJsonTree(
  root: unknown,
  expandedPaths: Set<string>,
): FlatTreeNode[] {
  const rows: FlatTreeNode[] = [];

  function visit(
    node: unknown,
    path: string,
    key: string | null,
    depth: number,
  ) {
    if (isLosslessNumber(node)) {
      rows.push({
        path,
        key,
        valueType: 'number',
        displayValue: node.value,
        rawValueText: node.value,
        isBigInt: isUnsafeBigInt(node),
        depth,
        expandable: false,
        expanded: false,
        childCount: 0,
      });
      return;
    }

    if (node === null) {
      rows.push({
        path,
        key,
        valueType: 'null',
        displayValue: 'null',
        rawValueText: 'null',
        isBigInt: false,
        depth,
        expandable: false,
        expanded: false,
        childCount: 0,
      });
      return;
    }

    if (Array.isArray(node)) {
      const expanded = expandedPaths.has(path);
      rows.push({
        path,
        key,
        valueType: 'array',
        displayValue: `Array(${node.length})`,
        rawValueText: JSON.stringify(node),
        isBigInt: false,
        depth,
        expandable: node.length > 0,
        expanded,
        childCount: node.length,
      });
      if (expanded) {
        for (let i = 0; i < node.length; i++) {
          visit(node[i], formatJsonPathSegment(path, i), String(i), depth + 1);
        }
      }
      return;
    }

    if (typeof node === 'object') {
      const entries = Object.entries(node as Record<string, unknown>);
      const expanded = expandedPaths.has(path);
      rows.push({
        path,
        key,
        valueType: 'object',
        displayValue: `Object(${entries.length})`,
        rawValueText: JSON.stringify(node),
        isBigInt: false,
        depth,
        expandable: entries.length > 0,
        expanded,
        childCount: entries.length,
      });
      if (expanded) {
        for (const [k, v] of entries) {
          visit(v, formatJsonPathSegment(path, k), k, depth + 1);
        }
      }
      return;
    }

    if (typeof node === 'string') {
      rows.push({
        path,
        key,
        valueType: 'string',
        displayValue: JSON.stringify(node),
        rawValueText: node,
        isBigInt: false,
        depth,
        expandable: false,
        expanded: false,
        childCount: 0,
      });
      return;
    }

    rows.push({
      path,
      key,
      valueType: typeof node === 'boolean' ? 'boolean' : 'number',
      displayValue: String(node),
      rawValueText: String(node),
      isBigInt: false,
      depth,
      expandable: false,
      expanded: false,
      childCount: 0,
    });
  }

  visit(root, '$', null, 0);
  return rows;
}

export function collectAllExpandablePaths(root: unknown): Set<string> {
  const paths = new Set<string>();
  function walk(node: unknown, path: string) {
    if (isLosslessNumber(node) || node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      if (node.length > 0) paths.add(path);
      for (let i = 0; i < node.length; i++) {
        walk(node[i], formatJsonPathSegment(path, i));
      }
      return;
    }
    const entries = Object.entries(node as Record<string, unknown>);
    if (entries.length > 0) paths.add(path);
    for (const [k, v] of entries) {
      walk(v, formatJsonPathSegment(path, k));
    }
  }
  walk(root, '$');
  return paths;
}
