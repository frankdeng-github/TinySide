import jsQR from 'jsqr';

export type BarcodeFormat = 'CODE128' | 'EAN13' | 'UPC' | 'CODE39' | 'ITF14';

export function validateBarcodeInput(format: BarcodeFormat, value: string): string | null {
  const v = value.trim();
  if (!v) return 'Empty barcode value';
  switch (format) {
    case 'EAN13':
      return /^\d{12,13}$/.test(v) ? null : 'EAN13 requires 12 or 13 digits';
    case 'UPC':
      return /^\d{11,12}$/.test(v) ? null : 'UPC requires 11 or 12 digits';
    case 'ITF14':
      return /^\d{13,14}$/.test(v) ? null : 'ITF14 requires 13 or 14 digits';
    case 'CODE39':
      return /^[0-9A-Z\-.\s$/+%]+$/.test(v) ? null : 'CODE39 supports 0-9 A-Z - . $ / + %';
    case 'CODE128':
      return null;
  }
}

export function decodeQrFromImageData(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): string | null {
  const res = jsQR(data, width, height);
  return res?.data ?? null;
}
