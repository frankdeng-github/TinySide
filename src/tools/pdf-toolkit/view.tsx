import {
  ArrowDown,
  ArrowUp,
  Download,
  FileStack,
  ImagePlus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { Badge, Button, SegmentedControl } from '@/src/core/ui/primitives';
import { createWorkerClient } from '@/src/core/workers/rpc';
import {
  parsePageRange,
  type PageNumberFormat,
  type PageNumberPosition,
  type PdfImageInput,
  type PdfOrientation,
  type PdfPageSize,
  type PdfRotation,
} from './core';
import type { PdfToolkitWorkerApi } from './worker';

type PdfTab = 'merge' | 'split' | 'img2pdf' | 'stamp';

interface PdfFileItem {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  bytes: Uint8Array;
}

interface ImageQueueItem {
  id: string;
  name: string;
  size: number;
  previewUrl: string;
  input: PdfImageInput;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function downloadPdf(bytes: Uint8Array, filename: string) {
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Renders any Unicode (including CJK) watermark text into a transparent angled PNG
 * so pdf-lib can stamp it 100% offline without bundling multi-MB CJK fonts.
 */
async function renderWatermarkPng(text: string, colorHex: string, angleDeg: number): Promise<Uint8Array> {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 500;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((-angleDeg * Math.PI) / 180);
  ctx.fillStyle = colorHex;
  ctx.font = '600 54px Inter, "Noto Sans SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0, 820);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Watermark render failed'))), 'image/png');
  });
  return new Uint8Array(await blob.arrayBuffer());
}

