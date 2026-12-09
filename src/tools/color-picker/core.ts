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
