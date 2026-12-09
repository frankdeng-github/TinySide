import { readStoredLocaleSafe } from '@/src/core/i18n/locale';

export default defineContentScript({
  registration: 'runtime',
  cssInjectionMode: 'ui',
  async main(ctx) {
    const win = window as unknown as { __tinysidePageRulerUnmount?: () => void };
    if (win.__tinysidePageRulerUnmount) {
      win.__tinysidePageRulerUnmount();
      return;
    }

    let pinnedRect: DOMRect | null = null;
    const locale = await readStoredLocaleSafe();
    const rulerLabel =
      locale === 'zh-CN'
        ? 'TinySide 标尺 · 点击固定锚点 · Esc 退出'
        : locale === 'zh-en'
          ? 'TinySide Ruler / 标尺 · Click pin / 点击固定 · Esc close / 退出'
          : 'TinySide Ruler · Click pin · Esc close';
    const gapWord = locale === 'zh-CN' ? '间距' : locale === 'zh-en' ? 'gap/间距' : 'gap';

    const ui = await createShadowRootUi(ctx, {
      name: 'tinyside-page-ruler',
      position: 'overlay',
      onMount(container) {
        const style = document.createElement('style');
        style.textContent = `
          :host { all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
          .ts-bar { position: fixed; top: 26px; right: 14px; pointer-events: auto; display: flex; align-items: center; gap: 8px; padding: 5px 10px; border-radius: 6px; background: #1C1C1A; color: #ECECEA; font-size: 11px; border: 1px solid rgba(255,255,255,0.12); }
          .ts-close { background: transparent; border: none; color: #2DD4BF; cursor: pointer; font-size: 11px; font-weight: 600; padding: 0 4px; }
          .ts-box { position: fixed; border: 1.5px solid #0F766E; background: rgba(15, 118, 110, 0.12); pointer-events: none; box-sizing: border-box; }
          .ts-pinned { position: fixed; border: 1.5px dashed #B42318; background: rgba(180, 35, 24, 0.08); pointer-events: none; box-sizing: border-box; }
          .ts-tip { position: fixed; padding: 3px 7px; border-radius: 4px; background: #1C1C1A; color: #FAFAF9; font-size: 11px; white-space: nowrap; pointer-events: none; }
          .ts-ruler-h { position: fixed; top: 0; left: 20px; right: 0; height: 20px; background: rgba(250,250,249,0.92); border-bottom: 1px solid rgba(28,28,26,0.18); pointer-events: none; }
          .ts-ruler-v { position: fixed; top: 20px; left: 0; bottom: 0; width: 20px; background: rgba(250,250,249,0.92); border-right: 1px solid rgba(28,28,26,0.18); pointer-events: none; }
        `;
        container.appendChild(style);

        const rulerH = document.createElement('div');
        rulerH.className = 'ts-ruler-h';
        const rulerV = document.createElement('div');
        rulerV.className = 'ts-ruler-v';
        const box = document.createElement('div');
        box.className = 'ts-box';
        const pinnedBox = document.createElement('div');
        pinnedBox.className = 'ts-pinned';
        pinnedBox.style.display = 'none';
        const tip = document.createElement('div');
        tip.className = 'ts-tip';
        tip.style.display = 'none';

        const bar = document.createElement('div');
        bar.className = 'ts-bar';
        const label = document.createElement('span');
        label.textContent = rulerLabel;
        const closeBtn = document.createElement('button');
        closeBtn.className = 'ts-close';
        closeBtn.textContent = '×';
        bar.append(label, closeBtn);

        container.append(rulerH, rulerV, pinnedBox, box, tip, bar);

        const onMove = (e: MouseEvent) => {
          const el = document.elementFromPoint(e.clientX, e.clientY);
          if (!el || el.tagName.toLowerCase() === 'tinyside-page-ruler') return;
          const r = el.getBoundingClientRect();
          box.style.left = `${r.left}px`;
          box.style.top = `${r.top}px`;
          box.style.width = `${r.width}px`;
          box.style.height = `${r.height}px`;

          let text = `${el.tagName.toLowerCase()} ${Math.round(r.width)} × ${Math.round(r.height)} px`;
          if (pinnedRect) {
            const dx = Math.round(Math.max(0, r.left - pinnedRect.right, pinnedRect.left - r.right));
            const dy = Math.round(Math.max(0, r.top - pinnedRect.bottom, pinnedRect.top - r.bottom));
            text += ` · ${gapWord} ${dx}×${dy}px`;
          }
          tip.textContent = text;
          tip.style.display = 'block';
          tip.style.left = `${Math.min(window.innerWidth - 220, Math.max(24, e.clientX + 12))}px`;
          tip.style.top = `${Math.min(window.innerHeight - 30, Math.max(24, e.clientY + 12))}px`;
        };

        const onClick = (e: MouseEvent) => {
          const el = document.elementFromPoint(e.clientX, e.clientY);
          if (!el || el.tagName.toLowerCase() === 'tinyside-page-ruler') return;
          e.preventDefault();
          e.stopPropagation();
          const r = el.getBoundingClientRect();
          pinnedRect = r;
          pinnedBox.style.display = 'block';
          pinnedBox.style.left = `${r.left}px`;
          pinnedBox.style.top = `${r.top}px`;
          pinnedBox.style.width = `${r.width}px`;
          pinnedBox.style.height = `${r.height}px`;
        };

        const cleanup = () => {
          window.removeEventListener('mousemove', onMove, true);
          window.removeEventListener('click', onClick, true);
          window.removeEventListener('keydown', onKeyDown, true);
          delete win.__tinysidePageRulerUnmount;
          ui.remove();
        };

        const onKeyDown = (e: KeyboardEvent) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            cleanup();
          }
        };

        closeBtn.addEventListener('click', cleanup);
        window.addEventListener('mousemove', onMove, true);
        window.addEventListener('click', onClick, true);
        window.addEventListener('keydown', onKeyDown, true);
        win.__tinysidePageRulerUnmount = cleanup;
      },
    });

    ui.mount();
  },
});
