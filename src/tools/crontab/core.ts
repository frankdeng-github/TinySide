import { CronExpressionParser } from 'cron-parser';
import cronstrue from 'cronstrue/i18n';

export type CronResult =
  | { ok: true; description: string; nextRuns: string[] }
  | { ok: false; error: string };

export const CRON_PRESETS: Array<{ label: string; expr: string }> = [
  { label: 'Every 5m', expr: '*/5 * * * *' },
  { label: 'Hourly', expr: '0 * * * *' },
  { label: 'Daily 09:00', expr: '0 9 * * *' },
  { label: 'Weekdays 09:30', expr: '30 9 * * 1-5' },
  { label: 'Monthly 1st', expr: '0 0 1 * *' },
  { label: 'Every 10s (6-field)', expr: '*/10 * * * * *' },
];

export function parseCron(
  expr: string,
  locale: 'zh-CN' | 'en',
  count = 10,
): CronResult {
  const trimmed = expr.trim();
  if (!trimmed) return { ok: false, error: 'Empty cron expression' };

  try {
    const interval = CronExpressionParser.parse(trimmed);
    const nextRuns: string[] = [];
    for (let i = 0; i < count; i++) {
      nextRuns.push(interval.next().toDate().toISOString().replace('T', ' ').slice(0, 19));
    }
    const description = cronstrue.toString(trimmed, {
      locale: locale === 'zh-CN' ? 'zh_CN' : 'en',
      use24HourTimeFormat: true,
    });
    return { ok: true, description, nextRuns };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
