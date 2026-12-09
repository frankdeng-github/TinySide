export type AnnotationKind = 'none' | 'rect' | 'arrow' | 'highlight';

export interface AnnotationShape {
  kind: Exclude<AnnotationKind, 'none'>;
  color: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function computeScrollOffsets(
  scrollHeight: number,
  viewportHeight: number,
  maxSlices = 15,
): number[] {
  if (scrollHeight <= 0 || viewportHeight <= 0) return [0];
  const cappedHeight = Math.min(scrollHeight, viewportHeight * maxSlices);
  const offsets: number[] = [];
  for (let y = 0; y < cappedHeight; y += viewportHeight) {
    offsets.push(Math.min(y, Math.max(0, cappedHeight - viewportHeight)));
  }
  return Array.from(new Set(offsets));
}

export function computeStitchDimensions(width: number, height: number, dpr: number) {
  return {
    width: Math.max(1, Math.round(width * dpr)),
    height: Math.max(1, Math.round(height * dpr)),
  };
}
