import { Copy, Download, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { loadDraft, saveDraft } from '@/src/core/storage/db';
import { CodeEditor } from '@/src/core/ui/CodeEditor';
import { Button } from '@/src/core/ui/primitives';
import { SplitPane } from '@/src/core/ui/SplitPane';
import { createWorkerClient } from '@/src/core/workers/rpc';
import type { CodeIndent, CodeLanguage } from './core';
import type { CodeFormatterWorkerApi } from './worker';

const LANGS: Array<{ id: CodeLanguage; label: string }> = [
  { id: 'js', label: 'JS' },
  { id: 'ts', label: 'TS' },
  { id: 'css', label: 'CSS' },
  { id: 'html', label: 'HTML' },
  { id: 'xml', label: 'XML' },
  { id: 'sql', label: 'SQL' },
  { id: 'json', label: 'JSON' },
];

const SAMPLE_SQL = 'select id,name,created_at from users where active=1 order by id desc;';

export default function CodeFormatterView({
  mode,
  initialInput,
  onStatus,
  onInputChange,
}: ToolViewProps) {
  const { t } = useT();
  const [lang, setLang] = useState<CodeLanguage>(() => {
    const trimmed = initialInput?.trim() ?? '';
    if (/^(?:<!DOCTYPE|<html)/i.test(trimmed)) return 'html';
    if (/^<\?xml/i.test(trimmed)) return 'xml';
    return 'sql';
  });
  const [indent, setIndent] = useState<CodeIndent>(2);
  const [input, setInput] = useState(initialInput ?? SAMPLE_SQL);
  const [output, setOutput] = useState('');

  const workerClient = useMemo(
    () =>
      createWorkerClient<CodeFormatterWorkerApi>(
        () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { timeoutMs: 15_000 },
      ),
    [],
  );

  useEffect(() => () => workerClient.dispose(), [workerClient]);

  useEffect(() => {
    if (initialInput !== undefined) return;
    void loadDraft('code-formatter').then((draft) => {
      if (draft?.content) setInput(draft.content);
      if (typeof draft?.meta?.lang === 'string') setLang(draft.meta.lang as CodeLanguage);
    });
  }, [initialInput]);

  const runOp = useCallback(
    async (op: 'formatCode' | 'minifyCode', text: string, l: CodeLanguage, ind: CodeIndent) => {
      if (!text.trim()) {
        setOutput('');
        onStatus({ kind: 'idle', label: t('json.status.idle') });
        return;
      }
      const res =
        op === 'formatCode'
          ? await workerClient.call('formatCode', [text, l, ind])
          : await workerClient.call('minifyCode', [text, l]);

      if (res.ok) {
        setOutput(res.text);
        onStatus({
          kind: 'valid',
          label: l.toUpperCase(),
          meta: [`${res.text.length} ${t('common.chars')}`, `${res.elapsedMs.toFixed(1)} ms`],
          badge: 'Worker',
        });
      } else {
        onStatus({ kind: 'error', label: res.error, badge: 'Worker' });
      }
    },
    [workerClient, onStatus, t],
  );

  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    onInputChange?.(input);
    const timer = setTimeout(() => {
      void runOp('formatCode', input, lang, indent);
    }, 150);

    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    draftTimerRef.current = setTimeout(() => {
      void saveDraft('code-formatter', input, { lang });
    }, 500);

    return () => {
      clearTimeout(timer);
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    };
  }, [input, lang, indent, runOp, onInputChange]);

  const copyOutput = async () => {
    try {
      await navigator.clipboard.writeText(output || input);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  const downloadOutput = () => {
    const blob = new Blob([output || input], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tinyside.${lang}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const leftPane = (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <div className="flex h-6 items-center justify-between px-0.5 text-[11px] text-[var(--text-secondary)]">
        <span>{t('json.pane.input')}</span>
        <Button variant="ghost" size="xs" onClick={() => setInput('')} title={t('json.action.clear')}>
          <Trash2 size={12} />
        </Button>
      </div>
      <div className="min-h-0 flex-1">
        <CodeEditor
          value={input}
          onChange={setInput}
          language={lang === 'json' ? 'json' : 'plain'}
          data-testid="fmt-input-editor"
        />
      </div>
    </div>
  );

  const rightPane = (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <div className="flex h-6 items-center justify-between px-0.5 text-[11px] text-[var(--text-secondary)]">
        <span>{t('json.pane.output')}</span>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="xs" onClick={() => void copyOutput()}>
            <Copy size={12} />
          </Button>
          <Button variant="ghost" size="xs" onClick={downloadOutput}>
            <Download size={12} />
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <CodeEditor
          value={output}
          readOnly
          language={lang === 'json' ? 'json' : 'plain'}
          data-testid="fmt-output-editor"
        />
      </div>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1">
        <div className="flex flex-wrap items-center gap-1">
          {LANGS.map((item) => (
            <Button
              key={item.id}
              variant={lang === item.id ? 'primary' : 'ghost'}
              size="xs"
              onClick={() => setLang(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="primary"
            size="xs"
            onClick={() => void runOp('formatCode', input, lang, indent)}
          >
            {t('fmt.beautify')}
          </Button>
          <Button
            variant="secondary"
            size="xs"
            onClick={() => void runOp('minifyCode', input, lang, indent)}
          >
            {t('fmt.minify')}
          </Button>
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
        </div>
      </div>

      <SplitPane mode={mode} left={leftPane} right={rightPane} />
    </div>
  );
}
