import Papa from 'papaparse';
import * as XLSX from 'xlsx';

export type SheetOutputFormat = 'json' | 'csv' | 'xml' | 'mysql' | 'ts';
export type SheetRow = Record<string, unknown>;

export function parseCsvText(csv: string): SheetRow[] {
  const res = Papa.parse<SheetRow>(csv.trim(), {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: true,
  });
  return res.data ?? [];
}

export function parseXlsxArrayBuffer(buf: ArrayBuffer): SheetRow[] {
  const wb = XLSX.read(buf, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const sheet = wb.Sheets[firstSheet];
  if (!sheet) return [];
  return XLSX.utils.sheet_to_json<SheetRow>(sheet, { defval: '' });
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sqlLiteral(val: unknown): string {
  if (val === null || val === undefined || val === '') return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'boolean') return val ? '1' : '0';
  return `'${String(val).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
}

export function convertRows(
  rows: SheetRow[],
  format: SheetOutputFormat,
  tableName = 'items',
): string {
  if (format === 'json') {
    return JSON.stringify(rows, null, 2);
  }
  if (format === 'csv') {
    return Papa.unparse(rows);
  }
  if (format === 'xml') {
    const items = rows
      .map((r) => {
        const fields = Object.entries(r)
          .map(([k, v]) => {
            const tag = k.replace(/[^a-zA-Z0-9_-]/g, '_') || 'field';
            return `    <${tag}>${escapeXml(String(v ?? ''))}</${tag}>`;
          })
          .join('\n');
        return `  <row>\n${fields}\n  </row>`;
      })
      .join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<rows>\n${items}\n</rows>`;
  }
  if (format === 'mysql') {
    if (rows.length === 0) return '';
    const cols = Object.keys(rows[0]!);
    const colList = cols.map((c) => `\`${c.replace(/`/g, '``')}\``).join(', ');
    const values = rows
      .map((r) => `(${cols.map((c) => sqlLiteral(r[c])).join(', ')})`)
      .join(',\n  ');
    return `INSERT INTO \`${tableName.replace(/`/g, '``')}\` (${colList}) VALUES\n  ${values};`;
  }

  // TypeScript interface
  if (rows.length === 0) return `export interface ${tableName} {}`;
  const cols = Object.keys(rows[0]!);
  const lines = cols.map((c) => {
    const sample = rows.find((r) => r[c] !== null && r[c] !== undefined && r[c] !== '')?.[c];
    const tsType =
      typeof sample === 'number'
        ? 'number'
        : typeof sample === 'boolean'
          ? 'boolean'
          : 'string';
    const key = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(c) ? c : JSON.stringify(c);
    return `  ${key}: ${tsType};`;
  });
  return `export interface ${tableName} {\n${lines.join('\n')}\n}`;
}
