import { Copy, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { Badge, Button, SegmentedControl, Switch } from '@/src/core/ui/primitives';
import {
  decodeSnowflake,
  generateNanoId,
  generatePassword,
  generateSnowflake,
  generateUuidV4,
  generateUuidV7,
} from './core';

export default function IdPasswordView({ initialInput, onStatus }: ToolViewProps) {
  const { t } = useT();
  const [tab, setTab] = useState<'ids' | 'snowflake' | 'password'>('ids');

  // IDs
  const [idKind, setIdKind] = useState<'uuid4' | 'uuid7' | 'nanoid'>('uuid4');
  const [ids, setIds] = useState<string[]>(() => [generateUuidV4(), generateUuidV4(), generateUuidV4()]);

  // Snowflake
  const [sfInput, setSfInput] = useState(() => initialInput ?? generateSnowflake());

  // Password
  const [pwLen, setPwLen] = useState(20);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [digits, setDigits] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [pwState, setPwState] = useState(() =>
    generatePassword({ length: 20, upper: true, lower: true, digits: true, symbols: true }),
  );

  const regenIds = (kind = idKind) => {
    const fn = kind === 'uuid4' ? generateUuidV4 : kind === 'uuid7' ? generateUuidV7 : () => generateNanoId(21);
    setIds(Array.from({ length: 5 }, fn));
  };

  const regenPw = () => {
    setPwState(generatePassword({ length: pwLen, upper, lower, digits, symbols }));
  };

  useEffect(() => {
    if (tab === 'ids') {
      onStatus({ kind: 'valid', label: idKind.toUpperCase(), meta: [`${ids.length} ${t('idpw.generated')}`] });
    } else if (tab === 'snowflake') {
      onStatus({ kind: 'valid', label: t('idpw.snowflake64') });
    } else {
      onStatus({ kind: 'valid', label: `${pwLen} ${t('common.chars')}`, meta: [`${pwState.entropyBits} bits`] });
    }
  }, [tab, idKind, ids.length, pwLen, pwState.entropyBits, onStatus, t]);

  const copyText = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  let sfDecoded: ReturnType<typeof decodeSnowflake> | null = null;
  try {
    if (/^\d{15,20}$/.test(sfInput.trim())) {
      sfDecoded = decodeSnowflake(sfInput);
    }
  } catch {
    sfDecoded = null;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'ids', label: t('idpw.tab.ids') },
            { value: 'snowflake', label: t('idpw.tab.snowflake') },
            { value: 'password', label: t('idpw.tab.password') },
          ]}
        />
      </div>

      {tab === 'ids' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <SegmentedControl
              value={idKind}
              onChange={(k) => {
                setIdKind(k);
                regenIds(k);
              }}
              options={[
                { value: 'uuid4', label: 'UUID v4' },
                { value: 'uuid7', label: 'UUID v7' },
                { value: 'nanoid', label: 'NanoID' },
              ]}
            />
            <Button variant="primary" size="xs" onClick={() => regenIds()}>
              <RefreshCw size={12} />
              {t('idpw.generate')}
            </Button>
          </div>

          <div className="divide-y divide-[var(--border-subtle)] rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {ids.map((id, i) => (
              <div key={i} className="flex h-9 items-center justify-between gap-2 px-2.5">
                <span className="truncate font-mono text-[12px]">{id}</span>
                <Button variant="ghost" size="xs" onClick={() => void copyText(id)}>
                  <Copy size={11} />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'snowflake' && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={sfInput}
              onChange={(e) => setSfInput(e.target.value)}
              className="h-9 min-w-0 flex-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono-tabular text-[13px]"
            />
            <Button
              variant="primary"
              size="sm"
              onClick={() => setSfInput(generateSnowflake())}
            >
              <RefreshCw size={12} />
            </Button>
          </div>

          {sfDecoded && (
            <div className="divide-y divide-[var(--border-subtle)] rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[12px]">
              {[
                [t('idpw.sf.iso'), sfDecoded.iso],
                [t('idpw.sf.datacenter'), String(sfDecoded.datacenterId)],
                [t('idpw.sf.worker'), String(sfDecoded.workerId)],
                [t('idpw.sf.sequence'), String(sfDecoded.sequence)],
              ].map(([k, v]) => (
                <div key={k} className="flex h-8 items-center justify-between px-2.5">
                  <span className="text-[var(--text-secondary)]">{k}</span>
                  <span className="font-mono-tabular">{v}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'password' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
            <code className="min-w-0 flex-1 break-all font-mono text-[13px]">
              {pwState.password}
            </code>
            <div className="flex shrink-0 items-center gap-1">
              <Button variant="ghost" size="xs" onClick={() => void copyText(pwState.password)}>
                <Copy size={12} />
              </Button>
              <Button variant="primary" size="xs" onClick={regenPw}>
                <RefreshCw size={12} />
              </Button>
            </div>
          </div>

          <div className="space-y-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-[12px]">
            <div className="flex items-center justify-between">
              <span>
                {t('idpw.length')}: <strong className="font-mono-tabular">{pwLen}</strong>
              </span>
              <Badge variant="accent">
                {t('idpw.entropy')}: {pwState.entropyBits} bits
              </Badge>
            </div>
            <input
              type="range"
              min={6}
              max={64}
              value={pwLen}
              onChange={(e) => {
                const len = Number(e.target.value);
                setPwLen(len);
                setPwState(generatePassword({ length: len, upper, lower, digits, symbols }));
              }}
              className="w-full"
            />
            <div className="grid grid-cols-2 gap-2 pt-1">
              {[
                { label: 'A-Z', val: upper, set: setUpper },
                { label: 'a-z', val: lower, set: setLower },
                { label: '0-9', val: digits, set: setDigits },
                { label: '!@#$', val: symbols, set: setSymbols },
              ].map((opt) => (
                <label key={opt.label} className="flex items-center justify-between">
                  <span className="font-mono">{opt.label}</span>
                  <Switch
                    checked={opt.val}
                    onCheckedChange={(v) => {
                      opt.set(v);
                      setPwState(
                        generatePassword({
                          length: pwLen,
                          upper: opt.label === 'A-Z' ? v : upper,
                          lower: opt.label === 'a-z' ? v : lower,
                          digits: opt.label === '0-9' ? v : digits,
                          symbols: opt.label === '!@#$' ? v : symbols,
                        }),
                      );
                    }}
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
