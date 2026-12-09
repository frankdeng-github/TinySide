import { Download } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { Button, SegmentedControl } from '@/src/core/ui/primitives';
import { SplitPane } from '@/src/core/ui/SplitPane';
import {
  buildChartSvg,
  buildMindmapSvg,
  buildPosterSvg,
  parseChartData,
  parseIndentTree,
} from './core';

export default function VisualStudioView({ mode, onStatus }: ToolViewProps) {
  const { t } = useT();
  const [tab, setTab] = useState<'chart' | 'mindmap' | 'poster'>('chart');
  const [chartType, setChartType] = useState<'bar' | 'line' | 'pie'>('bar');
  const [chartInput, setChartInput] = useState('Mon, 120\nTue, 180\nWed, 150\nThu, 240\nFri, 210');
  const [mindmapInput, setMindmapInput] = useState('TinySide\n  Wave 1: Dev\n  Wave 2: Media\n  Wave 3: Data\n  Wave 4: AI');
  const [posterTitle, setPosterTitle] = useState('TinySide 小锦囊');
  const [posterSub, setPosterSub] = useState('24+ Everyday, Dev & AI Tools in Your Side Panel');
  const [posterBadge, setPosterBadge] = useState('MV3 · WXT');
  const [posterDark, setPosterDark] = useState(false);

  const svgString = useMemo(() => {
    if (tab === 'chart') return buildChartSvg(chartType, parseChartData(chartInput));
    if (tab === 'mindmap') return buildMindmapSvg(parseIndentTree(mindmapInput));
    return buildPosterSvg({
      title: posterTitle,
      subtitle: posterSub,
      badge: posterBadge,
      dark: posterDark,
    });
  }, [tab, chartType, chartInput, mindmapInput, posterTitle, posterSub, posterBadge, posterDark]);

  const blobUrl = useMemo(() => {
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    return URL.createObjectURL(blob);
  }, [svgString]);

  useEffect(() => () => URL.revokeObjectURL(blobUrl), [blobUrl]);

  useEffect(() => {
    onStatus({ kind: 'valid', label: tab.toUpperCase(), meta: ['SVG'] });
  }, [tab, onStatus]);

  const exportSvg = () => {
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `tinyside-${tab}.svg`;
    a.click();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'chart', label: t('vis.tab.chart') },
            { value: 'mindmap', label: t('vis.tab.mindmap') },
            { value: 'poster', label: t('vis.tab.poster') },
          ]}
        />
        <Button variant="primary" size="xs" onClick={exportSvg}>
          <Download size={12} />
          {t('vis.exportSvg')}
        </Button>
      </div>

      <SplitPane
        mode={mode}
        left={
          <div className="flex h-full flex-col gap-2">
            {tab === 'chart' && (
              <>
                <SegmentedControl
                  value={chartType}
                  onChange={setChartType}
                  options={[
                    { value: 'bar', label: t('vis.chart.bar') },
                    { value: 'line', label: t('vis.chart.line') },
                    { value: 'pie', label: t('vis.chart.pie') },
                  ]}
                />
                <textarea
                  value={chartInput}
                  onChange={(e) => setChartInput(e.target.value)}
                  className="min-h-0 flex-1 resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 font-mono text-[12px]"
                />
              </>
            )}
            {tab === 'mindmap' && (
              <textarea
                value={mindmapInput}
                onChange={(e) => setMindmapInput(e.target.value)}
                className="min-h-0 flex-1 resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 font-mono text-[12px]"
              />
            )}
            {tab === 'poster' && (
              <div className="space-y-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-[12px]">
                <input
                  type="text"
                  value={posterBadge}
                  onChange={(e) => setPosterBadge(e.target.value)}
                  className="h-8 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2"
                />
                <input
                  type="text"
                  value={posterTitle}
                  onChange={(e) => setPosterTitle(e.target.value)}
                  className="h-8 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2"
                />
                <input
                  type="text"
                  value={posterSub}
                  onChange={(e) => setPosterSub(e.target.value)}
                  className="h-8 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2"
                />
                <Button variant="secondary" size="xs" onClick={() => setPosterDark((d) => !d)}>
                  {posterDark ? t('settings.theme.dark') : t('settings.theme.light')}
                </Button>
              </div>
            )}
          </div>
        }
        right={
          <div className="flex h-full items-center justify-center overflow-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
            <img src={blobUrl} alt="Visual preview" className="max-h-full max-w-full object-contain" />
          </div>
        }
      />
    </div>
  );
}
