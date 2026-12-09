import { Copy } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { Badge, Button, SegmentedControl } from '@/src/core/ui/primitives';
import {
  contrastRatio,
  convertRadixAll,
  formatColorAll,
  parseColor,
} from './core';

function detectInitialTab(initial?: string): 'color' | 'radix' {
  if (!initial) return 'color';
  const t = initial.trim();
  if (/^0[xb]/i.test(t) || /^\d+$/.test(t)) return 'radix';
  return 'color';
}

export default function RadixColorView({
  mode,
  initialInput,
  onStatus,
  onInputChange,
}: ToolViewProps) {
  const { t } = useT();
  const [tab, setTab] = useState<'color' | 'radix'>(() => detectInitialTab(initialInput));
  const [colorInput, setColorInput] = useState(() =>
    detectInitialTab(initialInput) === 'color' && initialInput ? initialInput : '#0F766E',
  );
  const [customBg, setCustomBg] = useState('#FFFFFF');

  const [radixInput, setRadixInput] = useState(() =>
    detectInitialTab(initialInput) === 'radix' && initialInput ? initialInput : '255',
  );
  const [fromBase, setFromBase] = useState(() => {
    const t0 = initialInput?.trim() ?? '';
    if (/^0x/i.test(t0)) return 16;
    if (/^0b/i.test(t0)) return 2;
    return 10;
  });
  const [customBase, setCustomBase] = useState(32);

  const parsedColor = useMemo(() => parseColor(colorInput), [colorInput]);
  const colorFormats = useMemo(
    () => (parsedColor ? formatColorAll(parsedColor) : null),
    [parsedColor],
  );
  const parsedCustomBg = useMemo(
    () => parseColor(customBg) ?? { r: 255, g: 255, b: 255, a: 1 },
    [customBg],
  );

  const radixResult = useMemo(() => {
    try {
      return { ok: true as const, data: convertRadixAll(radixInput, fromBase, customBase) };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : String(err) };
    }
  }, [radixInput, fromBase, customBase]);

  useEffect(() => {
    if (tab === 'color') {
      onInputChange?.(colorInput);
      if (colorFormats) {
        onStatus({ kind: 'valid', label: colorFormats.hex, meta: [colorFormats.oklch] });
      } else {
        onStatus({ kind: 'error', label: t('radix.invalidColor') });
      }
    } else {
      onInputChange?.(radixInput);
      if (radixResult.ok) {
        onStatus({
          kind: 'valid',
          label: `${t('radix.basePrefix')} ${fromBase}`,
          meta: [`${radixResult.data.bits} ${t('radix.bits')}`],
        });
      } else {
        onStatus({ kind: 'error', label: radixResult.error });
      }
    }
  }, [tab, colorInput, colorFormats, radixInput, fromBase, radixResult, onStatus, onInputChange, t]);

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  const lightContrast = parsedColor
    ? contrastRatio(parsedColor, { r: 255, g: 255, b: 255, a: 1 })
    : null;
  const darkContrast = parsedColor
    ? contrastRatio(parsedColor, { r: 22, g: 22, b: 21, a: 1 })
    : null;
  const customContrast = parsedColor ? contrastRatio(parsedColor, parsedCustomBg) : null;

  return (
    <div
      className={
        mode === 'workspace'
          ? 'mx-auto flex min-h-0 w-full max-w-[720px] flex-1 flex-col gap-3 overflow-y-auto'
          : 'flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto'
      }
    >
      <div className="flex items-center justify-between rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'color', label: t('radix.mode.color') },
            { value: 'radix', label: t('radix.mode.radix') },
          ]}
        />
      </div>

      {tab === 'color' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label={t('radix.mode.color')}
              value={colorFormats?.hex ?? '#0F766E'}
              onChange={(e) => setColorInput(e.target.value)}
              className="h-9 w-11 shrink-0 cursor-pointer rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
            />
            <input
              type="text"
              value={colorInput}
              onChange={(e) => setColorInput(e.target.value)}
              data-testid="color-input"
              placeholder="#0F766E / rgb(...) / hsl(...) / oklch(...)"
              className="h-9 min-w-0 flex-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono text-[13px]"
            />
          </div>

          {colorFormats && (
            <>
              <div className="divide-y divide-[var(--border-subtle)] rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                {[
                  ['HEX', colorFormats.hex],
                  ['RGB', colorFormats.rgb],
                  ['HSL', colorFormats.hsl],
                  ['OKLCH', colorFormats.oklch],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    style={{ gridTemplateColumns: '76px 1fr auto' }}
                    className="group ts-hover-row grid h-8 items-center gap-2 px-2.5"
                  >
                    <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                      {label}
                    </span>
                    <span className="truncate font-mono-tabular text-[12px] text-[var(--text-primary)]">
                      {val}
                    </span>
                    <Button variant="ghost" size="xs" onClick={() => void copyText(val!)}>
                      <Copy size={11} />
                    </Button>
                  </div>
                ))}
              </div>

              {/* WCAG Contrast */}
              <div className="space-y-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-[var(--text-secondary)]">
                    {t('radix.contrast')}
                  </span>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="text-[var(--text-tertiary)]">{t('radix.bgCustom')}</span>
                    <input
                      type="text"
                      value={customBg}
                      onChange={(e) => setCustomBg(e.target.value)}
                      className="h-6 w-24 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 font-mono text-[11px]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  {[
                    { name: t('radix.bgLight'), c: lightContrast, bg: '#FFFFFF' },
                    { name: t('radix.bgDark'), c: darkContrast, bg: '#161615' },
                    { name: t('radix.bgCustomShort'), c: customContrast, bg: customBg },
                  ].map((item) => (
                    <div
                      key={item.name}
                      className="space-y-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-secondary)]">{item.name}</span>
                        <span
                          className="h-3 w-3 rounded-full border border-[var(--border-subtle)]"
                          style={{ backgroundColor: item.bg }}
                        />
                      </div>
                      <div className="font-mono-tabular text-[14px] font-semibold">
                        {item.c?.ratio ?? '-'} : 1
                      </div>
                      <div className="flex gap-1">
                        <Badge variant={item.c?.aaNormal ? 'success' : 'muted'}>AA</Badge>
                        <Badge variant={item.c?.aaaNormal ? 'success' : 'muted'}>AAA</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'radix' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={radixInput}
              onChange={(e) => setRadixInput(e.target.value)}
              data-testid="radix-input"
              placeholder={t('radix.input')}
              className="h-9 min-w-[160px] flex-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono-tabular text-[13px]"
            />
            <select
              aria-label={t('radix.fromBase')}
              value={fromBase}
              onChange={(e) => setFromBase(Number(e.target.value))}
              className="h-9 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
            >
              {[2, 8, 10, 16, 32, 36].map((b) => (
                <option key={b} value={b}>
                  {t('radix.basePrefix')} {b}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={2}
              max={36}
              value={customBase}
              onChange={(e) => setCustomBase(Math.min(36, Math.max(2, Number(e.target.value) || 2)))}
              aria-label={t('radix.customBase')}
              className="h-9 w-16 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono text-[12px]"
            />
          </div>

          {radixResult.ok ? (
            <div className="divide-y divide-[var(--border-subtle)] rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {[
                ['BIN (2)', radixResult.data.bin],
                ['OCT (8)', radixResult.data.oct],
                ['DEC (10)', radixResult.data.dec],
                ['HEX (16)', radixResult.data.hex],
                ['B36 (36)', radixResult.data.base36],
                [`B${customBase} (${customBase})`, radixResult.data.custom],
              ].map(([label, val]) => (
                <div
                  key={label}
                  style={{ gridTemplateColumns: '84px 1fr auto' }}
                  className="group ts-hover-row grid h-8 items-center gap-2 px-2.5"
                >
                  <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                    {label}
                  </span>
                  <span className="truncate font-mono-tabular text-[12px] text-[var(--text-primary)]">
                    {val}
                  </span>
                  <Button variant="ghost" size="xs" onClick={() => void copyText(val!)}>
                    <Copy size={11} />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="font-mono text-[12px] text-[var(--danger)]">{radixResult.error}</div>
          )}
        </div>
      )}
    </div>
  );
}
