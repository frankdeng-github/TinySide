export type MockFieldType =
  | 'name'
  | 'phone'
  | 'cnIdCard'
  | 'email'
  | 'address'
  | 'company'
  | 'ipv4'
  | 'uuid'
  | 'date'
  | 'integer'
  | 'boolean';

export interface MockFieldSchema {
  name: string;
  type: MockFieldType;
}

function createPrng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const ZH_SURNAMES = ['张', '王', '李', '赵', '陈', '刘', '杨', '黄', '周', '吴'];
const ZH_GIVEN = ['伟', '芳', '敏', '静', '磊', '洋', '艳', '勇', '杰', '娜'];
const EN_FIRST = ['Alex', 'Sam', 'Jordan', 'Taylor', 'Morgan', 'Casey', 'Riley', 'Drew'];
const EN_LAST = ['Lin', 'Chen', 'Smith', 'Miller', 'Davis', 'Brown', 'Wilson', 'Clark'];
const ZH_CITIES = ['北京市朝阳区', '上海市浦东新区', '深圳市南山区', '杭州市西湖区', '武汉市武昌区'];
const EN_CITIES = ['San Francisco, CA', 'Seattle, WA', 'Austin, TX', 'New York, NY', 'Boston, MA'];

const ID_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
const ID_CHECK = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];

export function computeCnIdCheckDigit(prefix17: string): string {
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    sum += Number(prefix17[i]) * (ID_WEIGHTS[i] ?? 0);
  }
  return ID_CHECK[sum % 11] ?? '0';
}

export function generateMockRows(
  fields: MockFieldSchema[],
  count: number,
  locale: 'zh-CN' | 'en',
  seed = Date.now(),
): Array<Record<string, unknown>> {
  const rand = createPrng(seed);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)]!;
  const intRange = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;

  const rows: Array<Record<string, unknown>> = [];
  const safeCount = Math.min(500, Math.max(1, count));

  for (let i = 0; i < safeCount; i++) {
    const row: Record<string, unknown> = {};
    for (const f of fields) {
      if (!f.name.trim()) continue;
      switch (f.type) {
        case 'name':
          row[f.name] =
            locale === 'zh-CN'
              ? `${pick(ZH_SURNAMES)}${pick(ZH_GIVEN)}`
              : `${pick(EN_FIRST)} ${pick(EN_LAST)}`;
          break;
        case 'phone':
          row[f.name] =
            locale === 'zh-CN'
              ? `1${intRange(3, 9)}${String(intRange(100000000, 999999999))}`
              : `+1-415-${intRange(200, 999)}-${intRange(1000, 9999)}`;
          break;
        case 'cnIdCard': {
          const area = pick(['110101', '310115', '440305', '330106', '420106']);
          const year = intRange(1975, 2003);
          const month = String(intRange(1, 12)).padStart(2, '0');
          const day = String(intRange(1, 28)).padStart(2, '0');
          const seq = String(intRange(100, 999));
          const p17 = `${area}${year}${month}${day}${seq}`;
          row[f.name] = `${p17}${computeCnIdCheckDigit(p17)}`;
          break;
        }
        case 'email':
          row[f.name] = `user${intRange(100, 9999)}@example.com`;
          break;
        case 'address':
          row[f.name] =
            locale === 'zh-CN'
              ? `${pick(ZH_CITIES)}科技路 ${intRange(1, 200)} 号`
              : `${intRange(100, 999)} Market St, ${pick(EN_CITIES)}`;
          break;
        case 'company':
          row[f.name] =
            locale === 'zh-CN'
              ? `${pick(ZH_SURNAMES)}氏科技有限公司`
              : `${pick(EN_LAST)} Labs Inc.`;
          break;
        case 'ipv4':
          row[f.name] = `${intRange(10, 223)}.${intRange(0, 255)}.${intRange(0, 255)}.${intRange(1, 254)}`;
          break;
        case 'uuid':
          row[f.name] = crypto.randomUUID();
          break;
        case 'date':
          row[f.name] = `2026-${String(intRange(1, 12)).padStart(2, '0')}-${String(intRange(1, 28)).padStart(2, '0')}`;
          break;
        case 'integer':
          row[f.name] = intRange(1, 10000);
          break;
        case 'boolean':
          row[f.name] = rand() > 0.5;
          break;
      }
    }
    rows.push(row);
  }
  return rows;
}

export function formatMockOutput(
  rows: Array<Record<string, unknown>>,
  format: 'json' | 'csv' | 'sql',
  tableName = 'mock_users',
): string {
  if (format === 'json') return JSON.stringify(rows, null, 2);
  if (rows.length === 0) return '';
  const cols = Object.keys(rows[0]!);
  if (format === 'csv') {
    const header = cols.join(',');
    const body = rows.map((r) => cols.map((c) => JSON.stringify(r[c] ?? '')).join(',')).join('\n');
    return `${header}\n${body}`;
  }
  const colList = cols.map((c) => `\`${c}\``).join(', ');
  const vals = rows
    .map(
      (r) =>
        `(${cols
          .map((c) => {
            const v = r[c];
            if (typeof v === 'number') return String(v);
            if (typeof v === 'boolean') return v ? '1' : '0';
            return `'${String(v ?? '').replace(/'/g, "''")}'`;
          })
          .join(', ')})`,
    )
    .join(',\n  ');
  return `INSERT INTO \`${tableName}\` (${colList}) VALUES\n  ${vals};`;
}