async function normalizeImageFile(file: File): Promise<PdfImageInput> {
  if (file.type === 'image/png' || file.type === 'image/jpeg') {
    return {
      bytes: new Uint8Array(await file.arrayBuffer()),
      mime: file.type,
    };
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Failed to decode ${file.name}`));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0);
    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG conversion failed'))), 'image/png');
    });
    return { bytes: new Uint8Array(await pngBlob.arrayBuffer()), mime: 'image/png' };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function PdfToolkitView({ mode, onStatus }: ToolViewProps) {
  const { t } = useT();
  const [tab, setTab] = useState<PdfTab>('merge');
  const [busy, setBusy] = useState(false);

  // Merge state
  const [mergeList, setMergeList] = useState<PdfFileItem[]>([]);

  // Split & Rotate state
  const [splitFile, setSplitFile] = useState<PdfFileItem | null>(null);
  const [pageRange, setPageRange] = useState('');
  const [rotateDelta, setRotateDelta] = useState<PdfRotation>(0);

  // Images -> PDF state
  const [imageList, setImageList] = useState<ImageQueueItem[]>([]);
  const [pageSize, setPageSize] = useState<PdfPageSize>('a4');
  const [orientation, setOrientation] = useState<PdfOrientation>('auto');
  const [marginPt, setMarginPt] = useState(24);

  // Watermark & Page Numbers state
  const [stampFile, setStampFile] = useState<PdfFileItem | null>(null);
  const [watermarkText, setWatermarkText] = useState('');
  const [watermarkColor, setWatermarkColor] = useState('#64748B');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.22);
  const [watermarkScale, setWatermarkScale] = useState(1);
  const [watermarkAngle, setWatermarkAngle] = useState(35);
  const [addPageNumbers, setAddPageNumbers] = useState(true);
  const [pageNumberPos, setPageNumberPos] = useState<PageNumberPosition>('bottom-center');
  const [pageNumberFmt, setPageNumberFmt] = useState<PageNumberFormat>('n-of-total');

  const mergeInputRef = useRef<HTMLInputElement>(null);
  const splitInputRef = useRef<HTMLInputElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const stampInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<ReturnType<typeof createWorkerClient<PdfToolkitWorkerApi>> | null>(null);
  const imageUrlsRef = useRef<string[]>([]);

  const getWorker = () => {
    if (!workerRef.current) {
      workerRef.current = createWorkerClient<PdfToolkitWorkerApi>(
        () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { timeoutMs: 30_000 },
      );
    }
    return workerRef.current;
  };

  useEffect(() => {
    const trackedUrls = imageUrlsRef.current;
    return () => {
      workerRef.current?.dispose();
      workerRef.current = null;
      for (const u of trackedUrls) URL.revokeObjectURL(u);
    };
  }, []);

  useEffect(() => {
    if (busy) {
      onStatus({ kind: 'info', label: t('pdf.processing'), badge: 'Worker' });
      return;
    }
    if (tab === 'merge') {
      const totalPages = mergeList.reduce((acc, f) => acc + f.pageCount, 0);
      onStatus({
        kind: mergeList.length > 0 ? 'valid' : 'idle',
        label:
          mergeList.length > 0
            ? `${mergeList.length} ${t('pdf.files')} · ${totalPages} ${t('pdf.pages')}`
            : t('pdf.readyLocal'),
        badge: '100% Local',
      });
      return;
    }
    if (tab === 'split') {
      onStatus({
        kind: splitFile ? 'valid' : 'idle',
        label: splitFile ? `${splitFile.name} (${splitFile.pageCount} ${t('pdf.pages')})` : t('pdf.readyLocal'),
        badge: '100% Local',
      });
      return;
    }
    if (tab === 'img2pdf') {
      onStatus({
        kind: imageList.length > 0 ? 'valid' : 'idle',
        label:
          imageList.length > 0
            ? `${imageList.length} ${t('pdf.images')}`
            : t('pdf.readyLocal'),
        badge: '100% Local',
      });
      return;
    }
    onStatus({
      kind: stampFile ? 'valid' : 'idle',
      label: stampFile ? `${stampFile.name} (${stampFile.pageCount} ${t('pdf.pages')})` : t('pdf.readyLocal'),
      badge: '100% Local',
    });
  }, [tab, busy, mergeList, splitFile, imageList, stampFile, onStatus, t]);

  const loadPdfFile = async (file: File): Promise<PdfFileItem> => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const info = await getWorker().call('inspectPdf', [bytes]);
    return {
      id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      size: file.size,
      pageCount: info.pageCount,
      bytes,
    };
  };

  const handleAddMergeFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const added: PdfFileItem[] = [];
      for (const file of Array.from(files)) {
        added.push(await loadPdfFile(file));
      }
      setMergeList((prev) => [...prev, ...added]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('pdf.loadError'));
    } finally {
      setBusy(false);
    }
  };

  const handleMergeExport = async () => {
    if (mergeList.length < 2) {
      toast.info(t('pdf.needTwoFiles'));
      return;
    }
    setBusy(true);
    try {
      const res = await getWorker().call('mergePdfs', [mergeList.map((f) => f.bytes)]);
      downloadPdf(res.bytes, `tinyside-merged-${res.pageCount}p.pdf`);
      toast.success(t('pdf.exported'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSplitExport = async () => {
    if (!splitFile) return;
    const validation = parsePageRange(pageRange, splitFile.pageCount);
    if (!validation.ok) {
      toast.error(validation.error);
      return;
    }
    setBusy(true);
    try {
      const res = await getWorker().call('splitAndRotatePdf', [
        splitFile.bytes,
        pageRange,
        rotateDelta,
      ]);
      const base = splitFile.name.replace(/\.pdf$/i, '');
      downloadPdf(res.bytes, `${base}-${res.pageCount}p.pdf`);
      toast.success(t('pdf.exported'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAddImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const next: ImageQueueItem[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const input = await normalizeImageFile(file);
        const previewUrl = URL.createObjectURL(file);
        imageUrlsRef.current.push(previewUrl);
        next.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          size: file.size,
          previewUrl,
          input,
        });
      }
      setImageList((prev) => [...prev, ...next]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleImagesExport = async () => {
    if (imageList.length === 0) return;
    setBusy(true);
    try {
      const res = await getWorker().call('imagesToPdf', [
        imageList.map((i) => i.input),
        { pageSize, marginPt, orientation },
      ]);
      downloadPdf(res.bytes, `tinyside-images-${res.pageCount}p.pdf`);
      toast.success(t('pdf.exported'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleStampExport = async () => {
    if (!stampFile) return;
    if (!watermarkText.trim() && !addPageNumbers) {
      toast.info(t('pdf.needStampOption'));
      return;
    }
    setBusy(true);
    try {
      const watermarkPng = watermarkText.trim()
        ? await renderWatermarkPng(watermarkText.trim(), watermarkColor, watermarkAngle)
        : undefined;
      const res = await getWorker().call('stampPdf', [
        stampFile.bytes,
        {
          watermarkPng,
          watermarkOpacity,
          watermarkScale,
          addPageNumbers,
          pageNumberPosition: pageNumberPos,
          pageNumberFormat: pageNumberFmt,
        },
      ]);
      const base = stampFile.name.replace(/\.pdf$/i, '');
      downloadPdf(res.bytes, `${base}-stamped.pdf`);
      toast.success(t('pdf.exported'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const moveItem = <T,>(list: T[], idx: number, dir: -1 | 1): T[] => {
    const target = idx + dir;
    if (target < 0 || target >= list.length) return list;
    const copy = [...list];
    const tmp = copy[idx]!;
    copy[idx] = copy[target]!;
    copy[target] = tmp;
    return copy;
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'merge', label: t('pdf.tab.merge') },
            { value: 'split', label: t('pdf.tab.split') },
            { value: 'img2pdf', label: t('pdf.tab.img2pdf') },
            { value: 'stamp', label: t('pdf.tab.stamp') },
          ]}
        />
        <Badge variant="success">{t('pdf.localBadge')}</Badge>
      </div>

      {tab === 'merge' && (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => mergeInputRef.current?.click()}
              >
                <Upload size={13} />
                {t('pdf.addPdfs')}
              </Button>
              {mergeList.length > 0 && (
                <Button variant="ghost" size="xs" onClick={() => setMergeList([])}>
                  {t('json.action.clear')}
                </Button>
              )}
              <input
                ref={mergeInputRef}
                type="file"
                multiple
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  void handleAddMergeFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>
            <Button
              variant="primary"
              size="sm"
              disabled={busy || mergeList.length < 2}
              onClick={() => void handleMergeExport()}
            >
              <Download size={13} />
              {t('pdf.mergeExport')}
            </Button>
          </div>

          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
            {mergeList.length === 0 ? (
              <div className="flex h-full min-h-[140px] flex-col items-center justify-center gap-1.5 text-[12px] text-[var(--text-tertiary)]">
                <FileStack size={24} strokeWidth={1.4} />
                <span>{t('pdf.mergeHint')}</span>
              </div>
            ) : (
              mergeList.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[12px]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{item.name}</div>
                    <div className="text-[10.5px] text-[var(--text-tertiary)]">
                      {item.pageCount} {t('pdf.pages')} · {formatBytes(item.size)}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <Button
                      variant="ghost"
                      size="xs"
                      disabled={idx === 0}
                      onClick={() => setMergeList((l) => moveItem(l, idx, -1))}
                    >
                      <ArrowUp size={11} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      disabled={idx === mergeList.length - 1}
                      onClick={() => setMergeList((l) => moveItem(l, idx, 1))}
                    >
                      <ArrowDown size={11} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => setMergeList((l) => l.filter((x) => x.id !== item.id))}
                    >
                      <Trash2 size={11} />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'split' && (
        <div className="space-y-2.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-[12px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => splitInputRef.current?.click()}
            >
              <Upload size={13} />
              {t('pdf.selectPdf')}
            </Button>
            {splitFile && (
              <span className="truncate text-[11.5px] text-[var(--text-secondary)]">
                {splitFile.name} · <strong>{splitFile.pageCount}</strong> {t('pdf.pages')} (
                {formatBytes(splitFile.size)})
              </span>
            )}
            <input
              ref={splitInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setBusy(true);
                  void loadPdfFile(f)
                    .then((item) => {
                      setSplitFile(item);
                      setPageRange(`1-${item.pageCount}`);
                    })
                    .catch((err) => toast.error(err instanceof Error ? err.message : t('pdf.loadError')))
                    .finally(() => setBusy(false));
                }
                e.target.value = '';
              }}
            />
          </div>

          <div className={mode === 'workspace' ? 'grid grid-cols-2 gap-3' : 'space-y-2.5'}>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                {t('pdf.pageRange')}
              </label>
              <input
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder="1-3, 5, 8-10"
                className="h-8 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono text-[12px]"
              />
              <p className="text-[10.5px] text-[var(--text-tertiary)]">{t('pdf.pageRangeHint')}</p>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                {t('pdf.rotate')}
              </label>
              <div>
                <SegmentedControl
                  value={String(rotateDelta)}
                  onChange={(v) => setRotateDelta(Number(v) as PdfRotation)}
                  options={[
                    { value: '0', label: '0°' },
                    { value: '90', label: '90°' },
                    { value: '180', label: '180°' },
                    { value: '270', label: '270°' },
                  ]}
                />
              </div>
            </div>
          </div>

          <Button
            variant="primary"
            size="sm"
            disabled={busy || !splitFile}
            onClick={() => void handleSplitExport()}
          >
            <Download size={13} />
            {t('pdf.splitExport')}
          </Button>
        </div>
      )}

      {tab === 'img2pdf' && (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="space-y-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-[11.5px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => imgInputRef.current?.click()}
                >
                  <ImagePlus size={13} />
                  {t('pdf.addImages')}
                </Button>
                {imageList.length > 0 && (
                  <Button variant="ghost" size="xs" onClick={() => setImageList([])}>
                    {t('json.action.clear')}
                  </Button>
                )}
              </div>
              <Button
                variant="primary"
                size="sm"
                disabled={busy || imageList.length === 0}
                onClick={() => void handleImagesExport()}
              >
                <Download size={13} />
                {t('pdf.exportPdf')}
              </Button>
              <input
                ref={imgInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/bmp,image/gif"
                className="hidden"
                onChange={(e) => {
                  void handleAddImages(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-2">
              <SegmentedControl
                value={pageSize}
                onChange={setPageSize}
                options={[
                  { value: 'a4', label: 'A4' },
                  { value: 'letter', label: 'Letter' },
                  { value: 'fit', label: t('pdf.sizeFit') },
                ]}
              />
              {pageSize !== 'fit' && (
                <SegmentedControl
                  value={orientation}
                  onChange={setOrientation}
                  options={[
                    { value: 'auto', label: t('pdf.orientAuto') },
                    { value: 'portrait', label: t('pdf.orientPortrait') },
                    { value: 'landscape', label: t('pdf.orientLandscape') },
                  ]}
                />
              )}
              <label className="flex items-center gap-1 text-[var(--text-secondary)]">
                {t('pdf.margin')}
                <select
                  value={marginPt}
                  onChange={(e) => setMarginPt(Number(e.target.value))}
                  className="h-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5"
                >
                  <option value={0}>0 pt</option>
                  <option value={16}>16 pt</option>
                  <option value={24}>24 pt</option>
                  <option value={48}>48 pt</option>
                </select>
              </label>
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
            {imageList.length === 0 ? (
              <div className="flex h-full min-h-[120px] items-center justify-center text-[12px] text-[var(--text-tertiary)]">
                {t('pdf.imgHint')}
              </div>
            ) : (
              imageList.map((img, idx) => (
                <div
                  key={img.id}
                  className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 text-[12px]"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <img
                      src={img.previewUrl}
                      alt={img.name}
                      className="h-8 w-8 shrink-0 rounded border border-[var(--border-subtle)] object-cover"
                    />
                    <div className="min-w-0">
                      <div className="truncate font-medium">{img.name}</div>
                      <div className="text-[10.5px] text-[var(--text-tertiary)]">
                        {formatBytes(img.size)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <Button
                      variant="ghost"
                      size="xs"
                      disabled={idx === 0}
                      onClick={() => setImageList((l) => moveItem(l, idx, -1))}
                    >
                      <ArrowUp size={11} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      disabled={idx === imageList.length - 1}
                      onClick={() => setImageList((l) => moveItem(l, idx, 1))}
                    >
                      <ArrowDown size={11} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => setImageList((l) => l.filter((x) => x.id !== img.id))}
                    >
                      <Trash2 size={11} />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'stamp' && (
        <div className="space-y-2.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-[12px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => stampInputRef.current?.click()}
            >
              <Upload size={13} />
              {t('pdf.selectPdf')}
            </Button>
            {stampFile && (
              <span className="truncate text-[11.5px] text-[var(--text-secondary)]">
                {stampFile.name} · <strong>{stampFile.pageCount}</strong> {t('pdf.pages')}
              </span>
            )}
            <input
              ref={stampInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setBusy(true);
                  void loadPdfFile(f)
                    .then(setStampFile)
                    .catch((err) => toast.error(err instanceof Error ? err.message : t('pdf.loadError')))
                    .finally(() => setBusy(false));
                }
                e.target.value = '';
              }}
            />
          </div>

          <div className={mode === 'workspace' ? 'grid grid-cols-2 gap-3' : 'space-y-2.5'}>
            <div className="space-y-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
              <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                {t('pdf.watermark')}
              </div>
              <input
                type="text"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder={t('pdf.watermarkPlaceholder')}
                className="h-7 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
              />
              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                <label className="flex items-center gap-1.5">
                  <span>{t('pdf.color')}</span>
                  <input
                    type="color"
                    value={watermarkColor}
                    onChange={(e) => setWatermarkColor(e.target.value)}
                    className="h-5 w-6 cursor-pointer rounded border border-[var(--border-subtle)]"
                  />
                </label>
                <label className="flex items-center gap-1">
                  <span>{t('pdf.opacity')}</span>
                  <input
                    type="range"
                    min={0.08}
                    max={0.8}
                    step={0.02}
                    value={watermarkOpacity}
                    onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                    className="w-20 accent-[var(--accent)]"
                  />
                  <span className="font-mono-tabular">{Math.round(watermarkOpacity * 100)}%</span>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                <label className="flex items-center gap-1">
                  <span>{t('pdf.angle')}</span>
                  <input
                    type="number"
                    min={-90}
                    max={90}
                    value={watermarkAngle}
                    onChange={(e) => setWatermarkAngle(Number(e.target.value) || 0)}
                    className="h-6 w-14 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 font-mono"
                  />
                  °
                </label>
                <label className="flex items-center gap-1">
                  <span>{t('svg.scale')}</span>
                  <input
                    type="range"
                    min={0.5}
                    max={1.4}
                    step={0.1}
                    value={watermarkScale}
                    onChange={(e) => setWatermarkScale(Number(e.target.value))}
                    className="w-20 accent-[var(--accent)]"
                  />
                  <span className="font-mono-tabular">{watermarkScale.toFixed(1)}x</span>
                </label>
              </div>
            </div>

            <div className="space-y-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
              <label className="flex cursor-pointer items-center gap-1.5 text-[11.5px] font-medium">
                <input
                  type="checkbox"
                  checked={addPageNumbers}
                  onChange={(e) => setAddPageNumbers(e.target.checked)}
                />
                {t('pdf.addPageNumbers')}
              </label>
              {addPageNumbers && (
                <div className="space-y-2 pt-1">
                  <SegmentedControl
                    value={pageNumberPos}
                    onChange={setPageNumberPos}
                    options={[
                      { value: 'bottom-left', label: t('pdf.posLeft') },
                      { value: 'bottom-center', label: t('pdf.posCenter') },
                      { value: 'bottom-right', label: t('pdf.posRight') },
                    ]}
                  />
                  <SegmentedControl
                    value={pageNumberFmt}
                    onChange={setPageNumberFmt}
                    options={[
                      { value: 'n-of-total', label: '1 / N' },
                      { value: 'n', label: '1, 2, 3' },
                    ]}
                  />
                </div>
              )}
            </div>
          </div>

          <Button
            variant="primary"
            size="sm"
            disabled={busy || !stampFile}
            onClick={() => void handleStampExport()}
          >
            <Download size={13} />
            {t('pdf.stampExport')}
          </Button>
        </div>
      )}
    </div>
  );
}
