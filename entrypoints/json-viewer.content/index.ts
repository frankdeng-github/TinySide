import { isLosslessNumber, parse as losslessParse, stringify as losslessStringify } from 'lossless-json';
import { readStoredLocaleSafe } from '@/src/core/i18n/locale';

const MAX_INLINE_BYTES = 5 * 1024 * 1024; // 5 MB

function detectRawJson(): string | null {
  const ct = (document.contentType || '').toLowerCase();
  const body = document.body;
  if (!body) return null;

  const isJsonContentType = ct.includes('application/json') || ct.includes('+json');
  const pre = body.children.length === 1 && body.firstElementChild?.tagName === 'PRE'
    ? (body.firstElementChild as HTMLPreElement)
    : null;

  if (isJsonContentType) {
    const raw = (pre ? pre.textContent : body.innerText) ?? '';
    const trimmed = raw.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) return trimmed;
    return null;
  }

  if (pre) {
    const trimmed = (pre.textContent ?? '').trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      return trimmed;
    }
  }

  return null;
}

function formatLossless(raw: string): { ok: true; text: string } | { ok: false } {
  try {
    const parsed = losslessParse(raw);
    const formatted = losslessStringify(
      parsed,
      (_key, value) => (isLosslessNumber(value) ? value : value),
      2,
    );
    return formatted !== undefined ? { ok: true, text: formatted } : { ok: false };
  } catch {
    return { ok: false };
  }
}

export default defineContentScript({
  registration: 'runtime',
  cssInjectionMode: 'ui',
  async main(ctx) {
    const win = window as unknown as { __tinysideJsonViewerMounted?: boolean };
    if (win.__tinysideJsonViewerMounted) return;

    const raw = detectRawJson();
    if (!raw) return;

    win.__tinysideJsonViewerMounted = true;

    const bytes = new TextEncoder().encode(raw).byteLength;
    const preEl = document.body.querySelector('pre');
    let formattedText: string | null = null;
    if (bytes <= MAX_INLINE_BYTES) {
      const res = formatLossless(raw);
      if (!res.ok) return;
      formattedText = res.text;
    }

    const locale = await readStoredLocaleSafe();
    const labels =
      locale === 'zh-CN'
        ? { formatted: '已美化', raw: '原文', copy: '复制', copied: '已复制' }
        : locale === 'zh-en'
          ? {
              formatted: '已美化 / Formatted',
              raw: '原文 / Raw',
              copy: '复制 / Copy',
              copied: '已复制 / Copied',
            }
          : { formatted: 'Formatted', raw: 'Raw', copy: 'Copy', copied: 'Copied' };

    const ui = await createShadowRootUi(ctx, {
      name: 'tinyside-json-viewer',
      position: 'inline',
      anchor: 'body',
      onMount(container) {
        if (preEl) {
          preEl.style.display = 'none';
        }

        const style = document.createElement('style');
        style.textContent = `
          :host { all: initial; display: block; font-family: ui-sans-serif, system-ui, sans-serif; }
          .ts-wrap { background: #FAFAF9; color: #1C1C1A; min-height: 100vh; padding: 12px 16px; box-sizing: border-box; }
          .ts-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px; background: #FFFFFF; border: 1px solid rgba(28,28,26,0.09); border-radius: 8px; margin-bottom: 12px; }
          .ts-brand { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; }
          .ts-dot { width: 8px; height: 8px; border-radius: 999px; background: #0F766E; }
          .ts-actions { display: flex; align-items: center; gap: 6px; }
          .ts-btn { height: 28px; padding: 0 10px; border-radius: 6px; border: 1px solid rgba(28,28,26,0.12); background: #FFFFFF; color: #1C1C1A; font-size: 12px; font-weight: 500; cursor: pointer; }
          .ts-btn:hover { background: #F4F4F3; }
          .ts-btn-primary { background: #0F766E; color: #FFFFFF; border-color: #0F766E; }
          .ts-btn-primary:hover { background: #0D645D; }
          .ts-pre { margin: 0; padding: 14px; background: #FFFFFF; border: 1px solid rgba(28,28,26,0.09); border-radius: 8px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; line-height: 1.55; overflow-x: auto; white-space: pre; }
        `;
        container.appendChild(style);

        const wrap = document.createElement('div');
        wrap.className = 'ts-wrap';

        const bar = document.createElement('div');
        bar.className = 'ts-bar';

        const brand = document.createElement('div');
        brand.className = 'ts-brand';
        const dot = document.createElement('span');
        dot.className = 'ts-dot';
        const title = document.createElement('span');
        title.textContent = `TinySide JSON (${(bytes / 1024).toFixed(1)} KB)`;
        brand.append(dot, title);

        const actions = document.createElement('div');
        actions.className = 'ts-actions';

        let showingRaw = formattedText === null;
        const toggleBtn = document.createElement('button');
        toggleBtn.className = 'ts-btn';
        toggleBtn.textContent = showingRaw ? labels.formatted : labels.raw;
        toggleBtn.disabled = formattedText === null;

        const copyBtn = document.createElement('button');
        copyBtn.className = 'ts-btn ts-btn-primary';
        copyBtn.textContent = labels.copy;

        actions.append(toggleBtn, copyBtn);
        bar.append(brand, actions);

        const code = document.createElement('pre');
        code.className = 'ts-pre';
        code.textContent = showingRaw ? raw : (formattedText ?? raw);

        toggleBtn.addEventListener('click', () => {
          showingRaw = !showingRaw;
          toggleBtn.textContent = showingRaw ? labels.formatted : labels.raw;
          code.textContent = showingRaw ? raw : (formattedText ?? raw);
        });

        copyBtn.addEventListener('click', () => {
          void navigator.clipboard.writeText(code.textContent ?? '').then(() => {
            copyBtn.textContent = labels.copied;
            setTimeout(() => {
              copyBtn.textContent = labels.copy;
            }, 1200);
          });
        });

        wrap.append(bar, code);
        container.appendChild(wrap);
      },
      onRemove() {
        if (preEl) {
          preEl.style.display = '';
        }
        win.__tinysideJsonViewerMounted = false;
      },
    });

    ui.mount();
  },
});
