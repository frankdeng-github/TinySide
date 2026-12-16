import {
  Camera,
  Copy,
  FileText,
  ImagePlus,
  Send,
  Settings2,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { DictKey } from '@/src/core/i18n/dict.en';
import { sendMessage } from '@/src/core/messaging/protocol';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { aiConfigStorage, DEFAULT_AI_CONFIG, type AiConfig } from '@/src/core/storage/settings';
import { cn } from '@/src/core/ui/cn';
import { showPageActionError } from '@/src/core/ui/pageActionToast';
import { Badge, Button } from '@/src/core/ui/primitives';
import {
  buildPresetMessages,
  extractEndpointOrigin,
  parseSseLines,
  toOpenAiMessages,
  type AiPresetId,
  type ChatMessage,
} from './core';

const PRESET_LIST: Array<{ id: AiPresetId; key: DictKey }> = [
  { id: 'chat', key: 'ai.preset.chat' },
  { id: 'translate', key: 'ai.preset.translate' },
  { id: 'polish', key: 'ai.preset.polish' },
  { id: 'summarize', key: 'ai.preset.summarize' },
  { id: 'explain', key: 'ai.preset.explain' },
  { id: 'error', key: 'ai.preset.error' },
  { id: 'json-schema', key: 'ai.preset.jsonSchema' },
  { id: 'vision-ocr', key: 'ai.preset.visionOcr' },
];

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}

export default function AiAssistantView({ initialInput, onStatus }: ToolViewProps) {
  const { t } = useT();
  const [cfg, setCfg] = useState<AiConfig>(DEFAULT_AI_CONFIG);
  const [cfgOpen, setCfgOpen] = useState(false);
  const [preset, setPreset] = useState<AiPresetId>('chat');
  const [input, setInput] = useState(initialInput ?? '');
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [corsOrigin, setCorsOrigin] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void aiConfigStorage.getValue().then(setCfg);
  }, []);

  useEffect(() => {
    onStatus({
      kind: streaming ? 'info' : 'idle',
      label: cfg.model,
      badge: attachedImage ? 'Vision · BYOK' : 'BYOK',
    });
  }, [cfg.model, streaming, attachedImage, onStatus]);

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

  const captureTabForVision = async () => {
    try {
      const res = await sendMessage('captureVisibleTab', undefined);
      if (res.ok) {
        setAttachedImage(res.dataUrl);
        if (!input.trim() && preset === 'chat') {
          setPreset('vision-ocr');
        }
        toast.success(t('ai.imageAttached'));
      } else {
        showPageActionError(res, t, captureTabForVision);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const handleImageFile = async (file: Blob) => {
    try {
      const dataUrl = await fileToDataUrl(file);
      setAttachedImage(dataUrl);
      if (!input.trim() && preset === 'chat') {
        setPreset('vision-ocr');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const handleTextareaPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void handleImageFile(file);
          toast.success(t('ai.imageAttached'));
          break;
        }
      }
    }
  };

  const sendPrompt = async () => {
    if (!input.trim() && !attachedImage) return;
    if (!cfg.apiKey && !cfg.baseUrl.includes('localhost') && !cfg.baseUrl.includes('127.0.0.1')) {
      setCfgOpen(true);
      toast.info(t('ai.needKey'));
      return;
    }

    const userMsg = buildPresetMessages(
      preset,
      input,
      cfg.systemPrompt,
      attachedImage ?? undefined,
    )[1]!;
    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, { role: 'assistant', content: '' }]);
    setInput('');
    setAttachedImage(null);
    setCorsOrigin(null);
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
          messages: toOpenAiMessages(cfg.systemPrompt, nextHistory),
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
        if (err instanceof TypeError) {
          setCorsOrigin(extractEndpointOrigin(cfg.baseUrl));
        }
        setMessages([...nextHistory, { role: 'assistant', content: `Error: ${msg}` }]);
      }
    } finally {
      setStreaming(false);
    }
  };

  const handleAuthorizeOrigin = async () => {
    if (!corsOrigin) return;
    try {
      const granted = await chrome.permissions.request({ origins: [corsOrigin] });
      if (granted) {
        setCorsOrigin(null);
        toast.success(t('settings.permissionGranted'));
      } else {
        toast.error(t('settings.permissionDenied'));
      }
    } catch {
      toast.error(t('settings.permissionDenied'));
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
      <div className="flex flex-wrap items-center justify-between gap-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2 py-1">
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
          <Button
            variant="ghost"
            size="xs"
            onClick={() => void captureTabForVision()}
            title={t('ai.captureTab')}
          >
            <Camera size={12} />
            {t('ai.captureTab')}
          </Button>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => imageInputRef.current?.click()}
            title={t('ai.attachImage')}
          >
            <ImagePlus size={12} />
          </Button>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImageFile(f);
              e.target.value = '';
            }}
          />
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

      {corsOrigin && (
        <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--danger-soft)] px-2.5 py-1.5 text-[11px] text-[var(--danger)]">
          <span className="truncate">
            {t('api.corsHint')} {corsOrigin}
          </span>
          <Button variant="secondary" size="xs" onClick={() => void handleAuthorizeOrigin()}>
            <ShieldCheck size={12} />
            {t('api.authorizeRetry')}
          </Button>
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
            {m.imageDataUrl && (
              <img
                src={m.imageDataUrl}
                alt="Attached"
                className="mb-1.5 max-h-36 rounded border border-[var(--border-subtle)] object-contain"
              />
            )}
            <pre className="m-0 whitespace-pre-wrap break-words font-sans">{m.content}</pre>
          </div>
        ))}
      </div>

      <div className="space-y-1.5">
        <div className="flex flex-wrap gap-1">
          {PRESET_LIST.map((p) => (
            <Button
              key={p.id}
              variant={preset === p.id ? 'primary' : 'ghost'}
              size="xs"
              onClick={() => setPreset(p.id)}
            >
              {t(p.key)}
            </Button>
          ))}
        </div>

        {attachedImage && (
          <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2 py-1 text-[11px]">
            <div className="flex items-center gap-2">
              <img
                src={attachedImage}
                alt="Attachment preview"
                className="h-8 w-8 rounded border border-[var(--border-subtle)] object-cover"
              />
              <span className="text-[var(--text-secondary)]">{t('ai.imageReady')}</span>
            </div>
            <Button variant="ghost" size="xs" onClick={() => setAttachedImage(null)}>
              <X size={12} />
            </Button>
          </div>
        )}

        <div className="flex gap-1.5">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={handleTextareaPaste}
            rows={2}
            placeholder={t('ai.placeholder')}
            className="min-w-0 flex-1 resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[12px] focus:outline-none"
          />
          {streaming ? (
            <Button
              variant="danger"
              size="sm"
              onClick={() => abortRef.current?.abort()}
              title={t('ai.stop')}
              aria-label={t('ai.stop')}
            >
              <Square size={12} />
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={() => void sendPrompt()}
              title={t('ai.send')}
              aria-label={t('ai.send')}
            >
              <Send size={12} />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
