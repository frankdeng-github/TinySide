import { Download, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { Button } from '@/src/core/ui/primitives';
import { SplitPane } from '@/src/core/ui/SplitPane';
import { computeExportDimensions, extractSvgDimensions, sanitizeSvg } from './core';

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128" fill="none">
  <rect x="4" y="4" width="120" height="120" rx="28" fill="#0F766E"/>
  <rect x="26" y="26" width="76" height="76" rx="14" stroke="#FAFAF9" stroke-width="7"/>
  <line x1="74" y1="26" x2="74" y2="102" stroke="#FAFAF9" stroke-width="7"/>
</svg>`;

export default function SvgConverterView({
  mode,
  initialInput,
  onStatus,
  onInputChange,
}: ToolViewProps) {
  const { t } = useT();
  const [svgInput, setSvgInput] = useState(initialInput ?? SAMPLE_SVG);
  const [format, setFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
  const [scale, setScale] = useState(2);
  const [bgMode, setBgMode] = useState<'transparent' | 'white'>('transparent');
  const fileRef = useRef<HTMLInputElement>(null);

  const sanitized = useMemo(() => sanitizeSvg(svgInput), [svgInput]);
  const baseDims = useMemo(() => extractSvgDimensions(sanitized), [sanitized]);
  const outDims = useMemo(
    () => computeExportDimensions(baseDims.width, baseDims.height, scale),
    [baseDims, scale],
  );

  const blobUrl = useMemo(() => {
    if (!sanitized.trim()) return null;
    const blob = new Blob([sanitized], { type: 'image/svg+xml;charset=utf-8' });
    return URL.createObjectURL(blob);
  }, [sanitized]);

  useEffect(() => {
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [blobUrl]);

  useEffect(() => {
    onInputChange?.(svgInput);
    onStatus({
      kind: sanitized.trim() ? 'valid' : 'idle',
      label: `${outDims.width} × ${outDims.height} px`,
      meta: [`${scale}x`],
    });
  }, [svgInput, sanitized, outDims, scale, onStatus, onInputChange]);

  const exportImage = async () => {
    if (!blobUrl) return;
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to render SVG'));
      el.src = blobUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = outDims.width;
    canvas.height = outDims.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (bgMode === 'white' || format === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const ext = format.split('/')[1] ?? 'png';
    const a = document.createElement('a');
    a.href = canvas.toDataURL(format, 0.92);
    a.download = `tinyside-svg.${ext}`;
    a.click();
  };

  const leftPane = (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <Button variant="secondary" size="xs" onClick={() => fileRef.current?.click()}>
          <Upload size={12} />
          {t('svg.upload')}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".svg,image/svg+xml"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void f.text().then(setSvgInput);
          }}
        />
      </div>
      <textarea
        value={svgInput}
        onChange={(e) => setSvgInput(e.target.value)}
        data-testid="svg-input"
        className="min-h-0 flex-1 resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 font-mono text-[11px] focus:outline-none"
      />
    </div>
  );

  const rightPane = (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1 text-[11px]">
        <div className="flex items-center gap-1.5">
          <select
            aria-label={t('common.format')}
            value={format}
            onChange={(e) => setFormat(e.target.value as typeof format)}
            className="h-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5"
          >
            <option value="image/png">PNG</option>
            <option value="image/jpeg">JPEG</option>
            <option value="image/webp">WebP</option>
          </select>
          <select
            aria-label={t('svg.scale')}
            value={scale}
            onChange={(e) => setScale(Number(e.target.value))}
            className="h-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5"
          >
            {[1, 2, 3, 4].map((s) => (
              <option key={s} value={s}>
                {s}x
              </option>
            ))}
          </select>
          <select
            aria-label={t('svg.bg')}
            value={bgMode}
            onChange={(e) => setBgMode(e.target.value as typeof bgMode)}
            className="h-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5"
          >
            <option value="transparent">{t('svg.bgTransparent')}</option>
            <option value="white">{t('svg.bgWhite')}</option>
          </select>
        </div>

        <Button variant="primary" size="xs" disabled={!blobUrl} onClick={() => void exportImage()}>
          <Download size={12} />
          {t('svg.export')}
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        {blobUrl && (
          <img
            src={blobUrl}
            alt="SVG preview"
            data-testid="svg-preview"
            className="max-h-full max-w-full object-contain"
          />
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SplitPane mode={mode} left={leftPane} right={rightPane} />
    </div>
  );
}
