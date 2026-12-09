import DOMPurify from 'dompurify';

export function sanitizeSvg(raw: string): string {
  return DOMPurify.sanitize(raw, {
    USE_PROFILES: { svg: true, svgFilters: true },
  });
}

export function extractSvgDimensions(svg: string): { width: number; height: number } {
  const wMatch = /\bwidth\s*=\s*["'](\d+(?:\.\d+)?)(?:px)?["']/i.exec(svg);
  const hMatch = /\bheight\s*=\s*["'](\d+(?:\.\d+)?)(?:px)?["']/i.exec(svg);
  if (wMatch?.[1] && hMatch?.[1]) {
    return {
      width: Math.max(1, Math.round(Number(wMatch[1]))),
      height: Math.max(1, Math.round(Number(hMatch[1]))),
    };
  }

  const vbMatch = /\bviewBox\s*=\s*["']\s*[-\d.]+\s+[-\d.]+\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s*["']/i.exec(
    svg,
  );
  if (vbMatch?.[1] && vbMatch?.[2]) {
    return {
      width: Math.max(1, Math.round(Number(vbMatch[1]))),
      height: Math.max(1, Math.round(Number(vbMatch[2]))),
    };
  }

  return { width: 256, height: 256 };
}

export function computeExportDimensions(width: number, height: number, scale: number) {
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
