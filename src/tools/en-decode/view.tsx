import { Copy, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { loadDraft, saveDraft } from '@/src/core/storage/db';
import { Badge, Button, SegmentedControl, Switch } from '@/src/core/ui/primitives';
import { SplitPane } from '@/src/core/ui/SplitPane';
import {
  computeHashes,
  decodeBase64,
  decodeHex,
  decodeHtmlEntities,
  decodeJwt,
  decodeUnicode,
  decodeUrl,
  detectCodecTab,
  encodeBase64,
  encodeHex,
  encodeHtmlEntities,
  encodeUnicode,
  encodeUrl,
  gzipCompressBase64,
  gzipDecompressBase64,
  parseCookies,
  type CodecTab,
} from './core';

const TABS: Array<{ id: CodecTab; label: string }> = [
  { id: 'jwt', label: 'JWT' },
  { id: 'base64', label: 'Base64' },
  { id: 'url', label: 'URL' },
  { id: 'unicode', label: 'Unicode' },
  { id: 'html', label: 'HTML' },
  { id: 'hash', label: 'Hash' },
  { id: 'gzip', label: 'Gzip' },
  { id: 'hex', label: 'Hex' },
  { id: 'cookie', label: 'Cookie' },
];

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IlRpbnlTaWRlIiwiaWF0IjoxNzE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

export default function EnDecodeView({
  mode,
  initialInput,
  onStatus,
  onInputChange,
}: ToolViewProps) {
  const { t } = useT();
  const [tab, setTab] = useState<CodecTab>(() =>
    initialInput ? (detectCodecTab(initialInput) ?? 'base64') : 'jwt',
  );
  const [direction, setDirection] = useState<'encode' | 'decode'>(() =>
    initialInput && detectCodecTab(initialInput) ? 'decode' : 'encode',
  );
  const [urlSafe, setUrlSafe] = useState(false);
  const [input, setInput] = useState(initialInput ?? SAMPLE_JWT);
  const [asyncOutput, setAsyncOutput] = useState('');
  const [asyncError, setAsyncError] = useState<string | null>(null);
  const [hashes, setHashes] = useState<Record<string, string> | null>(null);

  useEffect(() => {
    if (initialInput !== undefined) return;
    void loadDraft('en-decode').then((draft) => {
      if (draft?.content) {
        setInput(draft.content);
        if (typeof draft.meta?.tab === 'string') {
          setTab(draft.meta.tab as CodecTab);
        }
      }
    });
  }, [initialInput]);

  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    onInputChange?.(input);
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    draftTimerRef.current = setTimeout(() => {
      void saveDraft('en-decode', input, { tab });
    }, 500);
    return () => {
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    };
  }, [input, tab, onInputChange]);

  // Sync computation for text codecs + JWT + Cookie
  const syncResult = useMemo(() => {
    if (tab === 'hash' || tab === 'gzip') return null;
    if (!input.trim()) return { ok: true as const, text: '' };
    try {
      switch (tab) {
        case 'base64':
          return {
            ok: true as const,
            text: direction === 'encode' ? encodeBase64(input, urlSafe) : decodeBase64(input),
          };
        case 'url':
          return {
            ok: true as const,
            text: direction === 'encode' ? encodeUrl(input) : decodeUrl(input),
          };
        case 'unicode':
          return {
            ok: true as const,
            text: direction === 'encode' ? encodeUnicode(input) : decodeUnicode(input),
          };
        case 'html':
          return {
            ok: true as const,
            text: direction === 'encode' ? encodeHtmlEntities(input) : decodeHtmlEntities(input),
          };
        case 'hex':
          return {
            ok: true as const,
            text: direction === 'encode' ? encodeHex(input) : decodeHex(input),
          };
        case 'jwt':
          return { ok: true as const, jwt: decodeJwt(input), text: '' };
        case 'cookie':
          return { ok: true as const, cookies: parseCookies(input), text: '' };
      }
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : String(err) };
    }
  }, [tab, direction, urlSafe, input]);

  // Async computation for Hash & Gzip
  useEffect(() => {
    let cancelled = false;
    if (tab === 'hash') {
      void computeHashes(input).then((h) => {
        if (!cancelled) {
          setHashes(h);
          setAsyncError(null);
        }
      });
    } else if (tab === 'gzip') {
      if (!input.trim()) return;
      const op =
        direction === 'encode' ? gzipCompressBase64(input) : gzipDecompressBase64(input);
      void op
        .then((res) => {
          if (!cancelled) {
            setAsyncOutput(res);
            setAsyncError(null);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setAsyncOutput('');
            setAsyncError(err instanceof Error ? err.message : String(err));
          }
        });
    }
    return () => {
      cancelled = true;
    };
  }, [tab, direction, input]);

  useEffect(() => {
    if (tab === 'hash') {
      onStatus({ kind: 'valid', label: t('codec.tab.hash'), meta: [`${input.length} ${t('common.chars')}`] });
      return;
    }
    if (tab === 'gzip') {
      onStatus(
        asyncError
          ? { kind: 'error', label: asyncError }
          : { kind: 'valid', label: 'Gzip', meta: [`${asyncOutput.length} ${t('common.chars')}`] },
      );
      return;
    }
    if (syncResult && !syncResult.ok) {
      onStatus({ kind: 'error', label: syncResult.error });
    } else if (syncResult?.ok) {
      onStatus({ kind: 'valid', label: tab.toUpperCase() });
    }
  }, [tab, input.length, asyncError, asyncOutput.length, syncResult, onStatus, t]);

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  const outputText =
    tab === 'gzip' ? (input.trim() ? asyncOutput : '') : syncResult?.ok ? syncResult.text : '';
  const errorText =
    tab === 'gzip'
      ? input.trim()
        ? asyncError
        : null
      : syncResult && !syncResult.ok
        ? syncResult.error
        : null;

  const leftPane = (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <div className="flex h-6 items-center justify-between px-0.5 text-[11px] text-[var(--text-secondary)]">
        <span>{t('json.pane.input')}</span>
        <Button variant="ghost" size="xs" onClick={() => setInput('')} title={t('json.action.clear')}>
          <Trash2 size={12} />
        </Button>
      </div>
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        data-testid="codec-input"
        className="min-h-0 flex-1 resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 font-mono text-[12px] text-[var(--text-primary)] focus:outline-none"
      />
    </div>
  );

  const rightPane = (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <div className="flex h-6 items-center justify-between px-0.5 text-[11px] text-[var(--text-secondary)]">
        <span>{t('json.pane.output')}</span>
        {outputText && (
          <Button variant="ghost" size="xs" onClick={() => void copyText(outputText)}>
            <Copy size={12} />
          </Button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-auto rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
        {errorText && <div className="font-mono text-[12px] text-[var(--danger)]">{errorText}</div>}

        {!errorText && tab === 'jwt' && syncResult?.ok && 'jwt' in syncResult && syncResult.jwt && (
          <div className="space-y-2.5 text-[12px]">
            <div className="flex flex-wrap items-center gap-1.5">
              {syncResult.jwt.expired === true && (
                <Badge variant="danger">{t('codec.jwt.expired')}</Badge>
              )}
              {syncResult.jwt.expired === false && (
                <Badge variant="success">{t('codec.jwt.valid')}</Badge>
              )}
              {syncResult.jwt.expired === null && <Badge>{t('codec.jwt.noExp')}</Badge>}
              {syncResult.jwt.expiresAt && (
                <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                  {t('codec.jwt.expiresAt')}: {syncResult.jwt.expiresAt}
                </span>
              )}
            </div>

            <div>
              <div className="mb-1 text-[11px] font-medium text-[var(--text-secondary)]">
                {t('codec.jwt.header')}
              </div>
              <pre className="overflow-x-auto rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 font-mono text-[11px]">
                {JSON.stringify(syncResult.jwt.header, null, 2)}
              </pre>
            </div>

            <div>
              <div className="mb-1 text-[11px] font-medium text-[var(--text-secondary)]">
                {t('codec.jwt.payload')}
              </div>
              <pre
                data-testid="jwt-payload"
                className="overflow-x-auto rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 font-mono text-[11px]"
              >
                {JSON.stringify(syncResult.jwt.payload, null, 2)}
              </pre>
            </div>
          </div>
        )}

        {!errorText && tab === 'hash' && hashes && (
          <div className="divide-y divide-[var(--border-subtle)]">
            {Object.entries(hashes).map(([algo, val]) => (
              <div key={algo} className="group flex items-center justify-between gap-2 py-1.5">
                <span className="w-16 shrink-0 text-[11px] font-medium uppercase text-[var(--text-secondary)]">
                  {algo}
                </span>
                <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-[var(--text-primary)]">
                  {val}
                </code>
                <Button variant="ghost" size="xs" onClick={() => void copyText(val)}>
                  <Copy size={11} />
                </Button>
              </div>
            ))}
          </div>
        )}

        {!errorText && tab === 'cookie' && syncResult?.ok && 'cookies' in syncResult && syncResult.cookies && (
          <div className="divide-y divide-[var(--border-subtle)]">
            {syncResult.cookies.map((c, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 py-1.5 font-mono text-[11px]">
                <span className="font-medium text-[var(--accent)]">{c.name}</span>
                <span className="truncate text-[var(--text-primary)]">{c.value}</span>
              </div>
            ))}
          </div>
        )}

        {!errorText && tab !== 'jwt' && tab !== 'hash' && tab !== 'cookie' && (
          <pre
            data-testid="codec-output"
            className="m-0 whitespace-pre-wrap break-all font-mono text-[12px] text-[var(--text-primary)]"
          >
            {outputText}
          </pre>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1">
        <div className="flex flex-wrap items-center gap-1">
          {TABS.map((item) => (
            <Button
              key={item.id}
              variant={tab === item.id ? 'primary' : 'ghost'}
              size="xs"
              onClick={() => setTab(item.id)}
            >
              {item.id === 'hash' ? t('codec.tab.hash') : item.label}
            </Button>
          ))}
        </div>

        {tab !== 'jwt' && tab !== 'hash' && tab !== 'cookie' && (
          <div className="flex items-center gap-2">
            {tab === 'base64' && (
              <label className="flex cursor-pointer items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                <Switch checked={urlSafe} onCheckedChange={setUrlSafe} aria-label={t('codec.urlSafe')} />
                <span>{t('codec.urlSafe')}</span>
              </label>
            )}
            <SegmentedControl
              value={direction}
              onChange={setDirection}
              options={[
                { value: 'encode', label: t('codec.encode') },
                { value: 'decode', label: t('codec.decode') },
              ]}
            />
          </div>
        )}
      </div>

      <SplitPane mode={mode} left={leftPane} right={rightPane} />
    </div>
  );
}
