const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';

export function parseBigIntInBase(raw: string, base: number): bigint {
  if (base < 2 || base > 36 || !Number.isInteger(base)) {
    throw new Error(`Invalid base ${base}`);
  }
  let s = raw.trim().toLowerCase();
  if (!s) throw new Error('Empty input');

  let negative = false;
  if (s.startsWith('-')) {
    negative = true;
    s = s.slice(1);
  } else if (s.startsWith('+')) {
    s = s.slice(1);
  }

  if (base === 16 && s.startsWith('0x')) s = s.slice(2);
  else if (base === 2 && s.startsWith('0b')) s = s.slice(2);
  else if (base === 8 && s.startsWith('0o')) s = s.slice(2);

  if (!s) throw new Error('Empty digits');

  const b = BigInt(base);
  let acc = 0n;
  for (const ch of s) {
    const idx = DIGITS.indexOf(ch);
    if (idx === -1 || idx >= base) {
      throw new Error(`Invalid digit "${ch}" for base ${base}`);
    }
    acc = acc * b + BigInt(idx);
  }
  return negative ? -acc : acc;
}

export function formatBigIntInBase(value: bigint, base: number): string {
  if (base < 2 || base > 36 || !Number.isInteger(base)) {
    throw new Error(`Invalid base ${base}`);
  }
  return value.toString(base).toUpperCase();
}

export function convertRadixAll(raw: string, fromBase: number, customBase = 32) {
  const val = parseBigIntInBase(raw, fromBase);
  const abs = val < 0n ? -val : val;
  const bits = abs === 0n ? 1 : abs.toString(2).length;
  return {
    bin: formatBigIntInBase(val, 2),
    oct: formatBigIntInBase(val, 8),
    dec: formatBigIntInBase(val, 10),
    hex: formatBigIntInBase(val, 16),
    base36: formatBigIntInBase(val, 36),
    custom: formatBigIntInBase(val, customBase),
    bits,
  };
}

// --- Color Engine (sRGB <-> HSL <-> OKLCH + WCAG 2.1) ---

export interface RgbaColor {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
  a: number; // 0..1
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(v: number): number {
  const clamped = clamp(v, 0, 1);
  const s = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
  return Math.round(s * 255);
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const hp = ((h % 360) + 360) % 360 / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1: number;
  let g1: number;
  let b1: number;
  if (hp < 1) [r1, g1, b1] = [c, x, 0];
  else if (hp < 2) [r1, g1, b1] = [x, c, 0];
  else if (hp < 3) [r1, g1, b1] = [0, c, x];
  else if (hp < 4) [r1, g1, b1] = [0, x, c];
  else if (hp < 5) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  const m = ln - c / 2;
  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, Math.round(l * 100)];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [Math.round(h * 60), Math.round(s * 100), Math.round(l * 100)];
}

function rgbToOklch(r: number, g: number, b: number): [number, number, number] {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bVal = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

  const C = Math.hypot(a, bVal);
  let H = (Math.atan2(bVal, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return [L, C, H];
}

function oklchToRgb(L: number, C: number, H: number): [number, number, number] {
  const rad = (H * Math.PI) / 180;
  const a = C * Math.cos(rad);
  const b = C * Math.sin(rad);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return [linearToSrgb(lr), linearToSrgb(lg), linearToSrgb(lb)];
}

export function parseColor(raw: string): RgbaColor | null {
  const s = raw.trim();
  if (!s) return null;

  const hexMatch = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.exec(s);
  if (hexMatch?.[1]) {
    const h = hexMatch[1];
    if (h.length === 3) {
      return {
        r: Number.parseInt(h[0]! + h[0]!, 16),
        g: Number.parseInt(h[1]! + h[1]!, 16),
        b: Number.parseInt(h[2]! + h[2]!, 16),
        a: 1,
      };
    }
    const r = Number.parseInt(h.slice(0, 2), 16);
    const g = Number.parseInt(h.slice(2, 4), 16);
    const b = Number.parseInt(h.slice(4, 6), 16);
    const a = h.length === 8 ? Number.parseInt(h.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }

  const rgbMatch = /^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*(\d*(?:\.\d+)?))?\s*\)$/i.exec(s);
  if (rgbMatch) {
    return {
      r: clamp(Math.round(Number(rgbMatch[1])), 0, 255),
      g: clamp(Math.round(Number(rgbMatch[2])), 0, 255),
      b: clamp(Math.round(Number(rgbMatch[3])), 0, 255),
      a: rgbMatch[4] !== undefined ? clamp(Number(rgbMatch[4]), 0, 1) : 1,
    };
  }

  const hslMatch = /^hsla?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)%?\s*,\s*(\d+(?:\.\d+)?)%?(?:\s*,\s*(\d*(?:\.\d+)?))?\s*\)$/i.exec(s);
  if (hslMatch) {
    const [r, g, b] = hslToRgb(Number(hslMatch[1]), Number(hslMatch[2]), Number(hslMatch[3]));
    return {
      r,
      g,
      b,
      a: hslMatch[4] !== undefined ? clamp(Number(hslMatch[4]), 0, 1) : 1,
    };
  }

  const oklchMatch = /^oklch\(\s*(\d+(?:\.\d+)?%?)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)(?:\s*\/\s*(\d*(?:\.\d+)?%?))?\s*\)$/i.exec(s);
  if (oklchMatch) {
    const lRaw = oklchMatch[1]!;
    const L = lRaw.endsWith('%') ? Number(lRaw.slice(0, -1)) / 100 : Number(lRaw);
    const C = Number(oklchMatch[2]);
    const H = Number(oklchMatch[3]);
    const [r, g, b] = oklchToRgb(L, C, H);
    return { r, g, b, a: 1 };
  }

  return null;
}

export function formatColorAll(c: RgbaColor) {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  const hex = `#${toHex(c.r)}${toHex(c.g)}${toHex(c.b)}`;
  const hex8 = `${hex}${toHex(c.a * 255)}`;
  const rgb = c.a < 1 ? `rgba(${c.r}, ${c.g}, ${c.b}, ${Number(c.a.toFixed(2))})` : `rgb(${c.r}, ${c.g}, ${c.b})`;
  const [h, s, l] = rgbToHsl(c.r, c.g, c.b);
  const hsl = c.a < 1 ? `hsla(${h}, ${s}%, ${l}%, ${Number(c.a.toFixed(2))})` : `hsl(${h}, ${s}%, ${l}%)`;
  const [okL, okC, okH] = rgbToOklch(c.r, c.g, c.b);
  const oklch = `oklch(${(okL * 100).toFixed(1)}% ${okC.toFixed(3)} ${okH.toFixed(1)})`;
  return { hex, hex8, rgb, hsl, oklch };
}

export function relativeLuminance(c: RgbaColor): number {
  return 0.2126 * srgbToLinear(c.r) + 0.7152 * srgbToLinear(c.g) + 0.0722 * srgbToLinear(c.b);
}

export function contrastRatio(fg: RgbaColor, bg: RgbaColor) {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  return {
    ratio: Number(ratio.toFixed(2)),
    aaNormal: ratio >= 4.5,
    aaLarge: ratio >= 3,
    aaaNormal: ratio >= 7,
    aaaLarge: ratio >= 4.5,
  };
}
