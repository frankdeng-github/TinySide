import { Copy, Download, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { CodeEditor } from '@/src/core/ui/CodeEditor';
import { Button, SegmentedControl } from '@/src/core/ui/primitives';
import { SplitPane } from '@/src/core/ui/SplitPane';
import { createWorkerClient } from '@/src/core/workers/rpc';
import type { SheetOutputFormat, SheetRow } from './core';
import type { SheetWorkerApi } from './worker';

const SAMPLE_CSV = `id,name,active\n1,TinySide,true\n2,FeHelper,false`;

export default function SheetConverterView({ mode, onStatus }: ToolViewProps) {
  const { t } = useT();
  const [csvInput, setCsvInput] = useState(SAMPLE_CSV);
  const [rows, setRows] = useState<SheetRow[]>([]);
  const [format, setFormat] = useState<SheetOutputFormat>('json');
  const [tableName, setTableName] = useState('Item');
  const [output, setOutput] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const workerClient = useMemo(
    () =>
      createWorkerClient<SheetWorkerApi>(
        () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { timeoutMs: 15_000 },
      ),
    [],
  );

  useEffect(() => () => workerClient.dispose(), [workerClient]);

  useEffect(() => {
    void workerClient.call('parseCsvText', [csvInput]).then(setRows);
  }, [csvInput, workerClient]);

  useEffect(() => {
    void workerClient.call('convertRows', [rows, format, tableName]).then((out) => {
      setOutput(out);
      onStatus({
        kind: 'valid',
        label: `${rows.length} ${t('common.rows')}`,
        meta: [format.toUpperCase()],
        badge: 'Worker',
      });
    });
  }, [rows, format, tableName, workerClient, onStatus, t]);

  const handleFile = async (file: File) => {
    if (file.name.endsWith('.csv') || file.name.endsWith('.tsv')) {
      setCsvInput(await file.text());
    } else {
      const buf = await file.arrayBuffer();
      const parsed = await workerClient.call('parseXlsxArrayBuffer', [buf]);
      setRows(parsed);
    }
  };

  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(output);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  const downloadOut = () => {
    const ext = format === 'mysql' ? 'sql' : format;
    const blob = new Blob([output], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tinyside-sheet.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const leftPane = (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <Button variant="secondary" size="xs" onClick={() => fileRef.current?.click()}>
          <Upload size={12} />
          {t('sheet.upload')}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv,.tsv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
          }}
        />
      </div>
      <textarea
        value={csvInput}
        onChange={(e) => setCsvInput(e.target.value)}
        className="min-h-0 flex-1 resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 font-mono text-[12px] focus:outline-none"
      />
    </div>
  );

  const rightPane = (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-[var(--text-secondary)]">{t('json.pane.output')}</span>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="xs" onClick={() => void copyOut()} title={t('json.action.copy')}>
            <Copy size={12} />
          </Button>
          <Button variant="ghost" size="xs" onClick={downloadOut} title={t('json.action.download')}>
            <Download size={12} />
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <CodeEditor
          value={output}
          readOnly
          language={format === 'json' ? 'json' : 'plain'}
          data-testid="sheet-output-editor"
        />
      </div>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1">
        <SegmentedControl
          value={format}
          onChange={setFormat}
          options={[
            { value: 'json', label: 'JSON' },
            { value: 'csv', label: 'CSV' },
            { value: 'xml', label: 'XML' },
            { value: 'mysql', label: 'MySQL' },
            { value: 'ts', label: 'TS' },
          ]}
        />
        <input
          type="text"
          value={tableName}
          onChange={(e) => setTableName(e.target.value)}
          placeholder={t('sheet.table')}
          className="h-6 w-32 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono text-[11px]"
        />
      </div>
      <SplitPane mode={mode} left={leftPane} right={rightPane} />
    </div>
  );
}
