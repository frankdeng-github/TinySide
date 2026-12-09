import { Camera, Download, ImagePlus, ScrollText, Trash2, Undo2 } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import { sendMessage } from '@/src/core/messaging/protocol';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { showPageActionError } from '@/src/core/ui/pageActionToast';
import { Button } from '@/src/core/ui/primitives';
import type { AnnotationKind, AnnotationShape } from './core';

const COLORS = ['#B42318', '#0F766E', '#2563EB', '#EAB308'] as const;

export default function PageCaptureView({ onStatus }: ToolViewProps) {
  const { t } = useT();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [tool, setTool] = useState<AnnotationKind>('rect');
  const [color, setColor] = useState<string>('#B42318');
  const [shapes, setShapes] = useState<AnnotationShape[]>([]);
  const [format, setFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
  const [busy, setBusy] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const drawingRef = useRef<AnnotationShape | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = img.naturalWidth || 800;
    canvas.height = img.naturalHeight || 600;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);

    const all = drawingRef.current ? [...shapes, drawingRef.current] : shapes;
    for (const s of all) {
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = Math.max(2, Math.round(canvas.width / 350));

      if (s.kind === 'rect') {
        ctx.strokeRect(s.x1, s.y1, s.x2 - s.x1, s.y2 - s.y1);
      } else if (s.kind === 'highlight') {
        ctx.globalAlpha = 0.28;
        ctx.fillRect(s.x1, s.y1, s.x2 - s.x1, s.y2 - s.y1);
      } else if (s.kind === 'arrow') {
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();
        const angle = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
        const head = ctx.lineWidth * 4;
        ctx.beginPath();
        ctx.moveTo(s.x2, s.y2);
        ctx.lineTo(s.x2 - head * Math.cos(angle - Math.PI / 6), s.y2 - head * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(s.x2 - head * Math.cos(angle + Math.PI / 6), s.y2 - head * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }, [shapes]);

  useEffect(() => {
    if (!imageUrl) {
      onStatus({ kind: 'idle', label: t('json.status.idle') });
      return;
    }
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      redraw();
      onStatus({
        kind: 'valid',
        label: `${img.naturalWidth} × ${img.naturalHeight}`,
        meta: [`${shapes.length} ${t('cap.annotations')}`],
      });
    };
    img.src = imageUrl;
  }, [imageUrl, redraw, shapes.length, onStatus, t]);

  useEffect(() => {
    redraw();
  }, [shapes, redraw]);

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'none' || !imageUrl) return;
    const { x, y } = toCanvasCoords(e);
    drawingRef.current = { kind: tool, color, x1: x, y1: y, x2: x, y2: y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const { x, y } = toCanvasCoords(e);
    drawingRef.current.x2 = x;
    drawingRef.current.y2 = y;
    redraw();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    const finished = drawingRef.current;
    drawingRef.current = null;
    if (Math.abs(finished.x2 - finished.x1) > 3 || Math.abs(finished.y2 - finished.y1) > 3) {
      setShapes((prev) => [...prev, finished]);
    }
  };

  const captureVisible = async () => {
    setBusy(true);
    try {
      const res = await sendMessage('captureVisibleTab', undefined);
      if (res.ok) {
        setShapes([]);
        setImageUrl(res.dataUrl);
      } else {
        showPageActionError(res, t, captureVisible);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const captureFull = async () => {
    setBusy(true);
    try {
      const res = await sendMessage('captureFullPage', undefined);
      if (res.ok) {
        setShapes([]);
        setImageUrl(res.dataUrl);
      } else {
        showPageActionError(res, t, captureFull);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const file = Array.from(e.clipboardData.files).find((f) => f.type.startsWith('image/'));
    if (file) {
      setShapes([]);
      setImageUrl(URL.createObjectURL(file));
    }
  };

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ext = format.split('/')[1] ?? 'png';
    const a = document.createElement('a');
    a.href = canvas.toDataURL(format, 0.92);
    a.download = `tinyside-capture.${ext}`;
    a.click();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2" onPaste={handlePaste}>
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1">
        <div className="flex flex-wrap items-center gap-1">
          <Button variant="primary" size="xs" disabled={busy} onClick={() => void captureVisible()}>
            <Camera size={12} />
            {t('cap.visible')}
          </Button>
          <Button variant="secondary" size="xs" disabled={busy} onClick={() => void captureFull()}>
            <ScrollText size={12} />
            {t('cap.fullPage')}
          </Button>
          <Button variant="ghost" size="xs" onClick={() => fileInputRef.current?.click()}>
            <ImagePlus size={12} />
            {t('cap.openImage')}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setShapes([]);
                setImageUrl(URL.createObjectURL(f));
              }
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(['none', 'rect', 'arrow', 'highlight'] as AnnotationKind[]).map((k) => (
            <Button
              key={k}
              variant={tool === k ? 'primary' : 'ghost'}
              size="xs"
              onClick={() => setTool(k)}
            >
              {t(`cap.tool.${k}` as Parameters<typeof t>[0])}
            </Button>
          ))}
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              onClick={() => setColor(c)}
              className="h-4 w-4 cursor-pointer rounded-full border border-[var(--border-subtle)]"
              style={{
                backgroundColor: c,
                outline: color === c ? '2px solid var(--accent)' : 'none',
                outlineOffset: '1px',
              }}
            />
          ))}
          <Button
            variant="ghost"
            size="xs"
            disabled={shapes.length === 0}
            onClick={() => setShapes((s) => s.slice(0, -1))}
            title={t('cap.undo')}
          >
            <Undo2 size={12} />
          </Button>
          <Button
            variant="ghost"
            size="xs"
            disabled={shapes.length === 0}
            onClick={() => setShapes([])}
            title={t('cap.clear')}
          >
            <Trash2 size={12} />
          </Button>
          <select
            aria-label={t('common.format')}
            value={format}
            onChange={(e) => setFormat(e.target.value as typeof format)}
            className="h-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 text-[11px]"
          >
            <option value="image/png">PNG</option>
            <option value="image/jpeg">JPEG</option>
            <option value="image/webp">WebP</option>
          </select>
          <Button variant="secondary" size="xs" disabled={!imageUrl} onClick={download} title={t('json.action.download')}>
            <Download size={12} />
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
        {imageUrl ? (
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="max-h-full max-w-full cursor-crosshair object-contain"
          />
        ) : (
          <div className="text-center text-[12px] text-[var(--text-tertiary)]">{t('cap.empty')}</div>
        )}
      </div>
    </div>
  );
}
