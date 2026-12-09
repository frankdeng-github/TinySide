import { md5Hex } from './md5';

export type CodecTab =
  | 'jwt'
  | 'base64'
  | 'url'
  | 'unicode'
  | 'html'
  | 'hash'
  | 'gzip'
  | 'hex'
  | 'cookie';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const normalized = b64.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function encodeBase64(str: string, urlSafe = false): string {
  const b64 = bytesToBase64(new TextEncoder().encode(str));
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
}

export function decodeBase64(str: string): string {
  return new TextDecoder('utf-8', { fatal: true }).decode(base64ToBytes(str.trim()));
}

export function encodeUrl(str: string): string {
  return encodeURIComponent(str);
}

export function decodeUrl(str: string): string {
  return decodeURIComponent(str);
}

export function encodeUnicode(str: string): string {
  let out = '';
  for (const ch of str) {
    const code = ch.codePointAt(0)!;
    if (code > 0x7f) {
      if (code <= 0xffff) {
        out += `\\u${code.toString(16).padStart(4, '0')}`;
      } else {
        const hi = Math.floor((code - 0x10000) / 0x400) + 0xd800;
        const lo = ((code - 0x10000) % 0x400) + 0xdc00;
        out += `\\u${hi.toString(16)}\\u${lo.toString(16)}`;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

export function decodeUnicode(str: string): string {
  return str.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16)),
  );
}

export function encodeHex(str: string): string {
  return Array.from(new TextEncoder().encode(str), (b) => b.toString(16).padStart(2, '0')).join(' ');
}

export function decodeHex(str: string): string {
  const clean = str.replace(/\s+/g, '');
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error('Invalid hex string');
  }
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = Number.parseInt(clean.slice(i, i + 2), 16);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

const HTML_ENCODE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const HTML_DECODE_MAP: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
};

export function encodeHtmlEntities(str: string): string {
  return str.replace(/[&<>"']/g, (ch) => HTML_ENCODE_MAP[ch] ?? ch);
}

export function decodeHtmlEntities(str: string): string {
  return str.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith('#')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    }
    return HTML_DECODE_MAP[entity] ?? full;
  });
}

export async function computeHashes(str: string): Promise<{
  md5: string;
  sha1: string;
  sha256: string;
  sha384: string;
  sha512: string;
}> {
  const bytes = new TextEncoder().encode(str);
  const digestHex = async (algo: AlgorithmIdentifier) => {
    const buf = await crypto.subtle.digest(algo, bytes);
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  };
  const [sha1, sha256, sha384, sha512] = await Promise.all([
    digestHex('SHA-1'),
    digestHex('SHA-256'),
    digestHex('SHA-384'),
    digestHex('SHA-512'),
  ]);
  return {
    md5: md5Hex(str),
    sha1,
    sha256,
    sha384,
    sha512,
  };
}

export async function gzipCompressBase64(str: string): Promise<string> {
  if (typeof CompressionStream === 'undefined') {
    throw new Error('CompressionStream is not available in this environment');
  }
  const stream = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = await new Response(stream).arrayBuffer();
  return bytesToBase64(new Uint8Array(buf));
}

export async function gzipDecompressBase64(b64: string): Promise<string> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream is not available in this environment');
  }
  const bytes = base64ToBytes(b64.trim());
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const stream = new Blob([copy.buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  expired: boolean | null;
  expiresAt?: string;
  issuedAt?: string;
}

export function decodeJwt(token: string): DecodedJwt {
  const parts = token.trim().split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1]) {
    throw new Error('Invalid JWT format (expected 3 dot-separated parts)');
  }
  const header = JSON.parse(decodeBase64(parts[0])) as Record<string, unknown>;
  const payload = JSON.parse(decodeBase64(parts[1])) as Record<string, unknown>;

  let expired: boolean | null = null;
  let expiresAt: string | undefined;
  let issuedAt: string | undefined;

  if (typeof payload.exp === 'number') {
    expired = payload.exp * 1000 < Date.now();
    expiresAt = new Date(payload.exp * 1000).toISOString();
  }
  if (typeof payload.iat === 'number') {
    issuedAt = new Date(payload.iat * 1000).toISOString();
  }

  return {
    header,
    payload,
    signature: parts[2] ?? '',
    expired,
    expiresAt,
    issuedAt,
  };
}

export function parseCookies(raw: string): Array<{ name: string; value: string }> {
  return raw
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const idx = part.indexOf('=');
      if (idx === -1) return { name: part, value: '' };
      return { name: part.slice(0, idx).trim(), value: part.slice(idx + 1).trim() };
    });
}

export function detectCodecTab(input: string): CodecTab | null {
  const t = input.trim();
  if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(t)) return 'jwt';
  if (/\\u[0-9a-fA-F]{4}/.test(t)) return 'unicode';
  if ((t.match(/%[0-9A-Fa-f]{2}/g)?.length ?? 0) >= 2) return 'url';
  if (t.length >= 16 && t.length % 4 === 0 && /^[A-Za-z0-9+/]+=*$/.test(t)) return 'base64';
  return null;
}
