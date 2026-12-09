# DESIGN.md — TinySide 小锦囊 · Unified Visual & Interaction Contract

> Single source of truth shared by **Google Stitch** (Part A) and **Emil Kowalski Design Engineering Skills** (Parts B & C).

---

## Part A: Visual System (Stitch & Tailwind)

### 1. Atmosphere & Product Intent
- **Product:** TinySide (小锦囊) — a Chromium browser extension that packs 24 everyday and developer tools (JSON formatter, timestamp converter, encoders, screenshot, color picker, QR, AI assistant) into the browser Side Panel, a 380px launcher popup and a wide Workspace tab.
- **Density:** Dense. Designed for a ~380px wide side panel first, then expanded to a split-pane wide Workspace.
- **Aesthetic Direction:** Raycast / Linear-grade precision utility. Neutral warm-gray canvas, 1px hairline borders, compact rows, monospace for data. Calm, quiet, tool-like. One restrained accent color. Light and dark themes are equal citizens.

### 2. Color Palette

Light theme:

| Token | Descriptive Name | Hex | Functional Role |
| --- | --- | --- | --- |
| `--bg-canvas` | Warm Paper | `#FAFAF9` | Panel / page background |
| `--bg-surface` | Pure Surface | `#FFFFFF` | Cards, editor, inputs |
| `--bg-muted` | Stone Wash | `#F4F4F3` | Toolbar strips, hover rows, segmented control track |
| `--text-primary` | Deep Ink | `#1C1C1A` | Primary copy |
| `--text-secondary` | Muted Stone | `#5F5E5A` | Labels, metadata |
| `--text-tertiary` | Faint Stone | `#8F8E89` | Placeholders, disabled, "Coming soon" |
| `--border-subtle` | Hairline | `rgba(28, 28, 26, 0.09)` | 1px separators, card outlines |
| `--accent` | Signal Teal | `#0F766E` | Primary action, active tab indicator, focus ring |
| `--accent-soft` | Teal Mist | `#E6F2F0` | Selected row, active chip background |
| `--danger` | Brick | `#B42318` | Parse errors, expired JWT |
| `--success` | Moss | `#2F7D32` | Valid JSON badge, copied state |

Dark theme:

| Token | Hex |
| --- | --- |
| `--bg-canvas` | `#161615` |
| `--bg-surface` | `#1E1E1C` |
| `--bg-muted` | `#262624` |
| `--text-primary` | `#ECECEA` |
| `--text-secondary` | `#A3A29D` |
| `--text-tertiary` | `#6E6D69` |
| `--border-subtle` | `rgba(236, 236, 234, 0.08)` |
| `--accent` | `#2DD4BF` |
| `--accent-soft` | `rgba(45, 212, 191, 0.12)` |

Category dot colors (low saturation, 6px dots only, never fills): Dev `#4F6D8F`, Encode `#7A5C8E`, Time `#8A6A3B`, Page `#3F7A5C`, Media `#9A5B4F`, Data `#5B6B7A`, AI `#6B5FA8`.

### 3. Typography
- **UI Font:** `Inter` variable (bundled locally in the extension, no CDN), fallback to system UI. Chinese falls back to `PingFang SC`, `Microsoft YaHei`, `Noto Sans SC`.
- **Monospace Font:** `JetBrains Mono` (bundled locally) for JSON, timestamps, IDs, hashes.
- **Scale:** 11px meta, 12px labels, 13px body (default in side panel), 14px section titles, 16px page title. Workspace may use 14px body.
- **Rules:** `tabular-nums` on all numbers and timestamps; tight tracking (-0.01em) on titles; no font sizes above 20px anywhere inside the extension.

### 4. Shape, Spacing & Elevation
- 4px spacing grid. Row height 32px (compact list), 28px toolbar buttons, 36px primary inputs.
- Radius: 6px controls, 8px cards, 10px popovers/dialogs. No pill-shaped big buttons.
- Elevation: borders first; shadows only on floating layers (command palette, popovers): `0 8px 24px rgba(0,0,0,0.12)`.
- Icons: Lucide, 16px, 1.5px stroke, `--text-secondary` by default.

