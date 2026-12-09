import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';
import { decodeQrFromImageData, validateBarcodeInput } from '../core';

describe('qrcode-barcode core', () => {
  it('validates barcode formats', () => {
    expect(validateBarcodeInput('EAN13', '1234567890123')).toBeNull();
    expect(validateBarcodeInput('EAN13', 'abc')).not.toBeNull();
    expect(validateBarcodeInput('CODE128', 'TINYSIDE-2026')).toBeNull();
  });

  it('round-trips QR matrix through jsQR', () => {
    const qr = QRCode.create('TINYSIDE', { errorCorrectionLevel: 'M' });
    const size = qr.modules.size;
    const scale = 4;
    const margin = 4;
    const dim = (size + margin * 2) * scale;
    const rgba = new Uint8ClampedArray(dim * dim * 4).fill(255);

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!qr.modules.get(r, c)) continue;
        for (let dy = 0; dy < scale; dy++) {
          for (let dx = 0; dx < scale; dx++) {
            const x = (c + margin) * scale + dx;
            const y = (r + margin) * scale + dy;
            const idx = (y * dim + x) * 4;
            rgba[idx] = 0;
            rgba[idx + 1] = 0;
            rgba[idx + 2] = 0;
            rgba[idx + 3] = 255;
          }
        }
      }
    }

    expect(decodeQrFromImageData(rgba, dim, dim)).toBe('TINYSIDE');
  });
});
