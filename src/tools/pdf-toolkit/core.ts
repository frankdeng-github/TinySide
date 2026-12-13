import { degrees, PDFDocument, rgb, StandardFonts } from 'pdf-lib';

export type PdfPageSize = 'a4' | 'letter' | 'fit';
export type PdfOrientation = 'auto' | 'portrait' | 'landscape';
export type PdfRotation = 0 | 90 | 180 | 270;
export type PageNumberPosition = 'bottom-center' | 'bottom-right' | 'bottom-left';
export type PageNumberFormat = 'n-of-total' | 'n';

export interface PdfInspectResult {
  pageCount: number;
  title?: string;
  author?: string;
}

export interface PdfOutputResult {
  bytes: Uint8Array;
  pageCount: number;
}

export interface PdfImageInput {
  bytes: Uint8Array;
  mime: 'image/png' | 'image/jpeg';
}

export interface ImagesToPdfOptions {
  pageSize: PdfPageSize;
  marginPt: number;
  orientation: PdfOrientation;
}

export interface StampPdfOptions {
  watermarkPng?: Uint8Array;
  watermarkText?: string;
  watermarkOpacity: number;
  watermarkScale: number;
  addPageNumbers: boolean;
  pageNumberPosition: PageNumberPosition;
  pageNumberFormat: PageNumberFormat;
}

const PAGE_DIMS: Record<Exclude<PdfPageSize, 'fit'>, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

/**
 * Parses 1-based page range expressions such as "1-3, 5, 8-10".
 * Returns 0-based unique page indices preserving first-seen order.
 */
export function parsePageRange(
  expr: string,
  totalPages: number,
): { ok: true; indices: number[] } | { ok: false; error: string } {
  if (totalPages <= 0) {
    return { ok: false, error: 'Document has no pages' };
  }
  const trimmed = expr.trim();
  if (!trimmed) {
    return { ok: true, indices: Array.from({ length: totalPages }, (_, i) => i) };
  }

  const seen = new Set<number>();
  const indices: number[] = [];
  const parts = trimmed.split(/[,，\s]+/).filter(Boolean);

  for (const part of parts) {
    if (/^\d+$/.test(part)) {
      const page = Number.parseInt(part, 10);
      if (page < 1 || page > totalPages) {
        return { ok: false, error: `Page ${page} is out of range (1-${totalPages})` };
      }
      const idx = page - 1;
      if (!seen.has(idx)) {
        seen.add(idx);
        indices.push(idx);
      }
      continue;
    }

    const rangeMatch = /^(\d+)-(\d+)$/.exec(part);
    if (rangeMatch) {
      const start = Number.parseInt(rangeMatch[1]!, 10);
      const end = Number.parseInt(rangeMatch[2]!, 10);
      if (start < 1 || start > totalPages || end < 1 || end > totalPages) {
        return { ok: false, error: `Range ${part} is out of bounds (1-${totalPages})` };
      }
      const step = start <= end ? 1 : -1;
      for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
        const idx = p - 1;
        if (!seen.has(idx)) {
          seen.add(idx);
          indices.push(idx);
        }
      }
      continue;
    }

    return { ok: false, error: `Invalid page token: "${part}"` };
  }

  if (indices.length === 0) {
    return { ok: false, error: 'No pages selected' };
  }
  return { ok: true, indices };
}

export async function inspectPdf(bytes: Uint8Array): Promise<PdfInspectResult> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  return {
    pageCount: doc.getPageCount(),
    title: doc.getTitle() || undefined,
    author: doc.getAuthor() || undefined,
  };
}

export async function mergePdfs(inputs: Uint8Array[]): Promise<PdfOutputResult> {
  if (inputs.length === 0) {
    throw new Error('At least one PDF file is required');
  }
  const merged = await PDFDocument.create();
  for (const raw of inputs) {
    const src = await PDFDocument.load(raw, { ignoreEncryption: false });
    const copied = await merged.copyPages(src, src.getPageIndices());
    for (const page of copied) {
      merged.addPage(page);
    }
  }
  const bytes = await merged.save();
  return { bytes, pageCount: merged.getPageCount() };
}