### 5. Layout Patterns
- **Side Panel (~380px):** top bar (logo mark + tool name + search trigger `⌘K` hint + "open in tab" + settings), tool tabs/toolbar strip, vertically stacked input → output panes, sticky bottom status bar (size, valid/invalid, elapsed ms).
- **Popup (380×520):** search field on top, "Favorites" grid (4 columns of compact tiles), "All tools" grouped list, footer with "Open Side Panel" primary action and shortcut hint `Alt+Shift+S`.
- **Workspace (≥1280px):** left 220px tool rail grouped by category, main area with resizable horizontal split (input | output), top toolbar.
- **Command Palette:** centered 560px dialog (full width minus 16px inside side panel), input + grouped results, right-aligned shortcut hints, "Detected" group pinned on top when pasted text matches a tool.
- **Coming soon tools:** visible but disabled; `--text-tertiary`, small "Soon" tag, not focusable as actions.

### 6. Visual Anti-Patterns (Never Do)
- No purple/neon glow gradients, no glassmorphism blur stacks, no pure `#000000` backgrounds, no emojis as UI icons.
- No fake metrics or cliché copy ("Elevate", "Seamless", "Unleash", "Supercharge").
- No large hero illustrations inside the tool UI. No drop shadows on every card.
- Collapse Workspace split into vertical stack below 768px; minimum 28px hit target for dense toolbar icons with 4px invisible padding.

---

## Part B: Interaction & Motion System (Emil Design Engineering)

> **Precedence:** This section overrides any generic or perpetual-motion rules from visual generators.

### 1. UI Primitives Policy
- Dialog / Popover / DropdownMenu / Tooltip / Tabs / Switch: Radix UI via shadcn/ui.
- Command palette: `cmdk`.
- Settings drawer: Radix Dialog styled as a side sheet (no Vaul needed for desktop extension).
- Toasts: `Sonner` (copied, saved, permission granted/denied).

### 2. Frequency Gate
| Interaction | Rule |
| --- | --- |
| Command palette open/close, tool switch, tab switch, keyboard shortcuts | **No animation.** Instant. |
| Hover rows, copy button feedback, toggles | Instant or `<= 120ms` color/opacity only. |
| Settings drawer, popovers, dialogs, toasts | `ease-out`, `160–220ms`. |
| First-run empty → populated | Subtle opacity only. |

### 3. Motion Tokens & Hard Rules
- `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`; `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`.
- Composited properties only (`transform`, `opacity`). Never `transition: all`.
- No perpetual loops. Skeletons only for loading > 300ms.
- Primary buttons `scale(0.97)` on `:active`. Popovers scale from `0.96` with trigger-anchored `transform-origin`.
- Gate hover with `@media (hover: hover) and (pointer: fine)`; respect `prefers-reduced-motion`.
- Focus ring: 2px `--accent` outline with 2px offset, visible on keyboard focus only (`:focus-visible`).

---

## Part C: Learned Taste Log

- **Popup (380×560):** Render flush at 380×560 with zero mobile-frame dead space; default Favorites contain only `ready` tools (`soon` tools appear only in All Tools). *Why:* Avoids wasted vertical space and keeps Favorites actionable.
- **Command Palette ("Detected"):** Only include `ready` tools in the "Detected" group (`soon` tools never hijack detection). *Why:* Prevents dead-end suggestions when pasting payloads.
- **Store Hero:** Headline wraps cleanly as "浏览器侧边栏里的 / 全能工具箱"; archived only, not bundled into extension output. *Why:* Avoids awkward mid-word line breaks.
- **Timestamp Result Table:** Use fixed label column width (`grid-template-columns: 112px 1fr`) with hover-revealed copy icons. *Why:* Keeps zh-CN and en labels aligned cleanly.
- **JSON Indent & Tree View:** Indent select has `min-w-[84px]` to prevent truncation; Tree View button disables cleanly above 1MB with tooltip explaining the threshold. *Why:* Prevents label clipping and protects main-thread responsiveness.
