import JsBarcode from 'jsbarcode';
import { Copy, Download, ExternalLink, ImagePlus } from 'lucide-react';
import QRCode from 'qrcode';
import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { Button, SegmentedControl } from '@/src/core/ui/primitives';
import { decodeQrFromImageData, validateBarcodeInput, type BarcodeFormat } from './core';

export default function QrcodeBarcodeView({ onStatus }: ToolViewProps) {
  const { t } = useT();
  const [tab, setTab] = useState<'generate' | 'decode' | 'barcode'>('generate');

  // QR Generate
  const [qrText, setQrText] = useState('https://github.com/frankdeng-github/TinySide');
  const [ecc, setEcc] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [fgColor, setFgColor] = useState('#1C1C1A');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);

  // QR Decode
  const [decodedText, setDecodedText] = useState<string | null>(null);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const decodeFileRef = useRef<HTMLInputElement>(null);

  // Barcode
  const [barcodeFmt, setBarcodeFmt] = useState<BarcodeFormat>('CODE128');
  const [barcodeVal, setBarcodeVal] = useState('TINYSIDE-2026');
  const barcodeErr = validateBarcodeInput(barcodeFmt, barcodeVal);
  const barcodeCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (tab !== 'generate') return;
    const canvas = qrCanvasRef.current;
    if (!canvas || !qrText.trim()) return;
    void QRCode.toCanvas(
      canvas,
      qrText,
      {
        width: 220,
        margin: 2,
        errorCorrectionLevel: ecc,
        color: { dark: fgColor, light: bgColor },
      },
      (err) => {
        if (err) {
          onStatus({ kind: 'error', label: err.message });
        } else {
          onStatus({ kind: 'valid', label: t('qr.ready'), meta: [`${t('qr.ecc')} ${ecc}`] });
        }
      },
    );
  }, [tab, qrText, ecc, fgColor, bgColor, onStatus, t]);

  useEffect(() => {
    if (tab !== 'barcode') return;
    const canvas = barcodeCanvasRef.current;
    if (barcodeErr || !canvas) {
      if (barcodeErr) onStatus({ kind: 'error', label: barcodeErr });
      return;
    }
    try {
      JsBarcode(canvas, barcodeVal.trim(), {
        format: barcodeFmt,
        displayValue: true,
        height: 70,
        margin: 10,
      });
      onStatus({ kind: 'valid', label: barcodeFmt, meta: [barcodeVal.trim()] });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      onStatus({ kind: 'error', label: msg });
    }
  }, [tab, barcodeFmt, barcodeVal, barcodeErr, onStatus]);

  const decodeFile = async (file: File) => {
    setDecodeError(null);
    setDecodedText(null);
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Invalid image'));
        el.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const res = decodeQrFromImageData(imgData.data, canvas.width, canvas.height);
      if (res) {
        setDecodedText(res);
        onStatus({ kind: 'valid', label: t('qr.decodedOk') });
      } else {
        setDecodeError(t('qr.notFoundDetail'));
        onStatus({ kind: 'error', label: t('qr.notFound') });
      }
    } catch (err) {
      setDecodeError(err instanceof Error ? err.message : String(err));
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (tab !== 'decode') return;
    const file = Array.from(e.clipboardData.files).find((f) => f.type.startsWith('image/'));
    if (file) void decodeFile(file);
  };

  const downloadCanvas = (canvas: HTMLCanvasElement | null, filename: string) => {
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = filename;
    a.click();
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
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto" onPaste={handlePaste}>
      <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'generate', label: t('qr.tab.generate') },
            { value: 'decode', label: t('qr.tab.decode') },
            { value: 'barcode', label: t('qr.tab.barcode') },
          ]}
        />
      </div>

      {tab === 'generate' && (
        <div className="space-y-3">
          <textarea
            value={qrText}
            onChange={(e) => setQrText(e.target.value)}
            rows={3}
            className="w-full resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 font-mono text-[12px]"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="text-[var(--text-secondary)]">{t('qr.ecc')}</span>
              <select
                value={ecc}
                onChange={(e) => setEcc(e.target.value as typeof ecc)}
                className="h-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5"
              >
                {(['L', 'M', 'Q', 'H'] as const).map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
              <input
                type="color"
                value={fgColor}
                onChange={(e) => setFgColor(e.target.value)}
                aria-label={t('qr.fg')}
                className="h-7 w-7 cursor-pointer rounded border border-[var(--border-subtle)]"
              />
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                aria-label={t('qr.bg')}
                className="h-7 w-7 cursor-pointer rounded border border-[var(--border-subtle)]"
              />
            </div>
            <Button
              variant="primary"
              size="xs"
              onClick={() => downloadCanvas(qrCanvasRef.current, 'tinyside-qr.png')}
            >
              <Download size={12} />
              PNG
            </Button>
          </div>

          <div className="flex justify-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <canvas ref={qrCanvasRef} data-testid="qr-canvas" />
          </div>
        </div>
      )}

      {tab === 'decode' && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => decodeFileRef.current?.click()}
            className="flex h-28 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[8px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
          >
            <ImagePlus size={18} />
            <span>{t('qr.dropImage')}</span>
          </button>
          <input
            ref={decodeFileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void decodeFile(f);
            }}
          />

          {decodeError && <div className="text-[12px] text-[var(--danger)]">{decodeError}</div>}
          {decodedText && (
            <div className="space-y-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                <span>{t('qr.decoded')}</span>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="xs" onClick={() => void copyText(decodedText)}>
                    <Copy size={11} />
                  </Button>
                  {/^https?:\/\//i.test(decodedText) && (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => window.open(decodedText, '_blank')}
                    >
                      <ExternalLink size={11} />
                    </Button>
                  )}
                </div>
              </div>
              <pre className="whitespace-pre-wrap break-all font-mono text-[12px]">
                {decodedText}
              </pre>
            </div>
          )}
        </div>
      )}

      {tab === 'barcode' && (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5">
            <select
              value={barcodeFmt}
              onChange={(e) => setBarcodeFmt(e.target.value as BarcodeFormat)}
              className="h-8 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
            >
              {(['CODE128', 'EAN13', 'UPC', 'CODE39', 'ITF14'] as BarcodeFormat[]).map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={barcodeVal}
              onChange={(e) => setBarcodeVal(e.target.value)}
              className="h-8 min-w-0 flex-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono text-[12px]"
            />
            <Button
              variant="primary"
              size="sm"
              disabled={Boolean(barcodeErr)}
              onClick={() => downloadCanvas(barcodeCanvasRef.current, 'tinyside-barcode.png')}
            >
              <Download size={12} />
            </Button>
          </div>
          {barcodeErr && <div className="text-[11px] text-[var(--danger)]">{barcodeErr}</div>}
          <div className="flex justify-center overflow-x-auto rounded-[8px] border border-[var(--border-subtle)] bg-white p-4">
            <canvas ref={barcodeCanvasRef} data-testid="barcode-canvas" />
          </div>
        </div>
      )}
    </div>
  );
}
