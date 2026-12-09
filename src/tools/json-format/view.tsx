import { ClipboardPaste, Copy, Download, Globe, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import { sendMessage } from '@/src/core/messaging/protocol';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { loadDraft, saveDraft } from '@/src/core/storage/db';
import { CodeEditor } from '@/src/core/ui/CodeEditor';
import { showPageActionError } from '@/src/core/ui/pageActionToast';
import { Badge, Button, SegmentedControl } from '@/src/core/ui/primitives';
import { SplitPane } from '@/src/core/ui/SplitPane';
import { createWorkerClient } from '@/src/core/workers/rpc';
import type { JsonIndent, JsonStats } from './core';
import { JsonTree } from './tree/JsonTree';
import type { JsonWorkerApi } from './worker';

const TREE_MAX_BYTES = 1 * 1024 * 1024; // 1 MB
const LARGE_MODE_BYTES = 2 * 1024 * 1024; // 2 MB

const SAMPLE_JSON =
  '{"id":1786543219876543210,"name":"TinySide","tags":["json","time"],"owner":{"login":"frank","active":true}}';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function JsonFormatView({
  mode,
  initialInput,
  onStatus,
  onInputChange,
}: ToolViewProps) {
  const { t } = useT();
  const [input, setInput] = useState(initialInput ?? SAMPLE_JSON);
  const [output, setOutput] = useState('');
  const [viewMode, setViewMode] = useState<'code' | 'tree'>('code');
  const [indent, setIndent] = useState<JsonIndent>(2);
  const [stats, setStats] = useState<JsonStats | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const workerClient = useMemo(
    () =>
      createWorkerClient<JsonWorkerApi>(
        () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { timeoutMs: 15_000 },
      ),
    [],
  );

  useEffect(() => {
    return () => workerClient.dispose();
  }, [workerClient]);

  // Load saved draft if no initialInput was passed
  useEffect(() => {
    if (initialInput !== undefined) return;
    void loadDraft('json-format').then((draft) => {
      if (draft?.content) {
        setInput(draft.content);
        onInputChange?.(draft.content);
      }
    });
  }, [initialInput, onInputChange]);

  const inputBytes = useMemo(() => new TextEncoder().encode(input).byteLength, [input]);
  const treeDisabled = inputBytes > TREE_MAX_BYTES;
  const isLargeMode = inputBytes > LARGE_MODE_BYTES;

  const effectiveViewMode = treeDisabled ? 'code' : viewMode;

  const runFormat = useCallback(
    async (
      op: 'formatJson' | 'minifyJson' | 'sortJsonKeys',
      textToRun: string,
      indentVal: JsonIndent,
    ) => {
      if (!textToRun.trim()) {
        setOutput('');
        setStats(null);
        setParseError(null);
        onStatus({ kind: 'idle', label: t('json.status.idle') });
        return;
      }

      try {
        const res =
          op === 'minifyJson'
            ? await workerClient.call('minifyJson', [textToRun])
            : await workerClient.call(op, [textToRun, indentVal]);

        if (res.ok) {
          setOutput(res.text);
          setStats(res.stats);
          setParseError(null);
          onStatus({
            kind: 'valid',
            label: t('json.status.valid'),
            meta: [
              formatBytes(res.stats.bytes),
              `${res.stats.depth} ${t('json.status.layers')}`,
              `${res.stats.elapsedMs.toFixed(1)} ms`,
            ],
            badge: isLargeMode ? `${t('json.status.largeMode')} · Worker` : 'Worker',
          });
        } else {
          setParseError(res.error.message);
          setStats(null);
          onStatus({
            kind: 'error',
            label: `${t('json.status.invalid')} (Ln ${res.error.line}, Col ${res.error.column})`,
            meta: [res.error.message],
            badge: 'Worker',
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setParseError(msg);
        onStatus({ kind: 'error', label: t('json.status.invalid'), meta: [msg] });
      }
    },
    [workerClient, onStatus, t, isLargeMode],
  );

  // Auto-format on input or indent change (debounced for typing)
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    onInputChange?.(input);
    const timer = setTimeout(() => {
      void runFormat('formatJson', input, indent);
    }, 120);

    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    draftTimerRef.current = setTimeout(() => {
      void saveDraft('json-format', input);
    }, 500);

    return () => {
      clearTimeout(timer);
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    };
  }, [input, indent, runFormat, onInputChange]);

  const handleEscape = async () => {
    const escaped = await workerClient.call('escapeJson', [input]);
    setOutput(escaped);
    toast.success(t('json.action.escape'));
  };

  const handleUnescape = async () => {
    const res = await workerClient.call('unescapeJson', [input]);
    if (res.ok) {
      setInput(res.text);
      toast.success(t('json.action.unescape'));
    } else {
      toast.error(res.error);
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setInput(text);
    } catch {
      toast.error(t('clipboardDenied'));
    }
  };

  const handleCopyOutput = async () => {
    try {
      await navigator.clipboard.writeText(output || input);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  const handleDownload = () => {
    const blob = new Blob([output || input], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tinyside.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFormatActivePage = async () => {
    try {
      const res = await sendMessage('formatActiveTabJson', undefined);
      if (!res.ok) {
        showPageActionError(res, t, handleFormatActivePage);
      }
    } catch {
      toast.error(t('settings.permissionDenied'));
    }
  };

  const leftPane = (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <div className="flex h-6 shrink-0 items-center justify-between px-0.5 text-[11px] text-[var(--text-secondary)]">
        <div className="flex items-center gap-1.5">
          <span>{t('json.pane.input')}</span>
          {isLargeMode && <Badge variant="accent">{t('json.status.largeMode')}</Badge>}
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="xs" onClick={handlePaste} title={t('json.action.paste')}>
            <ClipboardPaste size={12} />
          </Button>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => setInput('')}
            title={t('json.action.clear')}
          >
            <Trash2 size={12} />
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <CodeEditor
          value={input}
          onChange={setInput}
          language="json"
          data-testid="json-input-editor"
        />
      </div>
    </div>
  );

  const rightPane = (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <div className="flex h-6 shrink-0 items-center justify-between px-0.5 text-[11px] text-[var(--text-secondary)]">
        <div className="flex items-center gap-1.5">
          <span>{t('json.pane.output')}</span>
          {stats?.hasBigInt && <Badge variant="accent">BigInt</Badge>}
          {parseError && <Badge variant="danger">{t('json.status.invalid')}</Badge>}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="xs"
            onClick={handleCopyOutput}
            title={t('json.action.copy')}
          >
            <Copy size={12} />
          </Button>
          <Button
            variant="ghost"
            size="xs"
            onClick={handleDownload}
            title={t('json.action.download')}
          >
            <Download size={12} />
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        {effectiveViewMode === 'tree' && !treeDisabled ? (
          <JsonTree jsonText={output || input} />
        ) : (
          <CodeEditor
            value={output}
            readOnly
            language="json"
            highlightBigInt
            data-testid="json-output-editor"
          />
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1">
        <div className="flex flex-wrap items-center gap-1">
          <SegmentedControl
            value={effectiveViewMode}
            onChange={setViewMode}
            options={[
              { value: 'code', label: t('json.mode.code') },
              {
                value: 'tree',
                label: t('json.mode.tree'),
                disabled: treeDisabled,
                title: treeDisabled ? t('json.mode.treeDisabled') : undefined,
              },
            ]}
          />

          <Button
            variant="primary"
            size="xs"
            onClick={() => void runFormat('formatJson', input, indent)}
          >
            {t('json.action.format')}
          </Button>
          <Button
            variant="secondary"
            size="xs"
            onClick={() => void runFormat('minifyJson', input, indent)}
          >
            {t('json.action.minify')}
          </Button>
          <Button
            variant="secondary"
            size="xs"
            onClick={() => void runFormat('sortJsonKeys', input, indent)}
          >
            {t('json.action.sort')}
          </Button>
          <Button variant="ghost" size="xs" onClick={() => void handleEscape()}>
            {t('json.action.escape')}
          </Button>
          <Button variant="ghost" size="xs" onClick={() => void handleUnescape()}>
            {t('json.action.unescape')}
          </Button>
        </div>

        <div className="flex items-center gap-1">
          <select
            aria-label={t('json.indent.label')}
            value={String(indent)}
            onChange={(e) => {
              const v = e.target.value;
              setIndent(v === '\t' ? '\t' : (Number(v) as 2 | 4));
            }}
            className="h-6 min-w-[84px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 text-[11px] text-[var(--text-primary)]"
          >
            <option value="2">{t('json.indent.2')}</option>
            <option value="4">{t('json.indent.4')}</option>
            <option value={'\t'}>{t('json.indent.tab')}</option>
          </select>

          <Button
            variant="ghost"
            size="xs"
            onClick={handleFormatActivePage}
            title={t('json.action.formatPage')}
          >
            <Globe size={12} />
          </Button>
        </div>
      </div>

      <SplitPane mode={mode} left={leftPane} right={rightPane} />
    </div>
  );
}
