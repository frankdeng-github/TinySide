import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { json } from '@codemirror/lang-json';
import {
  defaultHighlightStyle,
  foldGutter,
  foldKeymap,
  syntaxHighlighting,
} from '@codemirror/language';
import { searchKeymap } from '@codemirror/search';
import { Compartment, EditorState, RangeSetBuilder, type Extension } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  keymap,
  lineNumbers,
  placeholder as cmPlaceholder,
  type DecorationSet,
  type ViewUpdate,
} from '@codemirror/view';
import { useEffect, useMemo, useRef } from 'react';
import { cn } from './cn';

const LARGE_MODE_THRESHOLD = 2 * 1024 * 1024; // 2 MB

class BigIntBadgeWidget extends WidgetType {
  toDOM() {
    const span = document.createElement('span');
    span.textContent = 'BigInt';
    span.className = 'ts-cm-bigint-badge';
    return span;
  }
}

const bigIntHighlighter = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = this.build(view);
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = this.build(update.view);
      }
    }
    build(view: EditorView) {
      const builder = new RangeSetBuilder<Decoration>();
      const regex = /:\s*(-?\d{16,})\b/g;
      for (const { from, to } of view.visibleRanges) {
        const text = view.state.doc.sliceString(from, to);
        let match: RegExpExecArray | null;
        while ((match = regex.exec(text)) !== null) {
          const numStr = match[1];
          if (!numStr) continue;
          try {
            const val = BigInt(numStr);
            if (val > BigInt(Number.MAX_SAFE_INTEGER) || val < BigInt(Number.MIN_SAFE_INTEGER)) {
              const pos = from + match.index + match[0].length;
              builder.add(pos, pos, Decoration.widget({ widget: new BigIntBadgeWidget(), side: 1 }));
            }
          } catch {
            // ignore
          }
        }
      }
      return builder.finish();
    }
  },
  { decorations: (v) => v.decorations },
);

const baseTheme = EditorView.theme({
  '&': {
    height: '100%',
    fontSize: '12px',
    fontFamily: 'var(--font-mono)',
    backgroundColor: 'var(--bg-surface)',
    color: 'var(--text-primary)',
  },
  '.cm-scroller': {
    overflow: 'auto',
    fontFamily: 'var(--font-mono)',
  },
  '.cm-gutters': {
    backgroundColor: 'var(--bg-canvas)',
    color: 'var(--text-tertiary)',
    borderRight: '1px solid var(--border-subtle)',
    fontSize: '11px',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'var(--bg-muted)',
  },
  '.cm-activeLine': {
    backgroundColor: 'rgba(15, 118, 110, 0.04)',
  },
  '.cm-cursor': {
    borderLeftColor: 'var(--accent)',
  },
  '.ts-cm-bigint-badge': {
    marginLeft: '6px',
    padding: '1px 5px',
    borderRadius: '4px',
    fontSize: '10px',
    fontFamily: 'var(--font-sans)',
    backgroundColor: 'var(--accent-soft)',
    color: 'var(--accent)',
    verticalAlign: 'middle',
  },
});

export interface CodeEditorProps {
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  language?: 'json' | 'plain';
  placeholder?: string;
  highlightBigInt?: boolean;
  className?: string;
  'data-testid'?: string;
}

export function CodeEditor({
  value,
  onChange,
  readOnly = false,
  language = 'json',
  placeholder,
  highlightBigInt = false,
  className,
  'data-testid': testId,
}: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const langCompartment = useMemo(() => new Compartment(), []);
  const readOnlyCompartment = useMemo(() => new Compartment(), []);

  const isLarge = value.length > LARGE_MODE_THRESHOLD;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const extensions: Extension[] = [
      lineNumbers(),
      history(),
      keymap.of([...defaultKeymap, ...historyKeymap, ...foldKeymap, ...searchKeymap]),
      baseTheme,
      readOnlyCompartment.of(EditorState.readOnly.of(readOnly)),
      langCompartment.of(
        language === 'json' && !isLarge
          ? [json(), foldGutter(), syntaxHighlighting(defaultHighlightStyle)]
          : [],
      ),
      EditorView.updateListener.of((update) => {
        if (update.docChanged && onChangeRef.current) {
          onChangeRef.current(update.state.doc.toString());
        }
      }),
    ];

    if (placeholder) {
      extensions.push(cmPlaceholder(placeholder));
    }
    if (highlightBigInt && !isLarge) {
      extensions.push(bigIntHighlighter);
    }

    const view = new EditorView({
      state: EditorState.create({ doc: value, extensions }),
      parent: host,
    });
    viewRef.current = view;
    (host as unknown as { __cmView?: EditorView }).__cmView = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external value updates
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  // Sync language / largeMode
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: langCompartment.reconfigure(
        language === 'json' && !isLarge
          ? [json(), foldGutter(), syntaxHighlighting(defaultHighlightStyle)]
          : [],
      ),
    });
  }, [language, isLarge, langCompartment]);

  // Sync readOnly
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: readOnlyCompartment.reconfigure(EditorState.readOnly.of(readOnly)),
    });
  }, [readOnly, readOnlyCompartment]);

  return (
    <div
      ref={hostRef}
      data-testid={testId}
      className={cn(
        'h-full w-full overflow-hidden rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]',
        className,
      )}
    />
  );
}
