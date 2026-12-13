import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  imagesToPdf,
  inspectPdf,
  mergePdfs,
  parsePageRange,
  splitAndRotatePdf,
  stampPdf,
} from '../core';

// Minimal valid 1x1 red PNG
const TINY_PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
  ),
  (c) => c.charCodeAt(0),
);

async function makeBlankPdf(pages: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) {
    doc.addPage([200, 300]);
  }
  return doc.save();
}

describe('pdf-toolkit core', () => {
  it('parses page ranges with deduplication and validates bounds', () => {
    expect(parsePageRange('1-3, 5, 2', 6)).toEqual({ ok: true, indices: [0, 1, 2, 4] });
    expect(parsePageRange('', 3)).toEqual({ ok: true, indices: [0, 1, 2] });
    expect(parsePageRange('3-1', 4)).toEqual({ ok: true, indices: [2, 1, 0] });
    expect(parsePageRange('0', 4).ok).toBe(false);
    expect(parsePageRange('1-9', 4).ok).toBe(false);
    expect(parsePageRange('abc', 4).ok).toBe(false);
  });

  it('merges, splits, rotates, and inspects PDFs locally', async () => {
    const a = await makeBlankPdf(2);
    const b = await makeBlankPdf(3);

    const merged = await mergePdfs([a, b]);
    expect(merged.pageCount).toBe(5);
    const info = await inspectPdf(merged.bytes);
    expect(info.pageCount).toBe(5);

    const split = await splitAndRotatePdf(merged.bytes, '2-4', 90);
    expect(split.pageCount).toBe(3);
    const splitDoc = await PDFDocument.load(split.bytes);
    expect(splitDoc.getPage(0).getRotation().angle).toBe(90);
  });

  it('converts images to PDF and stamps watermarks + page numbers', async () => {
    const imgPdf = await imagesToPdf(
      [
        { bytes: TINY_PNG, mime: 'image/png' },
        { bytes: TINY_PNG, mime: 'image/png' },
      ],
      { pageSize: 'a4', marginPt: 20, orientation: 'portrait' },
    );
    expect(imgPdf.pageCount).toBe(2);

    const stamped = await stampPdf(imgPdf.bytes, {
      watermarkPng: TINY_PNG,
      watermarkOpacity: 0.25,
      watermarkScale: 1,
      addPageNumbers: true,
      pageNumberPosition: 'bottom-center',
      pageNumberFormat: 'n-of-total',
    });
    expect(stamped.pageCount).toBe(2);
    expect(stamped.bytes.byteLength).toBeGreaterThan(imgPdf.bytes.byteLength);
  });
});
