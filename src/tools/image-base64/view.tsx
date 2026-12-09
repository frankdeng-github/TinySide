import { Copy, Download, ImagePlus, Trash2 } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { Badge, Button } from '@/src/core/ui/primitives';
import { SplitPane } from '@/src/core/ui/SplitPane';
import {
  buildCssSnippet,
  buildDataUri,
  buildHtmlImgSnippet,
  parseImageDataUri,
} from './core';

const SAMPLE_1X1_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

export default function ImageBase64View({
  mode,
  initialInput,
  onStatus,
  onInputChange,
}: ToolViewProps) {
  const { t } = useT();
  const [text, setText] = useState(initialInput ?? SAMPLE_1X1_PNG);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => parseImageDataUri(text), [text]);
  const dataUri = useMemo(
    () => (parsed ? buildDataUri(parsed.base64, parsed.mime) : null),
    [parsed],
  );

  useEffect(() => {
    onInputChange?.(text);
    if (parsed) {
      onStatus({
        kind: 'valid',
        label: parsed.mime,
        meta: [
          `${parsed.rawBytes} B`,
          ...(dims ? [`${dims.w} × ${dims.h}`] : []),
        ],
      });
    } else if (text.trim()) {
      onStatus({ kind: 'error', label: t('img64.invalid') });
    } else {
      onStatus({ kind: 'idle', label: t('json.status.idle') });
    }
  }, [text, parsed, dims, onStatus, onInputChange, t]);

  const loadFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setText(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const file = Array.from(e.clipboardData.files).find((f) => f.type.startsWith('image/'));
    if (file) {
      e.preventDefault();
      loadFile(file);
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

  const downloadImage = () => {
    if (!dataUri || !parsed) return;
    const ext = parsed.mime.split('/')[1]?.replace('+xml', '') ?? 'png';
    const a = document.createElement('a');
    a.href = dataUri;
    a.download = `tinyside-image.${ext}`;
    a.click();
  };

  const leftPane = (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="flex items-center justify-between gap-1">
        <Button variant="secondary" size="xs" onClick={() => fileInputRef.current?.click()}>
          <ImagePlus size={12} />
          {t('img64.dropImage')}
        </Button>
        <Button variant="ghost" size="xs" onClick={() => setText('')} title={t('json.action.clear')}>
          <Trash2 size={12} />
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) loadFile(f);
          }}
        />
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        data-testid="img64-input"
        placeholder="data:image/png;base64,..."
        className="min-h-0 flex-1 resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 font-mono text-[11px] focus:outline-none"
      />
    </div>
  );

  const rightPane = (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <div className="flex items-center gap-1">
          {parsed && <Badge variant="accent">{parsed.mime}</Badge>}
          {dims && (
            <span className="font-mono text-[11px] text-[var(--text-secondary)]">
              {dims.w}×{dims.h}
            </span>
          )}
        </div>
        {dataUri && (
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="xs" onClick={() => void copyText(dataUri)}>
              <Copy size={11} />
              {t('img64.copyUri')}
            </Button>
            <Button variant="ghost" size="xs" onClick={() => void copyText(buildCssSnippet(dataUri))}>
              {t('img64.copyCss')}
            </Button>
            <Button variant="ghost" size="xs" onClick={() => void copyText(buildHtmlImgSnippet(dataUri))}>
              {t('img64.copyHtml')}
            </Button>
            <Button variant="ghost" size="xs" onClick={downloadImage} title={t('json.action.download')}>
              <Download size={11} />
            </Button>
          </div>
        )}
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
        {dataUri ? (
          <img
            src={dataUri}
            alt="Preview"
            data-testid="img64-preview"
            onLoad={(e) =>
              setDims({
                w: e.currentTarget.naturalWidth,
                h: e.currentTarget.naturalHeight,
              })
            }
            className="max-h-full max-w-full object-contain"
          />
        ) : (
          <span className="text-[12px] text-[var(--text-tertiary)]">{t('img64.dropImage')}</span>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col" onPaste={handlePaste}>
      <SplitPane mode={mode} left={leftPane} right={rightPane} />
    </div>
  );
}
