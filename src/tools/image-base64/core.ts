export interface ParsedImageDataUri {
  mime: string;
  base64: string;
  rawBytes: number;
  base64Bytes: number;
}

export function guessMimeFromBase64(b64: string): string {
  const s = b64.trim();
  if (s.startsWith('iVBOR')) return 'image/png';
  if (s.startsWith('/9j/')) return 'image/jpeg';
  if (s.startsWith('R0lGOD')) return 'image/gif';
  if (s.startsWith('UklGR')) return 'image/webp';
  if (s.startsWith('PHN2Z') || s.startsWith('PD94b')) return 'image/svg+xml';
  return 'image/png';
}

export function parseImageDataUri(raw: string): ParsedImageDataUri | null {
  const t = raw.trim();
  if (!t) return null;

  const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(t);
  if (m?.[1] && m[2]) {
    const cleanB64 = m[2].replace(/\s+/g, '');
    const padding = cleanB64.endsWith('==') ? 2 : cleanB64.endsWith('=') ? 1 : 0;
    const rawBytes = Math.max(0, Math.floor((cleanB64.length * 3) / 4) - padding);
    return {
      mime: m[1],
      base64: cleanB64,
      rawBytes,
      base64Bytes: t.length,
    };
  }

  if (/^[A-Za-z0-9+/=]{16,}$/.test(t.replace(/\s+/g, ''))) {
    const cleanB64 = t.replace(/\s+/g, '');
    const padding = cleanB64.endsWith('==') ? 2 : cleanB64.endsWith('=') ? 1 : 0;
    const rawBytes = Math.max(0, Math.floor((cleanB64.length * 3) / 4) - padding);
    return {
      mime: guessMimeFromBase64(cleanB64),
      base64: cleanB64,
      rawBytes,
      base64Bytes: cleanB64.length,
    };
  }

  return null;
}

export function buildDataUri(base64: string, mime: string): string {
  return `data:${mime};base64,${base64}`;
}

export function buildCssSnippet(dataUri: string): string {
  return `background-image: url("${dataUri}");`;
}

export function buildHtmlImgSnippet(dataUri: string): string {
  return `<img src="${dataUri}" alt="" />`;
}
