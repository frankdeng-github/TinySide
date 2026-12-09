export function generateUuidV4(): string {
  return crypto.randomUUID();
}

export function generateUuidV7(nowMs = Date.now()): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);

  const ms = BigInt(nowMs);
  bytes[0] = Number((ms >> 40n) & 0xffn);
  bytes[1] = Number((ms >> 32n) & 0xffn);
  bytes[2] = Number((ms >> 24n) & 0xffn);
  bytes[3] = Number((ms >> 16n) & 0xffn);
  bytes[4] = Number((ms >> 8n) & 0xffn);
  bytes[5] = Number(ms & 0xffn);

  bytes[6] = (bytes[6]! & 0x0f) | 0x70; // version 7
  bytes[8] = (bytes[8]! & 0x3f) | 0x80; // variant 10

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const NANOID_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz-';

export function generateNanoId(size = 21): string {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < size; i++) {
    out += NANOID_ALPHABET[bytes[i]! & 63];
  }
  return out;
}

export const DEFAULT_SNOWFLAKE_EPOCH = 1288834974657n; // Twitter epoch

export function generateSnowflake(
  workerId = 1,
  datacenterId = 1,
  sequence = 0,
  epochMs = DEFAULT_SNOWFLAKE_EPOCH,
  nowMs = BigInt(Date.now()),
): string {
  const ts = (nowMs - epochMs) << 22n;
  const dc = (BigInt(datacenterId) & 0x1fn) << 17n;
  const wk = (BigInt(workerId) & 0x1fn) << 12n;
  const seq = BigInt(sequence) & 0xfffn;
  return (ts | dc | wk | seq).toString();
}

export function decodeSnowflake(idStr: string, epochMs = DEFAULT_SNOWFLAKE_EPOCH) {
  const id = BigInt(idStr.trim());
  const timestampMs = Number((id >> 22n) + epochMs);
  const datacenterId = Number((id >> 17n) & 0x1fn);
  const workerId = Number((id >> 12n) & 0x1fn);
  const sequence = Number(id & 0xfffn);
  return {
    timestampMs,
    iso: new Date(timestampMs).toISOString(),
    datacenterId,
    workerId,
    sequence,
  };
}

export interface PasswordOptions {
  length: number;
  upper: boolean;
  lower: boolean;
  digits: boolean;
  symbols: boolean;
}

export function generatePassword(opts: PasswordOptions): { password: string; entropyBits: number } {
  let pool = '';
  if (opts.upper) pool += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (opts.lower) pool += 'abcdefghijklmnopqrstuvwxyz';
  if (opts.digits) pool += '0123456789';
  if (opts.symbols) pool += '!@#$%^&*()-_=+[]{}|;:,.<>?';
  if (!pool) pool = 'abcdefghijklmnopqrstuvwxyz0123456789';

  const len = Math.min(128, Math.max(4, opts.length));
  const maxValid = Math.floor(256 / pool.length) * pool.length;
  let out = '';
  const buf = new Uint8Array(1);
  while (out.length < len) {
    crypto.getRandomValues(buf);
    if (buf[0]! < maxValid) {
      out += pool[buf[0]! % pool.length];
    }
  }
  const entropyBits = Math.round(len * Math.log2(pool.length));
  return { password: out, entropyBits };
}
