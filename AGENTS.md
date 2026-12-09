# TinySide 小锦囊 — Architecture & Engineering Rules

## 1. Tech Stack (Locked)
- **Framework:** WXT (Manifest V3, Vite-based, Chromium only: Chrome / Edge)
- **UI:** React 19 + TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) + Tailwind CSS v4 + shadcn/ui (Radix UI) + Lucide Icons + Sonner + cmdk
- **Editor:** CodeMirror 6 (DO NOT install Monaco Editor)
- **Validation & Storage:** Zod + `wxt/utils/storage` + Dexie (IndexedDB for drafts & large handoff payloads)
- **Messaging:** `@webext-core/messaging` (DO NOT use raw `chrome.runtime.sendMessage`)
- **Testing:** Vitest + `@testing-library/react` + Playwright

## 2. Hard Architectural Boundaries
1. **Strict Tool Isolation:** Every tool lives exclusively in `src/tools/<tool-id>/`. Cross-tool imports (`src/tools/a` -> `src/tools/b`) are strictly forbidden and enforced by `eslint-plugin-boundaries`. Shared utilities must live in `src/core/` or `src/utils/`.
2. **Declarative Registration:** Every tool MUST export a default `ToolPlugin` from `src/tools/<tool-id>/index.ts`. Views MUST be dynamically imported via `loadComponent: () => import('./view')` for automatic code splitting.
3. **Dual-Mode Layout:** Every `view.tsx` MUST accept `ToolViewProps` and adapt cleanly to both `mode === 'sidepanel'` (compact vertical) and `mode === 'workspace'` (split horizontal).
4. **Heavy Compute Offloading:** Any parsing/formatting/diffing/encoding that may process payloads over 100KB MUST run inside a dedicated Vite Web Worker (`new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })`) wrapped with `src/core/workers/rpc.ts`.
5. **Bilingual i18n Contract:** Every user-facing string MUST come from `src/core/i18n/` (`dict.en.ts` and `dict.zh-CN.ts` with identical TypeScript keys).

## 3. Manifest V3 & Security Compliance
- NEVER use `eval`, `new Function`, or inline `<script>` tags.
- NEVER store persistent runtime state in Service Worker global variables (`entrypoints/background.ts`).
- NEVER inject unisolated styles into host web pages; ALL Content Script UIs MUST use WXT `createShadowRootUi` with `registration: 'runtime'`.
- NEVER use `dangerouslySetInnerHTML` or `.innerHTML` directly (outside `src/core/ui/SafeHtml.tsx`).
- Keep `manifest.permissions` minimal (`storage`, `sidePanel`, `contextMenus`, `activeTab`, `scripting`, `offscreen`); declare site permissions in `optional_host_permissions`.

## 4. Motion & Interaction Rules (Emil Frequency Gate)
- High-frequency actions (`Cmd/Ctrl+K` command palette, tool switching, tab switching, keyboard shortcuts) MUST have **zero animation**.
- Use composited properties only (`transform`, `opacity`). NEVER use `transition: all`.
- No perpetual loops (pulse, float, shimmer) on idle/active UI.
- Gate `:hover` with `@media (hover: hover) and (pointer: fine)` and respect `@media (prefers-reduced-motion: reduce)`.

## 5. Performance Budgets
- 10MB JSON Worker parse + format: `<= 1500 ms`; max main-thread single task: `<= 250 ms` (0 `>50ms` longtasks during Worker phase); exact 18+ digit BigInt round-trip.

## 6. Temp Files & Definition of Done
- NEVER hardcode `/tmp/...`; use `$TMPDIR` (`/mnt/data/frank/tmp`) for scratch. Put verification screenshots in `outputs/` (gitignored).
- Before declaring any task complete, run and ensure zero errors:
  1. `pnpm typecheck`
  2. `pnpm lint`
  3. `pnpm test`
  4. `pnpm build`
- Every new tool MUST include unit tests in `src/tools/<tool-id>/__tests__/` covering core logic and `detect()` heuristics.
