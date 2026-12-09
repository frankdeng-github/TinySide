import { CronExpressionParser } from 'cron-parser';
import cronstrue from 'cronstrue/i18n';
import type { LocaleMode } from '@/src/core/i18n/locale';

export type CronResult =
  | { ok: true; description: string; nextRuns: string[] }
  | { ok: false; error: string };

export const CRON_PRESETS: Array<{ id: string; label: string; expr: string }> = [
  { id: '5m', label: 'Every 5m', expr: '*/5 * * * *' },
  { id: 'hourly', label: 'Hourly', expr: '0 * * * *' },
  { id: 'daily9', label: 'Daily 09:00', expr: '0 9 * * *' },
  { id: 'weekdays930', label: 'Weekdays 09:30', expr: '30 9 * * 1-5' },
  { id: 'monthly1', label: 'Monthly 1st', expr: '0 0 1 * *' },
  { id: '10s', label: 'Every 10s (6-field)', expr: '*/10 * * * * *' },
];

export function parseCron(
  expr: string,
  locale: LocaleMode,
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
    const description =
      locale === 'zh-en'
        ? `${cronstrue.toString(trimmed, { locale: 'zh_CN', use24HourTimeFormat: true })} / ${cronstrue.toString(trimmed, { locale: 'en', use24HourTimeFormat: true })}`
        : cronstrue.toString(trimmed, {
            locale: locale === 'zh-CN' ? 'zh_CN' : 'en',
            use24HourTimeFormat: true,
          });
    return { ok: true, description, nextRuns };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
