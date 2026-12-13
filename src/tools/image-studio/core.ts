export type ImageExportFormat = 'image/webp' | 'image/jpeg' | 'image/png';
export type CropAspect = 'free' | '1:1' | '16:9' | '4:3' | '3:2';

export interface Dimensions {
  width: number;
  height: number;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SavingsInfo {
  savedBytes: number;
  ratioPercent: number;
  isSmaller: boolean;
}

export interface IcoPngFrame {
  size: number;
  png: Uint8Array;
}

export const FAVICON_SIZES = [16, 32, 48, 128, 180, 192, 512] as const;
export const ICO_EMBED_SIZES = [16, 32, 48] as const;

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function computeSavings(originalBytes: number, outputBytes: number): SavingsInfo {
  if (originalBytes <= 0) {
    return { savedBytes: 0, ratioPercent: 0, isSmaller: false };
  }
  const savedBytes = originalBytes - outputBytes;
  const ratioPercent = (savedBytes / originalBytes) * 100;
  return {
    savedBytes,
    ratioPercent,
    isSmaller: savedBytes > 0,
  };
}

export function computeResizeDimensions(
  origWidth: number,
  origHeight: number,
  targetWidth?: number | null,
  targetHeight?: number | null,
  lockAspect = true,
): Dimensions {
  const safeW = Math.max(1, Math.round(origWidth));
  const safeH = Math.max(1, Math.round(origHeight));
  const reqW = targetWidth && targetWidth > 0 ? Math.round(targetWidth) : null;
  const reqH = targetHeight && targetHeight > 0 ? Math.round(targetHeight) : null;

  if (!reqW && !reqH) {
    return { width: safeW, height: safeH };
  }

  if (!lockAspect) {
    return {
      width: Math.max(1, reqW ?? safeW),
      height: Math.max(1, reqH ?? safeH),
    };
  }

  const ratio = safeW / safeH;
  if (reqW && !reqH) {
    return { width: Math.max(1, reqW), height: Math.max(1, Math.round(reqW / ratio)) };
  }
  if (!reqW && reqH) {
    return { width: Math.max(1, Math.round(reqH * ratio)), height: Math.max(1, reqH) };
  }

  // Fit inside bounding box reqW x reqH while preserving aspect ratio
  const scale = Math.min(reqW! / safeW, reqH! / safeH);
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

const ASPECT_MAP: Record<Exclude<CropAspect, 'free'>, number> = {
  '1:1': 1,
  '16:9': 16 / 9,
  '4:3': 4 / 3,
  '3:2': 3 / 2,
};

export function computeAspectCropRect(
  imageWidth: number,
  imageHeight: number,
  aspect: CropAspect,
): CropRect {
  const w = Math.max(1, Math.round(imageWidth));
  const h = Math.max(1, Math.round(imageHeight));
  if (aspect === 'free') {
    return { x: 0, y: 0, width: w, height: h };
  }

  const targetRatio = ASPECT_MAP[aspect];
  const currentRatio = w / h;

  let cropW = w;
  let cropH = h;
  if (currentRatio > targetRatio) {
    cropW = Math.max(1, Math.round(h * targetRatio));
  } else {
    cropH = Math.max(1, Math.round(w / targetRatio));
  }

  return {
    x: Math.floor((w - cropW) / 2),
    y: Math.floor((h - cropH) / 2),
    width: cropW,
    height: cropH,
  };
}

export function clampCropRect(rect: CropRect, maxWidth: number, maxHeight: number): CropRect {
  const maxW = Math.max(1, Math.round(maxWidth));
  const maxH = Math.max(1, Math.round(maxHeight));
  const x = Math.min(maxW - 1, Math.max(0, Math.round(rect.x)));
  const y = Math.min(maxH - 1, Math.max(0, Math.round(rect.y)));
  const width = Math.min(maxW - x, Math.max(1, Math.round(rect.width)));
  const height = Math.min(maxH - y, Math.max(1, Math.round(rect.height)));
  return { x, y, width, height };
}

export function extensionForFormat(format: ImageExportFormat): string {
  if (format === 'image/jpeg') return 'jpg';
  if (format === 'image/webp') return 'webp';
  return 'png';
}

/**
 * Builds a valid Windows .ico binary embedding PNG frames.
 * Spec: 6-byte ICONDIR + N * 16-byte ICONDIRENTRY + raw PNG payloads.
 */
export function buildIcoFromPngBuffers(frames: IcoPngFrame[]): Uint8Array {
  if (frames.length === 0) {
    throw new Error('At least one PNG frame is required to build an ICO file');
  }
  const headerSize = 6;
  const dirEntrySize = 16;
  const dataOffsetStart = headerSize + frames.length * dirEntrySize;
  const totalPayload = frames.reduce((sum, f) => sum + f.png.byteLength, 0);
  const out = new Uint8Array(dataOffsetStart + totalPayload);
  const view = new DataView(out.buffer);

  // ICONDIR header
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type = 1 (ICO)
  view.setUint16(4, frames.length, true); // count

  let offset = dataOffsetStart;
  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i]!;
    const entryPos = headerSize + i * dirEntrySize;
    const dimByte = frame.size >= 256 ? 0 : Math.max(1, Math.min(255, Math.round(frame.size)));

    view.setUint8(entryPos, dimByte); // width
    view.setUint8(entryPos + 1, dimByte); // height
    view.setUint8(entryPos + 2, 0); // color count
    view.setUint8(entryPos + 3, 0); // reserved
    view.setUint16(entryPos + 4, 1, true); // color planes
    view.setUint16(entryPos + 6, 32, true); // bits per pixel
    view.setUint32(entryPos + 8, frame.png.byteLength, true); // bytes in res
    view.setUint32(entryPos + 12, offset, true); // image offset

    out.set(frame.png, offset);
    offset += frame.png.byteLength;
  }

  return out;
}
