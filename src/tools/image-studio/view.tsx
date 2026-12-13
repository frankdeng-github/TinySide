import {
  Check,
  Copy,
  Crop,
  Download,
  FlipHorizontal2,
  FlipVertical2,
  ImageDown,
  RotateCcw,
  RotateCw,
  Sparkles,
  Upload,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { Badge, Button, SegmentedControl } from '@/src/core/ui/primitives';
import { SplitPane } from '@/src/core/ui/SplitPane';
import {
  buildIcoFromPngBuffers,
  clampCropRect,
  computeAspectCropRect,
  computeResizeDimensions,
  computeSavings,
  extensionForFormat,
  FAVICON_SIZES,
  formatByteSize,
  ICO_EMBED_SIZES,
  type CropAspect,
  type CropRect,
  type ImageExportFormat,
} from './core';

type StudioTab = 'compress' | 'crop' | 'favicon';

interface LoadedImage {
  name: string;
  mime: string;
  originalBytes: number;
  width: number;
  height: number;
  url: string;
  element: HTMLImageElement;
}

interface EncodedPreview {
  url: string;
  blob: Blob;
  width: number;
  height: number;
  bytes: number;
}

interface GeneratedIcon {
  size: number;
  url: string;
  blob: Blob;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: ImageExportFormat,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas encoding failed'));
      },
      format,
      format === 'image/png' ? undefined : quality,
    );
  });
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function stripExtension(name: string): string {
  return name.replace(/\.[^.]+$/, '') || 'tinyside-image';
}