export async function splitAndRotatePdf(
  input: Uint8Array,
  rangeExpr: string,
  rotateDelta: PdfRotation,
): Promise<PdfOutputResult> {
  const src = await PDFDocument.load(input, { ignoreEncryption: false });
  const parsed = parsePageRange(rangeExpr, src.getPageCount());
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }

  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, parsed.indices);
  for (const page of copied) {
    if (rotateDelta !== 0) {
      const current = page.getRotation().angle;
      page.setRotation(degrees((current + rotateDelta) % 360));
    }
    out.addPage(page);
  }

  const bytes = await out.save();
  return { bytes, pageCount: out.getPageCount() };
}

export async function imagesToPdf(
  images: PdfImageInput[],
  options: ImagesToPdfOptions,
): Promise<PdfOutputResult> {
  if (images.length === 0) {
    throw new Error('At least one image is required');
  }
  const doc = await PDFDocument.create();
  const margin = Math.max(0, options.marginPt);

  for (const imgInput of images) {
    const embedded =
      imgInput.mime === 'image/jpeg'
        ? await doc.embedJpg(imgInput.bytes)
        : await doc.embedPng(imgInput.bytes);
    const imgW = embedded.width;
    const imgH = embedded.height;

    let pageW: number;
    let pageH: number;

    if (options.pageSize === 'fit') {
      pageW = imgW + margin * 2;
      pageH = imgH + margin * 2;
    } else {
      const [baseW, baseH] = PAGE_DIMS[options.pageSize];
      const useLandscape =
        options.orientation === 'landscape' ||
        (options.orientation === 'auto' && imgW > imgH);
      pageW = useLandscape ? baseH : baseW;
      pageH = useLandscape ? baseW : baseH;
    }

    const page = doc.addPage([pageW, pageH]);
    const availW = Math.max(1, pageW - margin * 2);
    const availH = Math.max(1, pageH - margin * 2);
    const scale = Math.min(availW / imgW, availH / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;

    page.drawImage(embedded, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  const bytes = await doc.save();
  return { bytes, pageCount: doc.getPageCount() };
}

export async function stampPdf(
  input: Uint8Array,
  options: StampPdfOptions,
): Promise<PdfOutputResult> {
  const doc = await PDFDocument.load(input, { ignoreEncryption: false });
  const pages = doc.getPages();
  const total = pages.length;

  const font =
    options.addPageNumbers || (options.watermarkText && !options.watermarkPng)
      ? await doc.embedFont(StandardFonts.Helvetica)
      : null;

  const embeddedWatermark = options.watermarkPng
    ? await doc.embedPng(options.watermarkPng)
    : null;

  const opacity = Math.min(1, Math.max(0.05, options.watermarkOpacity));
  const wmScale = Math.min(1.5, Math.max(0.2, options.watermarkScale));

  for (let i = 0; i < total; i++) {
    const page = pages[i]!;
    const { width, height } = page.getSize();

    if (embeddedWatermark) {
      const targetW = width * 0.72 * wmScale;
      const ratio = targetW / embeddedWatermark.width;
      const drawW = targetW;
      const drawH = embeddedWatermark.height * ratio;
      page.drawImage(embeddedWatermark, {
        x: (width - drawW) / 2,
        y: (height - drawH) / 2,
        width: drawW,
        height: drawH,
        opacity,
      });
    } else if (options.watermarkText?.trim() && font) {
      // ASCII fallback for headless/non-canvas callers
      const text = options.watermarkText.trim();
      const fontSize = Math.round(36 * wmScale);
      const textW = font.widthOfTextAtSize(text, fontSize);
      page.drawText(text, {
        x: Math.max(20, (width - textW * 0.7) / 2),
        y: height / 2,
        size: fontSize,
        font,
        color: rgb(0.45, 0.45, 0.45),
        opacity,
        rotate: degrees(35),
      });
    }

    if (options.addPageNumbers && font) {
      const label = options.pageNumberFormat === 'n-of-total' ? `${i + 1} / ${total}` : `${i + 1}`;
      const fontSize = 10;
      const textW = font.widthOfTextAtSize(label, fontSize);
      let x = (width - textW) / 2;
      if (options.pageNumberPosition === 'bottom-left') x = 28;
      if (options.pageNumberPosition === 'bottom-right') x = Math.max(28, width - textW - 28);

      page.drawText(label, {
        x,
        y: 18,
        size: fontSize,
        font,
        color: rgb(0.35, 0.35, 0.35),
      });
    }
  }

  const bytes = await doc.save();
  return { bytes, pageCount: total };
}
