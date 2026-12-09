import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(relativeTime);

export const EPOCH_DIFF_100NS = 116444736000000000n;

export type DetectedTimeUnit = 's' | 'ms' | 'us' | 'filetime' | 'iso' | 'text';

export interface ParsedTime {
  unixMs: number;
  unit: DetectedTimeUnit;
  filetime: string;
}

export function unixMsToFiletime(unixMs: number): string {
  const ticks = BigInt(Math.trunc(unixMs)) * 10000n + EPOCH_DIFF_100NS;
  return ticks.toString();
}

export function filetimeToUnixMs(filetime: bigint): number {
  const ms = (filetime - EPOCH_DIFF_100NS) / 10000n;
  return Number(ms);
}

export function parseTimestampInput(raw: string, tz?: string): ParsedTime | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^-?\d+$/.test(trimmed)) {
    const len = trimmed.startsWith('-') ? trimmed.length - 1 : trimmed.length;
    if (len === 10) {
      const ms = Number(trimmed) * 1000;
      return { unixMs: ms, unit: 's', filetime: unixMsToFiletime(ms) };
    }
    if (len === 13) {
      const ms = Number(trimmed);
      return { unixMs: ms, unit: 'ms', filetime: unixMsToFiletime(ms) };
    }
    if (len === 16) {
      const ms = Math.trunc(Number(trimmed) / 1000);
      return { unixMs: ms, unit: 'us', filetime: unixMsToFiletime(ms) };
    }
    if (len === 18) {
      const ft = BigInt(trimmed);
      if (ft >= 116444736000000000n && ft <= 200000000000000000n) {
        const ms = filetimeToUnixMs(ft);
        return { unixMs: ms, unit: 'filetime', filetime: trimmed };
      }
    }
    return null;
  }

  const isIso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(trimmed);
  const d = tz && tz !== 'auto' && !isIso ? dayjs.tz(trimmed, tz) : dayjs(trimmed);
  if (!d.isValid()) return null;

  const ms = d.valueOf();
  return {
    unixMs: ms,
    unit: isIso ? 'iso' : 'text',
    filetime: unixMsToFiletime(ms),
  };
}

export interface FormattedTimeOutputs {
  local: string;
  iso: string;
  utc: string;
  unixS: string;
  unixMs: string;
  filetime: string;
  relative: string;
}

export function formatAllOutputs(
  parsed: ParsedTime,
  tz: string,
): FormattedTimeOutputs {
  const base = dayjs(parsed.unixMs);
  const zoned = tz && tz !== 'auto' ? base.tz(tz) : base;
  return {
    local: zoned.format('YYYY-MM-DD HH:mm:ss.SSS'),
    iso: base.utc().toISOString(),
    utc: base.utc().format('ddd, DD MMM YYYY HH:mm:ss [GMT]'),
    unixS: String(Math.floor(parsed.unixMs / 1000)),
    unixMs: String(parsed.unixMs),
    filetime: parsed.filetime,
    relative: base.fromNow(),
  };
}

export function formatInTimezone(unixMs: number, tz: string): string {
  return dayjs(unixMs).tz(tz).format('YYYY-MM-DD HH:mm:ss');
}

export type DurationUnit = 'days' | 'hours' | 'minutes' | 'seconds';

export function addDuration(
  baseMs: number,
  amount: number,
  unit: DurationUnit,
  sign: 1 | -1,
): number {
  const delta = amount * sign;
  const d = dayjs(baseMs);
  return (delta >= 0 ? d.add(delta, unit) : d.subtract(Math.abs(delta), unit)).valueOf();
}

export type CodegenLang = 'js' | 'python' | 'go' | 'java' | 'rust' | 'sql' | 'shell';

export function generateCodeSnippet(lang: CodegenLang, unixMs: number): string {
  const unixS = Math.floor(unixMs / 1000);
  switch (lang) {
    case 'js':
      return `new Date(${unixMs}).toISOString()`;
    case 'python':
      return `datetime.fromtimestamp(${unixS}, tz=timezone.utc)`;
    case 'go':
      return `time.Unix(${unixS}, 0).UTC()`;
    case 'java':
      return `Instant.ofEpochMilli(${unixMs}L)`;
    case 'rust':
      return `DateTime::from_timestamp(${unixS}, 0)`;
    case 'sql':
      return `SELECT FROM_UNIXTIME(${unixS});`;
    case 'shell':
      return `date -u -d @${unixS} +"%Y-%m-%dT%H:%M:%SZ"`;
  }
}
