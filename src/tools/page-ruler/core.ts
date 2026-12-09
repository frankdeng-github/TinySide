export interface RectBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export function computeElementGap(a: RectBox, b: RectBox) {
  const dx = Math.max(0, b.left - a.right, a.left - b.right);
  const dy = Math.max(0, b.top - a.bottom, a.top - b.bottom);
  return {
    dx: Math.round(dx),
    dy: Math.round(dy),
    overlapping: dx === 0 && dy === 0,
  };
}

export function pxToRem(px: number, rootFontSize = 16): number {
  if (rootFontSize <= 0) return 0;
  return Number((px / rootFontSize).toFixed(4));
}

export function remToPx(rem: number, rootFontSize = 16): number {
  return Number((rem * rootFontSize).toFixed(2));
}
