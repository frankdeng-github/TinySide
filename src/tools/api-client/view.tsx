import { Copy, Plus, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import {
  addApiHistory,
  clearApiHistory,
  listApiHistory,
  type ApiHistoryRecord,
} from '@/src/core/storage/db';
import { CodeEditor } from '@/src/core/ui/CodeEditor';
import { cn } from '@/src/core/ui/cn';
import { Badge, Button, SegmentedControl } from '@/src/core/ui/primitives';
import {
  buildCurlCommand,
  extractOriginPattern,
  tryPrettyJson,
  type KeyValueRow,
} from './core';

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const;

interface WsLogEntry {
  dir: 'sent' | 'recv' | 'sys';
  text: string;
  ts: string;
}

export default function ApiClientView({
  mode,
  initialInput,
  onStatus,
  onInputChange,
}: ToolViewProps) {
  const { t } = useT();
  const [protoTab, setProtoTab] = useState<'http' | 'ws' | 'history'>(() =>
    initialInput?.trim().startsWith('ws') ? 'ws' : 'http',
  );

  // HTTP state
  const [method, setMethod] = useState<string>('GET');
  const [url, setUrl] = useState(() =>
    initialInput && !initialInput.trim().startsWith('ws')
      ? initialInput.trim()
      : 'https://httpbin.org/get',
  );
  const [reqSubTab, setReqSubTab] = useState<'headers' | 'body'>('headers');
  const [headers, setHeaders] = useState<KeyValueRow[]>([
    { key: 'Accept', value: 'application/json', enabled: true },
  ]);
  const [body, setBody] = useState('{\n  "hello": "tinyside"\n}');
  const [loading, setLoading] = useState(false);
  const [corsOrigin, setCorsOrigin] = useState<string | null>(null);
  const [resp, setResp] = useState<{
    status: number;
    statusText: string;
    elapsedMs: number;
    bytes: number;
    body: string;
    isJson: boolean;
    headers: Array<[string, string]>;
  } | null>(null);
  const [respSubTab, setRespSubTab] = useState<'body' | 'headers'>('body');
  const abortRef = useRef<AbortController | null>(null);

  // WebSocket state
  const [wsUrl, setWsUrl] = useState(() =>
    initialInput?.trim().startsWith('ws') ? initialInput.trim() : 'wss://echo.websocket.events',
  );
  const [wsConnected, setWsConnected] = useState(false);
  const [wsMsg, setWsMsg] = useState('{"ping":1}');
  const [wsLogs, setWsLogs] = useState<WsLogEntry[]>([]);
  const wsRef = useRef<WebSocket | null>(null);

  // History state
  const [history, setHistory] = useState<ApiHistoryRecord[]>([]);

  useEffect(() => {
    onInputChange?.(protoTab === 'ws' ? wsUrl : url);
  }, [protoTab, url, wsUrl, onInputChange]);

  useEffect(() => {
    if (protoTab === 'history') {
      void listApiHistory().then(setHistory);
    }
  }, [protoTab]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      wsRef.current?.close();
    };
  }, []);

  const sendHttp = async () => {
    if (!url.trim()) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setCorsOrigin(null);
    const start = performance.now();

    try {
      const hdrs: Record<string, string> = {};
      for (const h of headers) {
        if (h.enabled && h.key.trim()) hdrs[h.key.trim()] = h.value;
      }

      const init: RequestInit = {
        method,
        headers: hdrs,
        signal: ctrl.signal,
      };
      if (method !== 'GET' && method !== 'HEAD' && body) {
        init.body = body;
      }

      const res = await fetch(url.trim(), init);
      const rawText = await res.text();
      const elapsedMs = performance.now() - start;
      const bytes = new TextEncoder().encode(rawText).byteLength;
      const pretty = tryPrettyJson(rawText);
      const respHeaders: Array<[string, string]> = [];
      res.headers.forEach((v, k) => respHeaders.push([k, v]));

      setResp({
        status: res.status,
        statusText: res.statusText,
        elapsedMs,
        bytes,
        body: pretty.formatted,
        isJson: pretty.isJson,
        headers: respHeaders,
      });

      onStatus({
        kind: res.ok ? 'valid' : 'error',
        label: `${res.status} ${res.statusText}`,
        meta: [`${elapsedMs.toFixed(0)} ms`, `${bytes} B`],
      });

      await addApiHistory({
        protocol: 'http',
        method,
        url: url.trim(),
        headers,
        body,
        status: res.status,
        elapsedMs,
      });
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      const origin = extractOriginPattern(url.trim());
      setCorsOrigin(origin);
      const msg = err instanceof Error ? err.message : String(err);
      onStatus({ kind: 'error', label: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleAuthorizeAndRetry = async () => {
    if (!corsOrigin) return;
    try {
      const granted = await chrome.permissions.request({ origins: [corsOrigin] });
      if (granted) {
        toast.success(t('settings.permissionGranted'));
        void sendHttp();
      } else {
        toast.error(t('settings.permissionDenied'));
      }
    } catch {
      toast.error(t('settings.permissionDenied'));
    }
  };

  const toggleWs = () => {
    if (wsConnected && wsRef.current) {
      wsRef.current.close();
      return;
    }
    try {
      const ws = new WebSocket(wsUrl.trim());
      wsRef.current = ws;
      const nowStr = () => new Date().toLocaleTimeString();
      ws.onopen = () => {
        setWsConnected(true);
        setWsLogs((prev) => [...prev, { dir: 'sys', text: `${t('api.ws.connected')}: ${wsUrl}`, ts: nowStr() }]);
        onStatus({ kind: 'valid', label: t('api.ws.connected') });
      };
      ws.onmessage = (ev) => {
        setWsLogs((prev) => [...prev, { dir: 'recv', text: String(ev.data), ts: nowStr() }]);
      };
      ws.onerror = () => {
        setWsLogs((prev) => [...prev, { dir: 'sys', text: t('api.ws.error'), ts: nowStr() }]);
        onStatus({ kind: 'error', label: t('api.ws.error') });
      };
      ws.onclose = () => {
        setWsConnected(false);
        setWsLogs((prev) => [...prev, { dir: 'sys', text: t('api.ws.disconnected'), ts: nowStr() }]);
        onStatus({ kind: 'idle', label: t('api.ws.disconnected') });
      };
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const sendWs = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(wsMsg);
    setWsLogs((prev) => [
      ...prev,
      { dir: 'sent', text: wsMsg, ts: new Date().toLocaleTimeString() },
    ]);
  };

  const copyCurl = async () => {
    try {
      await navigator.clipboard.writeText(buildCurlCommand({ method, url, headers, body }));
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center justify-between rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1">
        <SegmentedControl
          value={protoTab}
          onChange={setProtoTab}
          options={[
            { value: 'http', label: t('api.tab.http') },
            { value: 'ws', label: t('api.tab.ws') },
            { value: 'history', label: t('api.tab.history') },
          ]}
        />
        {protoTab === 'http' && (
          <Button variant="ghost" size="xs" onClick={() => void copyCurl()}>
            <Copy size={12} />
            {t('api.copyCurl')}
          </Button>
        )}
      </div>

      {protoTab === 'http' && (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          {/* URL bar */}
          <div className="flex items-center gap-1.5">
            <select
              aria-label={t('api.method')}
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="h-8 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono text-[12px] font-semibold"
            >
              {HTTP_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              data-testid="api-url-input"
              placeholder="https://api.example.com/v1/..."
              className="h-8 min-w-0 flex-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono text-[12px]"
            />
            {loading ? (
              <Button variant="danger" size="sm" onClick={() => abortRef.current?.abort()}>
                {t('api.cancel')}
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={() => void sendHttp()} data-testid="api-send-btn">
                <Send size={12} />
                {t('api.send')}
              </Button>
            )}
          </div>

          {corsOrigin && (
            <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--danger-soft)] px-2.5 py-1.5 text-[11px] text-[var(--danger)]">
              <span className="truncate">{t('api.corsHint')} {corsOrigin}</span>
              <Button variant="secondary" size="xs" onClick={() => void handleAuthorizeAndRetry()}>
                <ShieldCheck size={12} />
                {t('api.authorizeRetry')}
              </Button>
            </div>
          )}

          {/* Request & Response */}
          <div
            className={cn(
              'grid min-h-0 flex-1 gap-2',
              mode === 'workspace' ? 'grid-cols-2' : 'grid-cols-1 grid-rows-2',
            )}
          >
            {/* Request */}
            <div className="flex min-h-0 flex-col overflow-hidden rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="flex h-8 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2">
                <SegmentedControl
                  value={reqSubTab}
                  onChange={setReqSubTab}
                  options={[
                    { value: 'headers', label: t('api.headers') },
                    { value: 'body', label: t('api.body') },
                  ]}
                />
                {reqSubTab === 'headers' && (
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() =>
                      setHeaders((h) => [...h, { key: '', value: '', enabled: true }])
                    }
                  >
                    <Plus size={12} />
                  </Button>
                )}
              </div>

              <div className="min-h-0 flex-1 overflow-auto p-2">
                {reqSubTab === 'headers' ? (
                  <div className="space-y-1.5">
                    {headers.map((h, i) => (
                      <div key={i} className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={h.enabled}
                          onChange={(e) =>
                            setHeaders((prev) =>
                              prev.map((row, idx) =>
                                idx === i ? { ...row, enabled: e.target.checked } : row,
                              ),
                            )
                          }
                        />
                        <input
                          type="text"
                          value={h.key}
                          placeholder={t('api.headerKey')}
                          onChange={(e) =>
                            setHeaders((prev) =>
                              prev.map((row, idx) =>
                                idx === i ? { ...row, key: e.target.value } : row,
                              ),
                            )
                          }
                          className="h-7 w-1/3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono text-[11px]"
                        />
                        <input
                          type="text"
                          value={h.value}
                          placeholder={t('api.headerValue')}
                          onChange={(e) =>
                            setHeaders((prev) =>
                              prev.map((row, idx) =>
                                idx === i ? { ...row, value: e.target.value } : row,
                              ),
                            )
                          }
                          className="h-7 min-w-0 flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono text-[11px]"
                        />
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setHeaders((prev) => prev.filter((_, idx) => idx !== i))}
                        >
                          <Trash2 size={11} />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <CodeEditor value={body} onChange={setBody} language="json" className="h-full" />
                )}
              </div>
            </div>

            {/* Response */}
            <div className="flex min-h-0 flex-col overflow-hidden rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="flex h-8 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2">
                <SegmentedControl
                  value={respSubTab}
                  onChange={setRespSubTab}
                  options={[
                    { value: 'body', label: t('api.response') },
                    { value: 'headers', label: t('api.headers') },
                  ]}
                />
                {resp && (
                  <div className="flex items-center gap-1.5 font-mono text-[11px]">
                    <Badge variant={resp.status < 400 ? 'success' : 'danger'}>
                      {resp.status}
                    </Badge>
                    <span className="text-[var(--text-secondary)]">
                      {resp.elapsedMs.toFixed(0)} ms
                    </span>
                  </div>
                )}
              </div>

              <div className="min-h-0 flex-1 overflow-hidden p-1.5">
                {respSubTab === 'body' ? (
                  <CodeEditor
                    value={resp?.body ?? ''}
                    readOnly
                    language={resp?.isJson ? 'json' : 'plain'}
                    data-testid="api-response-editor"
                  />
                ) : (
                  <div className="h-full overflow-auto p-1.5 font-mono text-[11px]">
                    {resp?.headers.map(([k, v], i) => (
                      <div key={i} className="flex gap-2 border-b border-[var(--border-subtle)] py-1">
                        <span className="w-32 shrink-0 truncate font-medium text-[var(--text-secondary)]">
                          {k}
                        </span>
                        <span className="break-all text-[var(--text-primary)]">{v}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {protoTab === 'ws' && (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={wsUrl}
              onChange={(e) => setWsUrl(e.target.value)}
              className="h-8 min-w-0 flex-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono text-[12px]"
            />
            <Button variant={wsConnected ? 'danger' : 'primary'} size="sm" onClick={toggleWs}>
              {wsConnected ? t('api.ws.disconnect') : t('api.ws.connect')}
            </Button>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={wsMsg}
              onChange={(e) => setWsMsg(e.target.value)}
              className="h-8 min-w-0 flex-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono text-[12px]"
            />
            <Button variant="secondary" size="sm" disabled={!wsConnected} onClick={sendWs}>
              {t('api.ws.send')}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setWsLogs([])}>
              {t('api.ws.clear')}
            </Button>
          </div>

          <div className="min-h-0 flex-1 overflow-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 font-mono text-[11px]">
            {wsLogs.map((log, i) => (
              <div key={i} className="flex gap-2 border-b border-[var(--border-subtle)] py-1">
                <span className="shrink-0 text-[var(--text-tertiary)]">{log.ts}</span>
                <Badge
                  variant={
                    log.dir === 'sent' ? 'accent' : log.dir === 'recv' ? 'success' : 'muted'
                  }
                >
                  {t(`api.ws.dir.${log.dir}` as Parameters<typeof t>[0])}
                </Badge>
                <span className="break-all">{log.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {protoTab === 'history' && (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="flex justify-end">
            <Button
              variant="danger"
              size="xs"
              onClick={() => void clearApiHistory().then(() => setHistory([]))}
            >
              {t('api.history.clear')}
            </Button>
          </div>
          <div className="min-h-0 flex-1 divide-y divide-[var(--border-subtle)] overflow-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {history.length === 0 ? (
              <div className="py-8 text-center text-[12px] text-[var(--text-tertiary)]">
                {t('api.history.empty')}
              </div>
            ) : (
              history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setMethod(item.method);
                    setUrl(item.url);
                    if (item.headers) setHeaders(item.headers);
                    if (item.body) setBody(item.body);
                    setProtoTab('http');
                  }}
                  className="ts-hover-row flex w-full cursor-pointer items-center justify-between gap-2 px-2.5 py-2 text-left text-[12px]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Badge variant="accent">{item.method}</Badge>
                    <span className="truncate font-mono">{item.url}</span>
                  </div>
                  {item.status !== undefined && (
                    <Badge variant={item.status < 400 ? 'success' : 'danger'}>
                      {item.status}
                    </Badge>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