export default function ImageStudioView({ mode, initialInput, onStatus }: ToolViewProps) {
  const { t } = useT();
  const [tab, setTab] = useState<StudioTab>('compress');
  const [source, setSource] = useState<LoadedImage | null>(null);
  const [dragging, setDragging] = useState(false);

  // Compress & Convert options
  const [format, setFormat] = useState<ImageExportFormat>('image/webp');
  const [quality, setQuality] = useState(82);
  const [maxWidth, setMaxWidth] = useState('');
  const [maxHeight, setMaxHeight] = useState('');
  const [lockAspect, setLockAspect] = useState(true);
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [encoded, setEncoded] = useState<EncodedPreview | null>(null);
  const [encoding, setEncoding] = useState(false);

  // Crop & Transform options
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [cropAspect, setCropAspect] = useState<CropAspect>('free');
  const [cropRect, setCropRect] = useState<CropRect>({ x: 0, y: 0, width: 100, height: 100 });

  // Favicon options
  const [selectedSizes, setSelectedSizes] = useState<number[]>([16, 32, 48, 128, 180, 192]);
  const [iconRadius, setIconRadius] = useState(0);
  const [generatedIcons, setGeneratedIcons] = useState<GeneratedIcon[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const sourceUrlRef = useRef<string | null>(null);
  const encodedUrlRef = useRef<string | null>(null);
  const iconUrlsRef = useRef<string[]>([]);

  const revokeSource = () => {
    if (sourceUrlRef.current?.startsWith('blob:')) {
      URL.revokeObjectURL(sourceUrlRef.current);
    }
    sourceUrlRef.current = null;
  };

  const revokeEncoded = () => {
    if (encodedUrlRef.current) {
      URL.revokeObjectURL(encodedUrlRef.current);
      encodedUrlRef.current = null;
    }
  };

  const revokeIcons = () => {
    for (const u of iconUrlsRef.current) URL.revokeObjectURL(u);
    iconUrlsRef.current = [];
  };

  useEffect(() => {
    return () => {
      revokeSource();
      revokeEncoded();
      revokeIcons();
    };
  }, []);

  const loadFromBlob = useCallback(async (blob: Blob, name: string) => {
    try {
      const url = URL.createObjectURL(blob);
      const element = await loadHtmlImage(url);
      revokeSource();
      sourceUrlRef.current = url;

      const loaded: LoadedImage = {
        name,
        mime: blob.type || 'image/png',
        originalBytes: blob.size,
        width: element.naturalWidth,
        height: element.naturalHeight,
        url,
        element,
      };
      setSource(loaded);
      setRotation(0);
      setFlipH(false);
      setFlipV(false);
      setCropAspect('free');
      setCropRect({ x: 0, y: 0, width: loaded.width, height: loaded.height });
      setMaxWidth('');
      setMaxHeight('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('imgStudio.decodeError'));
    }
  }, [t]);

  useEffect(() => {
    if (!initialInput || !/^data:image\//.test(initialInput.trim())) return;
    void fetch(initialInput.trim())
      .then((res) => res.blob())
      .then((blob) => loadFromBlob(blob, 'pasted-image.png'))
      .catch(() => {
        // ignore invalid initialInput
      });
  }, [initialInput, loadFromBlob]);

  // Global clipboard paste support for images
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void loadFromBlob(file, file.name || 'clipboard-image.png');
            toast.success(t('imgStudio.pasted'));
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadFromBlob, t]);

  const targetDims = useMemo(() => {
    if (!source) return { width: 0, height: 0 };
    const reqW = maxWidth.trim() ? Number(maxWidth) : null;
    const reqH = maxHeight.trim() ? Number(maxHeight) : null;
    return computeResizeDimensions(source.width, source.height, reqW, reqH, lockAspect);
  }, [source, maxWidth, maxHeight, lockAspect]);

  // Re-encode when source or compress settings change
  useEffect(() => {
    if (!source || tab !== 'compress') return;
    let cancelled = false;

    const run = async () => {
      await Promise.resolve();
      if (cancelled) return;
      setEncoding(true);
      const canvas = document.createElement('canvas');
      canvas.width = targetDims.width;
      canvas.height = targetDims.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (format === 'image/jpeg') {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source.element, 0, 0, canvas.width, canvas.height);

      const blob = await canvasToBlob(canvas, format, quality / 100);
      if (cancelled) return;
      const url = URL.createObjectURL(blob);
      revokeEncoded();
      encodedUrlRef.current = url;
      setEncoded({
        url,
        blob,
        width: canvas.width,
        height: canvas.height,
        bytes: blob.size,
      });
    };

    void run()
      .catch((err) => {
        if (!cancelled) toast.error(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (!cancelled) setEncoding(false);
      });

    return () => {
      cancelled = true;
    };
  }, [source, tab, targetDims, format, quality, bgColor]);

  // Generate Favicon PNG previews when in favicon tab
  useEffect(() => {
    if (!source || tab !== 'favicon') return;
    let cancelled = false;

    const run = async () => {
      const list: GeneratedIcon[] = [];
      for (const size of selectedSizes) {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        if (iconRadius > 0) {
          const r = (iconRadius / 100) * (size / 2);
          ctx.beginPath();
          ctx.roundRect(0, 0, size, size, r);
          ctx.clip();
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        // Center-crop square cover
        const side = Math.min(source.width, source.height);
        const sx = Math.floor((source.width - side) / 2);
        const sy = Math.floor((source.height - side) / 2);
        ctx.drawImage(source.element, sx, sy, side, side, 0, 0, size, size);

        const blob = await canvasToBlob(canvas, 'image/png', 1);
        if (cancelled) return;
        list.push({ size, url: URL.createObjectURL(blob), blob });
      }
      if (cancelled) {
        for (const item of list) URL.revokeObjectURL(item.url);
        return;
      }
      revokeIcons();
      iconUrlsRef.current = list.map((item) => item.url);
      setGeneratedIcons(list);
    };

    void run().catch((err) => {
      if (!cancelled) toast.error(err instanceof Error ? err.message : String(err));
    });

    return () => {
      cancelled = true;
    };
  }, [source, tab, selectedSizes, iconRadius]);

  const savings = useMemo(
    () => (source && encoded ? computeSavings(source.originalBytes, encoded.bytes) : null),
    [source, encoded],
  );

  useEffect(() => {
    if (!source) {
      onStatus({ kind: 'idle', label: t('imgStudio.ready') });
      return;
    }
    if (tab === 'compress' && encoded && savings) {
      const sign = savings.isSmaller ? '-' : '+';
      onStatus({
        kind: 'valid',
        label: `${encoded.width} × ${encoded.height} px`,
        meta: [formatByteSize(encoded.bytes), `${sign}${Math.abs(savings.ratioPercent).toFixed(1)}%`],
      });
      return;
    }
    onStatus({
      kind: 'valid',
      label: `${source.width} × ${source.height} px`,
      meta: [formatByteSize(source.originalBytes)],
    });
  }, [source, tab, encoded, savings, onStatus, t]);

  const renderCroppedCanvas = (): HTMLCanvasElement | null => {
    if (!source) return null;
    const normalizedRot = ((rotation % 360) + 360) % 360;
    const swap = normalizedRot === 90 || normalizedRot === 270;
    const rotW = swap ? source.height : source.width;
    const rotH = swap ? source.width : source.height;

    const transCanvas = document.createElement('canvas');
    transCanvas.width = rotW;
    transCanvas.height = rotH;
    const tCtx = transCanvas.getContext('2d');
    if (!tCtx) return null;

    tCtx.translate(rotW / 2, rotH / 2);
    tCtx.rotate((normalizedRot * Math.PI) / 180);
    tCtx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    tCtx.drawImage(source.element, -source.width / 2, -source.height / 2);

    const clamped = clampCropRect(cropRect, rotW, rotH);
    const outCanvas = document.createElement('canvas');
    outCanvas.width = clamped.width;
    outCanvas.height = clamped.height;
    const oCtx = outCanvas.getContext('2d');
    if (!oCtx) return null;
    oCtx.drawImage(
      transCanvas,
      clamped.x,
      clamped.y,
      clamped.width,
      clamped.height,
      0,
      0,
      clamped.width,
      clamped.height,
    );
    return outCanvas;
  };

  const applyCropToWorking = async () => {
    const out = renderCroppedCanvas();
    if (!out || !source) return;
    const blob = await canvasToBlob(out, 'image/png', 1);
    await loadFromBlob(blob, `${stripExtension(source.name)}-edited.png`);
    toast.success(t('imgStudio.cropApplied'));
  };

  const downloadCropped = async () => {
    const out = renderCroppedCanvas();
    if (!out || !source) return;
    const blob = await canvasToBlob(out, format, quality / 100);
    triggerDownload(blob, `${stripExtension(source.name)}-crop.${extensionForFormat(format)}`);
  };

  const downloadIco = async () => {
    if (!source) return;
    const frames: Array<{ size: number; png: Uint8Array }> = [];
    for (const size of ICO_EMBED_SIZES) {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      if (iconRadius > 0) {
        const r = (iconRadius / 100) * (size / 2);
        ctx.beginPath();
        ctx.roundRect(0, 0, size, size, r);
        ctx.clip();
      }
      const side = Math.min(source.width, source.height);
      const sx = Math.floor((source.width - side) / 2);
      const sy = Math.floor((source.height - side) / 2);
      ctx.drawImage(source.element, sx, sy, side, side, 0, 0, size, size);
      const blob = await canvasToBlob(canvas, 'image/png', 1);
      frames.push({ size, png: new Uint8Array(await blob.arrayBuffer()) });
    }
    const icoBytes = buildIcoFromPngBuffers(frames);
    triggerDownload(new Blob([icoBytes.buffer as ArrayBuffer], { type: 'image/x-icon' }), 'favicon.ico');
    toast.success(t('imgStudio.icoDownloaded'));
  };

  const copyEncodedPng = async () => {
    if (!source) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = targetDims.width;
      canvas.height = targetDims.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(source.element, 0, 0, canvas.width, canvas.height);
      const blob = await canvasToBlob(canvas, 'image/png', 1);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      void loadFromBlob(file, file.name);
    }
  };

  const rotatedDims = useMemo(() => {
    if (!source) return { width: 0, height: 0 };
    const norm = ((rotation % 360) + 360) % 360;
    return norm === 90 || norm === 270
      ? { width: source.height, height: source.width }
      : { width: source.width, height: source.height };
  }, [source, rotation]);

  const applyAspectPreset = (aspect: CropAspect) => {
    setCropAspect(aspect);
    if (!source) return;
    setCropRect(computeAspectCropRect(rotatedDims.width, rotatedDims.height, aspect));
  };

  const controlsPane = (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-0.5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center gap-1.5 rounded-[8px] border border-dashed px-3 py-3 text-center ${
          dragging
            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
        }`}
      >
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="xs" onClick={() => fileInputRef.current?.click()}>
            <Upload size={12} />
            {t('imgStudio.upload')}
          </Button>
          {source && (
            <span className="max-w-[180px] truncate text-[11px] text-[var(--text-secondary)]">
              {source.name}
            </span>
          )}
        </div>
        <span className="text-[10.5px] text-[var(--text-tertiary)]">
          {t('imgStudio.dropHint')}
        </span>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/bmp,image/gif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void loadFromBlob(f, f.name);
            e.target.value = '';
          }}
        />
      </div>

      {source && tab === 'compress' && (
        <div className="space-y-2.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-[11.5px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--text-secondary)]">{t('common.format')}</span>
            <SegmentedControl
              value={format}
              onChange={setFormat}
              options={[
                { value: 'image/webp', label: 'WebP' },
                { value: 'image/jpeg', label: 'JPEG' },
                { value: 'image/png', label: 'PNG' },
              ]}
            />
          </div>

          {format !== 'image/png' && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">{t('imgStudio.quality')}</span>
                <span className="font-mono-tabular font-medium">{quality}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>
          )}

          {format === 'image/jpeg' && (
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">{t('imgStudio.bgMatte')}</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="h-5 w-7 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent"
                />
                <span className="font-mono text-[11px]">{bgColor.toUpperCase()}</span>
              </div>
            </div>
          )}

          <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2">
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">{t('imgStudio.resize')}</span>
              <label className="flex cursor-pointer items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={lockAspect}
                  onChange={(e) => setLockAspect(e.target.checked)}
                />
                {t('imgStudio.lockAspect')}
              </label>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="number"
                min={1}
                placeholder={`${t('imgStudio.maxW')} (${source.width})`}
                value={maxWidth}
                onChange={(e) => setMaxWidth(e.target.value)}
                className="h-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono text-[11px]"
              />
              <input
                type="number"
                min={1}
                placeholder={`${t('imgStudio.maxH')} (${source.height})`}
                value={maxHeight}
                onChange={(e) => setMaxHeight(e.target.value)}
                className="h-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono text-[11px]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            <Button
              variant="primary"
              size="sm"
              disabled={!encoded || encoding}
              onClick={() =>
                encoded &&
                triggerDownload(
                  encoded.blob,
                  `${stripExtension(source.name)}.${extensionForFormat(format)}`,
                )
              }
            >
              <Download size={13} />
              {t('imgStudio.download')}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void copyEncodedPng()}>
              <Copy size={13} />
              {t('imgStudio.copyPng')}
            </Button>
          </div>
        </div>
      )}

      {source && tab === 'crop' && (
        <div className="space-y-2.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-[11.5px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="secondary"
              size="xs"
              onClick={() => {
                const next = (rotation - 90 + 360) % 360;
                setRotation(next);
                const swap = next === 90 || next === 270;
                const w = swap ? source.height : source.width;
                const h = swap ? source.width : source.height;
                setCropRect(computeAspectCropRect(w, h, cropAspect));
              }}
            >
              <RotateCcw size={12} />
              -90°
            </Button>
            <Button
              variant="secondary"
              size="xs"
              onClick={() => {
                const next = (rotation + 90) % 360;
                setRotation(next);
                const swap = next === 90 || next === 270;
                const w = swap ? source.height : source.width;
                const h = swap ? source.width : source.height;
                setCropRect(computeAspectCropRect(w, h, cropAspect));
              }}
            >
              <RotateCw size={12} />
              +90°
            </Button>
            <Button
              variant={flipH ? 'primary' : 'secondary'}
              size="xs"
              onClick={() => setFlipH((v) => !v)}
            >
              <FlipHorizontal2 size={12} />
              {t('imgStudio.flipH')}
            </Button>
            <Button
              variant={flipV ? 'primary' : 'secondary'}
              size="xs"
              onClick={() => setFlipV((v) => !v)}
            >
              <FlipVertical2 size={12} />
              {t('imgStudio.flipV')}
            </Button>
          </div>

          <div className="space-y-1">
            <span className="text-[var(--text-secondary)]">{t('imgStudio.aspectRatio')}</span>
            <div className="flex flex-wrap gap-1">
              {(['free', '1:1', '16:9', '4:3', '3:2'] as CropAspect[]).map((a) => (
                <Button
                  key={a}
                  variant={cropAspect === a ? 'primary' : 'ghost'}
                  size="xs"
                  onClick={() => applyAspectPreset(a)}
                >
                  {a === 'free' ? t('imgStudio.aspectFree') : a}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {(['x', 'y', 'width', 'height'] as const).map((field) => (
              <label key={field} className="flex items-center gap-1.5">
                <span className="w-10 text-[11px] uppercase text-[var(--text-tertiary)]">{field}</span>
                <input
                  type="number"
                  min={field === 'width' || field === 'height' ? 1 : 0}
                  value={cropRect[field]}
                  onChange={(e) => {
                    setCropAspect('free');
                    setCropRect((prev) => ({
                      ...prev,
                      [field]: Math.max(0, Number(e.target.value) || 0),
                    }));
                  }}
                  className="h-7 min-w-0 flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono text-[11px]"
                />
              </label>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            <Button variant="primary" size="sm" onClick={() => void applyCropToWorking()}>
              <Check size={13} />
              {t('imgStudio.applyCrop')}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void downloadCropped()}>
              <Download size={13} />
              {t('imgStudio.download')}
            </Button>
          </div>
        </div>
      )}

      {source && tab === 'favicon' && (
        <div className="space-y-2.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-[11.5px]">
          <div className="space-y-1">
            <span className="text-[var(--text-secondary)]">{t('imgStudio.iconSizes')}</span>
            <div className="flex flex-wrap gap-1">
              {FAVICON_SIZES.map((s) => {
                const active = selectedSizes.includes(s);
                return (
                  <Button
                    key={s}
                    variant={active ? 'primary' : 'secondary'}
                    size="xs"
                    onClick={() =>
                      setSelectedSizes((prev) =>
                        prev.includes(s)
                          ? prev.length > 1
                            ? prev.filter((x) => x !== s)
                            : prev
                          : [...prev, s].sort((a, b) => a - b),
                      )
                    }
                  >
                    {s}px
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">{t('imgStudio.cornerRadius')}</span>
              <span className="font-mono-tabular">{iconRadius}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={iconRadius}
              onChange={(e) => setIconRadius(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </div>

          <Button variant="primary" size="sm" onClick={() => void downloadIco()}>
            <Sparkles size={13} />
            {t('imgStudio.downloadIco')}
          </Button>
        </div>
      )}
    </div>
  );

  const previewPane = (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
      {!source ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center text-[var(--text-tertiary)]">
          <ImageDown size={28} strokeWidth={1.4} />
          <p className="text-[12px]">{t('imgStudio.emptyState')}</p>
        </div>
      ) : tab === 'favicon' ? (
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 overflow-y-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:grid-cols-3">
          {generatedIcons.map((icon) => (
            <div
              key={icon.size}
              className="flex flex-col items-center justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5"
            >
              <div className="flex h-16 w-16 items-center justify-center">
                <img
                  src={icon.url}
                  alt={`${icon.size}x${icon.size}`}
                  style={{ width: Math.min(64, icon.size), height: Math.min(64, icon.size) }}
                  className="object-contain"
                />
              </div>
              <div className="flex w-full items-center justify-between text-[11px]">
                <span className="font-mono-tabular">
                  {icon.size}×{icon.size}
                </span>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => triggerDownload(icon.blob, `icon-${icon.size}.png`)}
                >
                  <Download size={11} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2.5 py-1.5 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="text-[var(--text-secondary)]">
                {t('imgStudio.original')}: {source.width}×{source.height} ({formatByteSize(source.originalBytes)})
              </span>
              {tab === 'compress' && encoded && (
                <>
                  <span className="text-[var(--text-tertiary)]">→</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {encoded.width}×{encoded.height} ({formatByteSize(encoded.bytes)})
                  </span>
                </>
              )}
            </div>
            {tab === 'compress' && savings && (
              <Badge variant={savings.isSmaller ? 'success' : 'muted'}>
                {savings.isSmaller
                  ? `-${Math.abs(savings.ratioPercent).toFixed(1)}%`
                  : `+${Math.abs(savings.ratioPercent).toFixed(1)}%`}
              </Badge>
            )}
            {tab === 'crop' && (
              <Badge variant="accent">
                <Crop size={10} className="mr-1" />
                {cropRect.width}×{cropRect.height} ({rotation}°)
              </Badge>
            )}
          </div>

          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
            <img
              src={tab === 'compress' && encoded ? encoded.url : source.url}
              alt={source.name}
              style={
                tab === 'crop'
                  ? {
                      transform: `rotate(${rotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`,
                    }
                  : undefined
              }
              className="max-h-full max-w-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'compress', label: t('imgStudio.tab.compress') },
            { value: 'crop', label: t('imgStudio.tab.crop') },
            { value: 'favicon', label: t('imgStudio.tab.favicon') },
          ]}
        />
      </div>
      <SplitPane mode={mode} left={controlsPane} right={previewPane} defaultRatio={0.42} />
    </div>
  );
}
