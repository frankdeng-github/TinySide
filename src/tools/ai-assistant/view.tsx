import { Copy, FileText, Send, Settings2, Square, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import { sendMessage } from '@/src/core/messaging/protocol';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { aiConfigStorage, DEFAULT_AI_CONFIG, type AiConfig } from '@/src/core/storage/settings';
import { cn } from '@/src/core/ui/cn';
import { showPageActionError } from '@/src/core/ui/pageActionToast';
import { Badge, Button } from '@/src/core/ui/primitives';
import {
  buildPresetMessages,
  parseSseLines,
  type AiPresetId,
  type ChatMessage,
} from './core';

export default function AiAssistantView({ initialInput, onStatus }: ToolViewProps) {
  const { t } = useT();
  const [cfg, setCfg] = useState<AiConfig>(DEFAULT_AI_CONFIG);
  const [cfgOpen, setCfgOpen] = useState(false);
  const [preset, setPreset] = useState<AiPresetId>('chat');
  const [input, setInput] = useState(initialInput ?? '');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    void aiConfigStorage.getValue().then(setCfg);
  }, []);

  useEffect(() => {
    onStatus({
      kind: streaming ? 'info' : 'idle',
      label: cfg.model,
      badge: 'BYOK',
    });
  }, [cfg.model, streaming, onStatus]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const updateCfg = (patch: Partial<AiConfig>) => {
    const next = { ...cfg, ...patch };
    setCfg(next);
    void aiConfigStorage.setValue(next);
  };

  const grabSelection = async () => {
    try {
      const res = await sendMessage('getActiveTabSelection', undefined);
      if (res.ok && res.text) {
        setInput(res.text);
      } else if (!res.ok) {
        showPageActionError(res, t, grabSelection);
      } else {
        toast.info(t('ai.noSelection'));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const sendPrompt = async () => {
    if (!input.trim()) return;
    if (!cfg.apiKey && !cfg.baseUrl.includes('localhost') && !cfg.baseUrl.includes('127.0.0.1')) {
      setCfgOpen(true);
      toast.info(t('ai.needKey'));
      return;
    }

    const userMsg = buildPresetMessages(preset, input.trim(), cfg.systemPrompt)[1]!;
    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, { role: 'assistant', content: '' }]);
    setInput('');
    setStreaming(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const endpoint = `${cfg.baseUrl.replace(/\/+$/, '')}/chat/completions`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
        },
        body: JSON.stringify({
          model: cfg.model,
          stream: true,
          messages: [{ role: 'system', content: cfg.systemPrompt }, ...nextHistory],
        }),
        signal: ctrl.signal,
      });

      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let acc = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parsed = parseSseLines(buffer);
        buffer = parsed.rest;
        if (parsed.chunks.length > 0) {
          acc += parsed.chunks.join('');
          setMessages([...nextHistory, { role: 'assistant', content: acc }]);
        }
        if (parsed.done) break;
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        const msg = err instanceof Error ? err.message : String(err);
        setMessages([...nextHistory, { role: 'assistant', content: `Error: ${msg}` }]);
      }
    } finally {
      setStreaming(false);
    }
  };

  const copyText = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center justify-between rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2 py-1">
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="xs" onClick={() => setCfgOpen((o) => !o)}>
            <Settings2 size={12} />
            {t('ai.config')}
          </Button>
          <Badge variant="accent">{t('ai.localOnly')}</Badge>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="xs" onClick={() => void grabSelection()}>
            <FileText size={12} />
            {t('ai.grabSelection')}
          </Button>
          <Button variant="ghost" size="xs" onClick={() => setMessages([])} title={t('ai.clear')}>
            <Trash2 size={12} />
          </Button>
        </div>
      </div>

      {cfgOpen && (
        <div className="space-y-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-[11px]">
          <div className="flex gap-1">
            <Button
              variant="secondary"
              size="xs"
              onClick={() => updateCfg({ baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' })}
            >
              OpenAI
            </Button>
            <Button
              variant="secondary"
              size="xs"
              onClick={() => updateCfg({ baseUrl: 'http://localhost:11434/v1', model: 'llama3.2' })}
            >
              Ollama
            </Button>
          </div>
          <input
            type="text"
            value={cfg.baseUrl}
            onChange={(e) => updateCfg({ baseUrl: e.target.value })}
            placeholder={t('ai.baseUrl')}
            className="h-7 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono"
          />
          <div className="flex gap-1.5">
            <input
              type="text"
              value={cfg.model}
              onChange={(e) => updateCfg({ model: e.target.value })}
              placeholder={t('ai.model')}
              className="h-7 w-1/2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono"
            />
            <input
              type="password"
              value={cfg.apiKey}
              onChange={(e) => updateCfg({ apiKey: e.target.value })}
              placeholder={t('ai.apiKey')}
              className="h-7 w-1/2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono"
            />
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
        {messages.map((m, i) => (
          <div
            key={i}
            className={cn(
              'rounded-[6px] p-2 text-[12px]',
              m.role === 'user' ? 'bg-[var(--accent-soft)]' : 'bg-[var(--bg-canvas)]',
            )}
          >
            <div className="mb-1 flex items-center justify-between text-[10px] font-medium uppercase text-[var(--text-tertiary)]">
              <span>{m.role === 'user' ? t('ai.role.user') : t('ai.role.assistant')}</span>
              {m.role === 'assistant' && m.content && (
                <Button variant="ghost" size="xs" onClick={() => void copyText(m.content)}>
                  <Copy size={10} />
                </Button>
              )}
            </div>
            <pre className="m-0 whitespace-pre-wrap break-words font-sans">{m.content}</pre>
          </div>
        ))}
      </div>

      <div className="space-y-1.5">
        <div className="flex flex-wrap gap-1">
          {(['chat', 'explain', 'error', 'json-schema', 'summarize'] as AiPresetId[]).map((p) => {
            const presetKey =
              p === 'json-schema' ? 'ai.preset.jsonSchema' : (`ai.preset.${p}` as Parameters<typeof t>[0]);
            return (
              <Button
                key={p}
                variant={preset === p ? 'primary' : 'ghost'}
                size="xs"
                onClick={() => setPreset(p)}
              >
                {t(presetKey)}
              </Button>
            );
          })}
        </div>
        <div className="flex gap-1.5">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={2}
            placeholder={t('ai.placeholder')}
            className="min-w-0 flex-1 resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[12px] focus:outline-none"
          />
          {streaming ? (
            <Button variant="danger" size="sm" onClick={() => abortRef.current?.abort()} title={t('ai.stop')} aria-label={t('ai.stop')}>
              <Square size={12} />
            </Button>
          ) : (
            <Button variant="primary" size="sm" onClick={() => void sendPrompt()} title={t('ai.send')} aria-label={t('ai.send')}>
              <Send size={12} />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
