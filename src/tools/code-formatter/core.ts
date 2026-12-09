import { parse as losslessParse, stringify as losslessStringify } from 'lossless-json';

export type CodeLanguage = 'js' | 'ts' | 'css' | 'html' | 'xml' | 'sql' | 'json';
export type CodeIndent = 2 | 4 | '\t';

const ALLOWED_LANGS = new Set<CodeLanguage>(['js', 'ts', 'css', 'html', 'xml', 'sql', 'json']);

export type CodeFormatResult =
  | { ok: true; text: string; elapsedMs: number }
  | { ok: false; error: string };

function formatXml(xml: string, indent: CodeIndent): string {
  const padUnit = indent === '\t' ? '\t' : ' '.repeat(indent);
  const tokens = xml.replace(/>\s*</g, '><').trim().split(/(<[^>]+>)/g).filter(Boolean);
  let depth = 0;
  const lines: string[] = [];

  for (const tok of tokens) {
    if (tok.startsWith('</')) {
      depth = Math.max(0, depth - 1);
      lines.push(`${padUnit.repeat(depth)}${tok}`);
    } else if (tok.startsWith('<') && !tok.startsWith('<?') && !tok.startsWith('<!') && !tok.endsWith('/>')) {
      lines.push(`${padUnit.repeat(depth)}${tok}`);
      depth++;
    } else {
      lines.push(`${padUnit.repeat(depth)}${tok.trim()}`);
    }
  }
  return lines.join('\n');
}

export async function formatCode(
  input: string,
  lang: CodeLanguage,
  indent: CodeIndent = 2,
): Promise<CodeFormatResult> {
  if (!ALLOWED_LANGS.has(lang)) {
    return { ok: false, error: `Unsupported language: ${String(lang)}` };
  }
  const start = performance.now();
  try {
    const useTabs = indent === '\t';
    const tabWidth = indent === '\t' ? 2 : indent;

    if (lang === 'json') {
      const parsed = losslessParse(input);
      const text = losslessStringify(parsed, undefined, indent) ?? '';
      return { ok: true, text, elapsedMs: performance.now() - start };
    }

    if (lang === 'xml') {
      return { ok: true, text: formatXml(input, indent), elapsedMs: performance.now() - start };
    }

    if (lang === 'sql') {
      const { format } = await import('sql-formatter');
      const text = format(input, { tabWidth, useTabs });
      return { ok: true, text, elapsedMs: performance.now() - start };
    }

    const prettier = await import('prettier/standalone');
    if (lang === 'js' || lang === 'ts') {
      const [babel, ts, estree] = await Promise.all([
        import('prettier/plugins/babel'),
        import('prettier/plugins/typescript'),
        import('prettier/plugins/estree'),
      ]);
      const text = await prettier.format(input, {
        parser: lang === 'ts' ? 'typescript' : 'babel',
        plugins: [babel.default, ts.default, estree.default],
        tabWidth,
        useTabs,
      });
      return { ok: true, text: text.trimEnd(), elapsedMs: performance.now() - start };
    }

    if (lang === 'css') {
      const postcss = await import('prettier/plugins/postcss');
      const text = await prettier.format(input, {
        parser: 'css',
        plugins: [postcss.default],
        tabWidth,
        useTabs,
      });
      return { ok: true, text: text.trimEnd(), elapsedMs: performance.now() - start };
    }

    const html = await import('prettier/plugins/html');
    const text = await prettier.format(input, {
      parser: 'html',
      plugins: [html.default],
      tabWidth,
      useTabs,
    });
    return { ok: true, text: text.trimEnd(), elapsedMs: performance.now() - start };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function minifyCode(input: string, lang: CodeLanguage): CodeFormatResult {
  if (!ALLOWED_LANGS.has(lang)) {
    return { ok: false, error: `Unsupported language: ${String(lang)}` };
  }
  const start = performance.now();
  try {
    if (lang === 'json') {
      const parsed = losslessParse(input);
      const text = losslessStringify(parsed) ?? '';
      return { ok: true, text, elapsedMs: performance.now() - start };
    }
    if (lang === 'html' || lang === 'xml') {
      const text = input
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/>\s+</g, '><')
        .trim();
      return { ok: true, text, elapsedMs: performance.now() - start };
    }
    if (lang === 'css') {
      const text = input
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\s*([{}:;,])\s*/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
      return { ok: true, text, elapsedMs: performance.now() - start };
    }
    // Safe whitespace collapse for SQL / JS / TS
    const text = input.replace(/\s+/g, ' ').trim();
    return { ok: true, text, elapsedMs: performance.now() - start };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
