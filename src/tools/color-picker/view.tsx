import { Camera, Copy, ImagePlus, Pipette, Trash2 } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import { sendMessage } from '@/src/core/messaging/protocol';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { loadDraft, saveDraft } from '@/src/core/storage/db';
import { showPageActionError } from '@/src/core/ui/pageActionToast';
import { Button } from '@/src/core/ui/primitives';
import { extractPaletteFromPixels, hexToRgb, pushColorHistory, rgbToFormats } from './core';

interface EyeDropperResult {
  sRGBHex: string;
}

export default function ColorPickerView({ onStatus }: ToolViewProps) {
  const { t } = useT();
  const [hex, setHex] = useState('#0F766E');
  const [history, setHistory] = useState<string[]>(['#0F766E', '#1C1C1A', '#2DD4BF']);
  const [palette, setPalette] = useState<string[]>([]);
  const [tabImage, setTabImage] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paletteFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void loadDraft('color-picker').then((draft) => {
      if (draft?.content) setHex(draft.content);
      if (Array.isArray(draft?.meta?.history)) {
        setHistory(draft.meta.history as string[]);
      }
    });
  }, []);

  const formats = useMemo(() => {
    const rgb = hexToRgb(hex) ?? [15, 118, 110];
    return rgbToFormats(rgb[0], rgb[1], rgb[2]);
  }, [hex]);

  useEffect(() => {
    onStatus({ kind: 'valid', label: formats.hex, meta: [formats.rgb] });
  }, [formats, onStatus]);

  const recordPick = (pickedHex: string) => {
    const upper = pickedHex.toUpperCase();
    const nextHistory = pushColorHistory(history, upper);
    setHex(upper);
    setHistory(nextHistory);
    void saveDraft('color-picker', upper, { history: nextHistory });
  };

  const pickFromScreen = async () => {
    const EyeDropperCtor = (
      window as unknown as { EyeDropper?: new () => { open: () => Promise<EyeDropperResult> } }
    ).EyeDropper;
    if (!EyeDropperCtor) {
      toast.info(t('pick.eyeDropperUnavailable'));
      return;
    }
    try {
      const ed = new EyeDropperCtor();
      const res = await ed.open();
      recordPick(res.sRGBHex);
      await navigator.clipboard.writeText(res.sRGBHex.toUpperCase());
      toast.success(`${res.sRGBHex.toUpperCase()} ${t('copied')}`);
    } catch {
      // User cancelled
    }
  };

  const captureForMagnifier = async () => {
    try {
      const res = await sendMessage('captureVisibleTab', undefined);
      if (res.ok) {
        setTabImage(res.dataUrl);
      } else {
        showPageActionError(res, t, captureForMagnifier);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const extractPaletteFromImageSrc = (src: string, revokeAfter = false) => {
    const img = new Image();
    img.onload = () => {
      const sampleCanvas = document.createElement('canvas');
      const scale = Math.min(1, 200 / Math.max(img.naturalWidth, img.naturalHeight, 1));
      sampleCanvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      sampleCanvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = sampleCanvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, sampleCanvas.width, sampleCanvas.height);
        const data = ctx.getImageData(0, 0, sampleCanvas.width, sampleCanvas.height).data;
        setPalette(extractPaletteFromPixels(data, 6));
      }
      if (revokeAfter) URL.revokeObjectURL(src);
    };
    img.onerror = () => {
      if (revokeAfter) URL.revokeObjectURL(src);
    };
    img.src = src;
  };

  useEffect(() => {
    if (!tabImage) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const img = new Image();
    img.onload = () => {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0);
      extractPaletteFromImageSrc(tabImage);
    };
    img.src = tabImage;
  }, [tabImage]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height);
    const pixel = ctx.getImageData(x, y, 1, 1).data;
    const picked = rgbToFormats(pixel[0] ?? 0, pixel[1] ?? 0, pixel[2] ?? 0).hex;
    recordPick(picked);
    void navigator.clipboard.writeText(picked);
    toast.success(`${picked} ${t('copied')}`);
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <div className="flex flex-wrap gap-1.5">
        <Button variant="primary" size="sm" onClick={() => void pickFromScreen()}>
          <Pipette size={13} />
          {t('pick.screen')}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => void captureForMagnifier()}>
          <Camera size={13} />
          {t('pick.tabMagnifier')}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => paletteFileRef.current?.click()}>
          <ImagePlus size={13} />
          {t('pick.imagePalette')}
        </Button>
        <input
          ref={paletteFileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              const url = URL.createObjectURL(file);
              extractPaletteFromImageSrc(url, true);
            }
            e.target.value = '';
          }}
        />
      </div>

      <div className="flex items-center gap-3 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
        <div
          className="h-12 w-12 shrink-0 rounded-[6px] border border-[var(--border-subtle)]"
          style={{ backgroundColor: formats.hex }}
        />
        <div className="min-w-0 flex-1 divide-y divide-[var(--border-subtle)]">
          {[formats.hex, formats.rgb, formats.hsl].map((val) => (
            <div key={val} className="flex h-6 items-center justify-between gap-2">
              <span className="truncate font-mono-tabular text-[12px]">{val}</span>
              <Button variant="ghost" size="xs" onClick={() => void copyText(val)}>
                <Copy size={11} />
              </Button>
            </div>
          ))}
        </div>
      </div>

      {palette.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-[12px] font-medium text-[var(--text-secondary)]">
            {t('pick.extractedPalette')}
          </span>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {palette.map((c) => (
              <button
                key={c}
                type="button"
                title={c}
                onClick={() => {
                  recordPick(c);
                  void copyText(c);
                }}
                className="ts-pressable flex cursor-pointer flex-col items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5"
              >
                <span
                  className="h-6 w-full rounded-[4px] border border-[var(--border-subtle)]"
                  style={{ backgroundColor: c }}
                />
                <span className="font-mono text-[10px] text-[var(--text-secondary)]">{c}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {tabImage && (
        <div className="overflow-hidden rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5">
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="max-h-[240px] w-full cursor-crosshair object-contain"
          />
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium text-[var(--text-secondary)]">
            {t('pick.history')}
          </span>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => {
              setHistory([]);
              void saveDraft('color-picker', hex, { history: [] });
            }}
          >
            <Trash2 size={11} />
            {t('pick.clearHistory')}
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {history.map((c) => (
            <button
              key={c}
              type="button"
              title={c}
              onClick={() => {
                setHex(c);
                void copyText(c);
              }}
              className="ts-pressable h-7 w-7 cursor-pointer rounded-[6px] border border-[var(--border-subtle)]"
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
