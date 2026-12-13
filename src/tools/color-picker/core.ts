export function rgbToFormats(r: number, g: number, b: number) {
  const toHex = (n: number) =>
    Math.min(255, Math.max(0, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  const hex = `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  const rgb = `rgb(${r}, ${g}, ${b})`;

  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
  }
  const hsl = `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
  return { hex, rgb, hsl };
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m?.[1]) return null;
  return [
    Number.parseInt(m[1].slice(0, 2), 16),
    Number.parseInt(m[1].slice(2, 4), 16),
    Number.parseInt(m[1].slice(4, 6), 16),
  ];
}

export function pushColorHistory(list: string[], hex: string, max = 24): string[] {
  const normalized = hex.toUpperCase();
  return [normalized, ...list.filter((c) => c.toUpperCase() !== normalized)].slice(0, max);
}

/**
 * Extracts up to `maxColors` visually distinct dominant HEX colors from RGBA pixel data.
 */
export function extractPaletteFromPixels(
  rgba: Uint8ClampedArray,
  maxColors = 6,
  minDistance = 48,
): string[] {
  const buckets = new Map<number, { count: number; rSum: number; gSum: number; bSum: number }>();
  const pixelCount = Math.floor(rgba.length / 4);
  const stride = Math.max(1, Math.floor(pixelCount / 12_000));

  for (let p = 0; p < pixelCount; p += stride) {
    const i = p * 4;
    const a = rgba[i + 3] ?? 255;
    if (a < 128) continue;
    const r = rgba[i] ?? 0;
    const g = rgba[i + 1] ?? 0;
    const b = rgba[i + 2] ?? 0;

    // 4-bit quantized RGB bucket (16x16x16 = 4096 bins)
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const entry = buckets.get(key);
    if (entry) {
      entry.count++;
      entry.rSum += r;
      entry.gSum += g;
      entry.bSum += b;
    } else {
      buckets.set(key, { count: 1, rSum: r, gSum: g, bSum: b });
    }
  }

  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  const picked: Array<[number, number, number]> = [];
  const minDistSq = minDistance * minDistance;

  for (const b of sorted) {
    if (picked.length >= maxColors) break;
    const r = Math.round(b.rSum / b.count);
    const g = Math.round(b.gSum / b.count);
    const bl = Math.round(b.bSum / b.count);

    const tooClose = picked.some(([pr, pg, pb]) => {
      const dr = r - pr;
      const dg = g - pg;
      const db = bl - pb;
      return dr * dr + dg * dg + db * db < minDistSq;
    });
    if (!tooClose) {
      picked.push([r, g, bl]);
    }
  }

  return picked.map(([r, g, b]) => rgbToFormats(r, g, b).hex);
}
