import React, { useRef, useState } from 'react';
import type { ToolMode } from '../plugin/types';
import { cn } from './cn';

export interface SplitPaneProps {
  mode: ToolMode;
  left: React.ReactNode;
  right: React.ReactNode;
  defaultRatio?: number;
  className?: string;
}

export function SplitPane({
  mode,
  left,
  right,
  defaultRatio = 0.45,
  className,
}: SplitPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(defaultRatio);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'workspace') return;
    e.preventDefault();
    const el = containerRef.current;
    if (!el) return;

    const onMove = (ev: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const next = (ev.clientX - rect.left) / rect.width;
      setRatio(Math.min(0.75, Math.max(0.25, next)));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  if (mode === 'sidepanel') {
    return (
      <div className={cn('flex min-h-0 flex-1 flex-col gap-2', className)}>
        <div className="flex min-h-[140px] flex-[0.42] flex-col overflow-hidden">{left}</div>
        <div className="flex min-h-[180px] flex-[0.58] flex-col overflow-hidden">{right}</div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn('flex min-h-0 flex-1 flex-col md:flex-row', className)}
    >
      <div
        className="flex min-h-0 min-w-0 flex-col overflow-hidden"
        style={{ flexBasis: `${ratio * 100}%`, flexGrow: 0, flexShrink: 0 }}
      >
        {left}
      </div>
      <div
        role="separator"
        aria-orientation="vertical"
        onPointerDown={handlePointerDown}
        className="hidden w-1.5 shrink-0 cursor-col-resize items-center justify-center hover:bg-[var(--accent-soft)] md:flex"
      >
        <div className="h-8 w-[1px] bg-[var(--border-subtle)]" />
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{right}</div>
    </div>
  );
}
