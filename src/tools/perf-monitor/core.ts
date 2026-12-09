import type { PagePerfResource, PagePerfSnapshot } from '@/src/core/messaging/protocol';

export type VitalRating = 'good' | 'needs-improvement' | 'poor';

export function rateVital(metric: 'lcp' | 'cls' | 'fcp' | 'ttfb', value: number): VitalRating {
  switch (metric) {
    case 'lcp':
      return value <= 2500 ? 'good' : value <= 4000 ? 'needs-improvement' : 'poor';
    case 'fcp':
      return value <= 1800 ? 'good' : value <= 3000 ? 'needs-improvement' : 'poor';
    case 'cls':
      return value <= 0.1 ? 'good' : value <= 0.25 ? 'needs-improvement' : 'poor';
    case 'ttfb':
      return value <= 800 ? 'good' : value <= 1800 ? 'needs-improvement' : 'poor';
  }
}

export interface WaterfallSegment {
  name: string;
  durationMs: number;
  color: string;
}

export function computeWaterfallSegments(nav: PagePerfSnapshot['navigation']): WaterfallSegment[] {
  return [
    { name: 'DNS', durationMs: nav.dns, color: '#4F6D8F' },
    { name: 'TCP', durationMs: nav.tcp, color: '#7A5C8E' },
    { name: 'TLS', durationMs: nav.tls, color: '#8A6A3B' },
    { name: 'TTFB', durationMs: nav.ttfb, color: '#0F766E' },
    { name: 'Download', durationMs: nav.download, color: '#3F7A5C' },
    { name: 'DOM Parse', durationMs: nav.domParse, color: '#5B6B7A' },
    { name: 'Load', durationMs: nav.load, color: '#6B5FA8' },
  ].filter((s) => s.durationMs > 0);
}

export function summarizeResources(resources: PagePerfResource[]): Record<string, { count: number; bytes: number }> {
  const summary: Record<string, { count: number; bytes: number }> = {};
  for (const r of resources) {
    const entry = (summary[r.initiatorType] ??= { count: 0, bytes: 0 });
    entry.count += 1;
    entry.bytes += r.transferSize;
  }
  return summary;
}

export const DEMO_PERF_SNAPSHOT: PagePerfSnapshot = {
  url: 'https://github.com/frankdeng-github/TinySide',
  ttfb: 142,
  fcp: 520,
  lcp: 1180,
  cls: 0.012,
  longTaskCount: 1,
  navigation: {
    dns: 18,
    tcp: 24,
    tls: 32,
    ttfb: 142,
    download: 65,
    domParse: 190,
    load: 85,
    total: 556,
  },
  resources: [
    { name: 'https://github.githubassets.com/assets/app.js', initiatorType: 'script', duration: 210, transferSize: 145000 },
    { name: 'https://github.githubassets.com/assets/primer.css', initiatorType: 'link', duration: 95, transferSize: 64000 },
    { name: 'https://avatars.githubusercontent.com/u/1?v=4', initiatorType: 'img', duration: 78, transferSize: 18200 },
  ],
  memoryUsedMB: 28.4,
};
