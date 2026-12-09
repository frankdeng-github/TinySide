import { Copy, Download, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { deleteNote, listNotes, saveNote, type NoteRecord } from '@/src/core/storage/db';
import { cn } from '@/src/core/ui/cn';
import { Button, SegmentedControl } from '@/src/core/ui/primitives';
import { SafeHtml } from '@/src/core/ui/SafeHtml';
import { SplitPane } from '@/src/core/ui/SplitPane';
import { htmlToMarkdown, markdownToSafeHtml } from './core';

const DEFAULT_NOTE: NoteRecord = {
  id: 'welcome',
  title: 'TinySide Notes',
  folder: 'General',
  content: '# TinySide Notes\n\n- Local IndexedDB storage\n- Live **Markdown** preview\n\n```ts\nconsole.log("TinySide");\n```',
  updatedAt: Date.now(),
};

export default function MarkdownNotesView({ mode, onStatus }: ToolViewProps) {
  const { t } = useT();
  const [tab, setTab] = useState<'notes' | 'html2md'>('notes');
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [activeId, setActiveId] = useState('welcome');
  const [htmlInput, setHtmlInput] = useState('<h2>Hello</h2><p>Convert <strong>HTML</strong> to Markdown.</p>');

  useEffect(() => {
    void listNotes().then((list) => {
      if (list.length === 0) {
        void saveNote(DEFAULT_NOTE).then(() => setNotes([DEFAULT_NOTE]));
      } else {
        setNotes(list);
        setActiveId(list[0]!.id);
      }
    });
  }, []);

  const active = notes.find((n) => n.id === activeId) ?? notes[0] ?? null;
  const renderedHtml = useMemo(() => markdownToSafeHtml(active?.content ?? ''), [active?.content]);
  const convertedMd = useMemo(() => htmlToMarkdown(htmlInput), [htmlInput]);

  useEffect(() => {
    if (tab === 'notes') {
      onStatus({ kind: 'valid', label: active?.title ?? t('notes.tab.notes'), meta: [`${notes.length} ${t('notes.count')}`] });
    } else {
      onStatus({ kind: 'valid', label: t('notes.tab.html2md') });
    }
  }, [tab, active?.title, notes.length, onStatus, t]);

  const updateActive = (patch: Partial<NoteRecord>) => {
    if (!active) return;
    const next = { ...active, ...patch, updatedAt: Date.now() };
    setNotes((prev) => prev.map((n) => (n.id === active.id ? next : n)));
    void saveNote(next);
  };

  const createNew = () => {
    const id = `note-${Date.now()}`;
    const item: NoteRecord = {
      id,
      title: 'Untitled',
      folder: 'General',
      content: '# Untitled\n\n',
      updatedAt: Date.now(),
    };
    setNotes((prev) => [item, ...prev]);
    setActiveId(id);
    void saveNote(item);
  };

  const removeActive = () => {
    if (!active) return;
    void deleteNote(active.id);
    const rest = notes.filter((n) => n.id !== active.id);
    setNotes(rest);
    if (rest[0]) setActiveId(rest[0].id);
  };

  const exportMd = () => {
    if (!active) return;
    const blob = new Blob([active.content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${active.title.toLowerCase().replace(/\s+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportAll = () => {
    const blob = new Blob([JSON.stringify(notes, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tinyside-notes.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyText = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'notes', label: t('notes.tab.notes') },
            { value: 'html2md', label: t('notes.tab.html2md') },
          ]}
        />
        {tab === 'notes' && (
          <div className="flex items-center gap-1">
            <Button variant="primary" size="xs" onClick={createNew}>
              <Plus size={12} />
              {t('notes.new')}
            </Button>
            <Button variant="secondary" size="xs" disabled={!active} onClick={exportMd}>
              <Download size={12} />
              {t('notes.exportMd')}
            </Button>
            <Button variant="ghost" size="xs" onClick={exportAll}>
              {t('notes.exportAll')}
            </Button>
          </div>
        )}
      </div>

      {tab === 'notes' ? (
        <div className="flex min-h-0 flex-1 gap-2">
          {mode === 'workspace' && (
            <div className="w-[170px] shrink-0 space-y-1 overflow-y-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5">
              {notes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setActiveId(n.id)}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between rounded-[6px] px-2 py-1.5 text-left text-[12px]',
                    n.id === active?.id
                      ? 'bg-[var(--accent-soft)] font-medium text-[var(--accent)]'
                      : 'hover:bg-[var(--bg-muted)]',
                  )}
                >
                  <span className="truncate">{n.title}</span>
                </button>
              ))}
            </div>
          )}

          {active && (
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={active.title}
                  onChange={(e) => updateActive({ title: e.target.value })}
                  className="h-7 min-w-0 flex-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px] font-medium"
                />
                <Button variant="ghost" size="xs" onClick={removeActive} title={t('common.delete')}>
                  <Trash2 size={12} />
                </Button>
              </div>
              <SplitPane
                mode={mode}
                left={
                  <textarea
                    value={active.content}
                    onChange={(e) => updateActive({ content: e.target.value })}
                    className="h-full w-full resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 font-mono text-[12px] focus:outline-none"
                  />
                }
                right={
                  <div className="h-full overflow-auto rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-[13px] [&_h1]:mb-2 [&_h1]:text-[16px] [&_h1]:font-semibold [&_pre]:rounded [&_pre]:bg-[var(--bg-muted)] [&_pre]:p-2 [&_ul]:list-disc [&_ul]:pl-5">
                    <SafeHtml html={renderedHtml} />
                  </div>
                }
              />
            </div>
          )}
        </div>
      ) : (
        <SplitPane
          mode={mode}
          left={
            <textarea
              value={htmlInput}
              onChange={(e) => setHtmlInput(e.target.value)}
              className="h-full w-full resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 font-mono text-[12px] focus:outline-none"
            />
          }
          right={
            <div className="flex h-full flex-col gap-1">
              <div className="flex justify-end">
                <Button variant="ghost" size="xs" onClick={() => void copyText(convertedMd)}>
                  <Copy size={12} />
                </Button>
              </div>
              <pre className="min-h-0 flex-1 overflow-auto rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 font-mono text-[12px] whitespace-pre-wrap">
                {convertedMd}
              </pre>
            </div>
          }
        />
      )}
    </div>
  );
}
