import { Copy, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { primaryLang, useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { CodeEditor } from '@/src/core/ui/CodeEditor';
import { Button, SegmentedControl } from '@/src/core/ui/primitives';
import {
  formatMockOutput,
  generateMockRows,
  type MockFieldSchema,
  type MockFieldType,
} from './core';

const FIELD_TYPES: MockFieldType[] = [
  'name',
  'phone',
  'cnIdCard',
  'email',
  'address',
  'company',
  'ipv4',
  'uuid',
  'date',
  'integer',
  'boolean',
];

export default function DataMockView({ onStatus }: ToolViewProps) {
  const { t, locale } = useT();
  const [fields, setFields] = useState<MockFieldSchema[]>([
    { name: 'id', type: 'uuid' },
    { name: 'name', type: 'name' },
    { name: 'phone', type: 'phone' },
    { name: 'email', type: 'email' },
  ]);
  const [count, setCount] = useState(5);
  const [mockLocale, setMockLocale] = useState<'zh-CN' | 'en'>(primaryLang(locale));
  const [format, setFormat] = useState<'json' | 'csv' | 'sql'>('json');
  const [seed, setSeed] = useState(() => Date.now());

  const output = useMemo(() => {
    const rows = generateMockRows(fields, count, mockLocale, seed);
    return formatMockOutput(rows, format);
  }, [fields, count, mockLocale, format, seed]);

  useEffect(() => {
    onStatus({ kind: 'valid', label: `${count} ${t('common.rows')}`, meta: [format.toUpperCase()] });
  }, [count, format, onStatus, t]);

  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(output);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1">
        <div className="flex items-center gap-1.5">
          <Button variant="primary" size="xs" onClick={() => setSeed(Date.now())}>
            <RefreshCw size={12} />
            {t('mock.generate')}
          </Button>
          <input
            type="number"
            min={1}
            max={500}
            value={count}
            onChange={(e) => setCount(Math.min(500, Math.max(1, Number(e.target.value) || 1)))}
            aria-label={t('mock.rows')}
            className="h-6 w-16 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 font-mono text-[11px]"
          />
          <SegmentedControl
            value={mockLocale}
            onChange={setMockLocale}
            options={[
              { value: 'zh-CN', label: '中文' },
              { value: 'en', label: 'EN' },
            ]}
          />
        </div>

        <div className="flex items-center gap-1">
          <SegmentedControl
            value={format}
            onChange={setFormat}
            options={[
              { value: 'json', label: 'JSON' },
              { value: 'csv', label: 'CSV' },
              { value: 'sql', label: 'SQL' },
            ]}
          />
          <Button variant="ghost" size="xs" onClick={() => void copyOut()}>
            <Copy size={12} />
          </Button>
        </div>
      </div>

      <div className="max-h-[140px] space-y-1 overflow-y-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
        {fields.map((f, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <input
              type="text"
              value={f.name}
              onChange={(e) =>
                setFields((prev) =>
                  prev.map((row, idx) => (idx === i ? { ...row, name: e.target.value } : row)),
                )
              }
              className="h-7 w-1/3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono text-[11px]"
            />
            <select
              value={f.type}
              onChange={(e) =>
                setFields((prev) =>
                  prev.map((row, idx) =>
                    idx === i ? { ...row, type: e.target.value as MockFieldType } : row,
                  ),
                )
              }
              className="h-7 flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[11px]"
            >
              {FIELD_TYPES.map((ft) => (
                <option key={ft} value={ft}>
                  {t(`mock.field.${ft}` as Parameters<typeof t>[0])}
                </option>
              ))}
            </select>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setFields((prev) => prev.filter((_, idx) => idx !== i))}
            >
              <Trash2 size={11} />
            </Button>
          </div>
        ))}
        <Button
          variant="ghost"
          size="xs"
          onClick={() => setFields((prev) => [...prev, { name: `field_${prev.length + 1}`, type: 'name' }])}
        >
          <Plus size={11} />
          {t('mock.addField')}
        </Button>
      </div>

      <div className="min-h-0 flex-1">
        <CodeEditor
          value={output}
          readOnly
          language={format === 'json' ? 'json' : 'plain'}
          data-testid="mock-output-editor"
        />
      </div>
    </div>
  );
}
