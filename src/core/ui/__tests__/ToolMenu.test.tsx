import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '@/src/core/i18n';
import { DEFAULT_SETTINGS, type Settings } from '@/src/core/storage/settings';
import { ToolMenu } from '../ToolMenu';
import { ToolShell } from '../ToolShell';

function renderWithI18n(ui: React.ReactElement, locale: 'zh-CN' | 'en' | 'zh-en' = 'zh-CN') {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

describe('ToolShell back-to-menu navigation', () => {
  const baseProps = {
    activeToolId: 'json-format' as const,
    status: { kind: 'idle' as const, label: 'Ready' },
    settings: DEFAULT_SETTINGS,
    onUpdateSettings: vi.fn().mockResolvedValue(undefined),
    onSelectTool: vi.fn(),
    onSwitchMode: vi.fn(),
  };

  it('shows Back to Menu button in sidepanel tool view and triggers onBackToMenu', () => {
    const onBackToMenu = vi.fn();
    renderWithI18n(
      <ToolShell {...baseProps} mode="sidepanel" isMenuOpen={false} onBackToMenu={onBackToMenu}>
        <div>tool body</div>
      </ToolShell>,
      'zh-CN',
    );

    const backBtn = screen.getByTestId('back-to-menu-btn');
    expect(backBtn).toBeInTheDocument();
    expect(backBtn).toHaveAttribute('aria-label', '返回菜单');
    expect(backBtn).toHaveTextContent('菜单');

    fireEvent.click(backBtn);
    expect(onBackToMenu).toHaveBeenCalledTimes(1);
  });

  it('hides Back to Menu button and renders menu heading when isMenuOpen is true', () => {
    renderWithI18n(
      <ToolShell {...baseProps} mode="sidepanel" isMenuOpen onBackToMenu={vi.fn()}>
        <div>menu body</div>
      </ToolShell>,
      'zh-CN',
    );

    expect(screen.queryByTestId('back-to-menu-btn')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('工具菜单');
  });

  it('renders icon-only back button with bilingual aria-label in zh-en mode', () => {
    renderWithI18n(
      <ToolShell {...baseProps} mode="sidepanel" isMenuOpen={false} onBackToMenu={vi.fn()}>
        <div>tool body</div>
      </ToolShell>,
      'zh-en',
    );

    const backBtn = screen.getByTestId('back-to-menu-btn');
    expect(backBtn).toHaveAttribute('aria-label', 'Back to menu / 返回菜单');
    expect(backBtn.textContent?.trim()).toBe('');
  });

  it('does not show Back to Menu button in workspace mode', () => {
    renderWithI18n(
      <ToolShell {...baseProps} mode="workspace" isMenuOpen={false} onBackToMenu={vi.fn()}>
        <div>workspace body</div>
      </ToolShell>,
      'en',
    );

    expect(screen.queryByTestId('back-to-menu-btn')).not.toBeInTheDocument();
  });
});

describe('ToolMenu', () => {
  it('renders categorized tools, marks active tool, and selects clicked tool', () => {
    const onSelectTool = vi.fn();
    renderWithI18n(
      <ToolMenu
        activeToolId="json-format"
        settings={DEFAULT_SETTINGS}
        onSelectTool={onSelectTool}
      />,
      'zh-CN',
    );

    const activeRow = screen.getByTestId('menu-tool-json-format');
    expect(activeRow).toHaveAttribute('aria-current', 'page');

    const dtRow = screen.getByTestId('menu-tool-datetime-calc');
    fireEvent.click(dtRow);
    expect(onSelectTool).toHaveBeenCalledWith('datetime-calc');
  });

  it('filters tools by query and respects disabledTools except tool-manager', () => {
    const settings: Settings = {
      ...DEFAULT_SETTINGS,
      disabledTools: ['json-diff', 'tool-manager'],
    };
    renderWithI18n(
      <ToolMenu activeToolId="json-format" settings={settings} onSelectTool={vi.fn()} />,
      'zh-CN',
    );

    expect(screen.queryByTestId('menu-tool-json-diff')).not.toBeInTheDocument();
    expect(screen.getByTestId('menu-tool-tool-manager')).toBeInTheDocument();

    const search = screen.getByTestId('menu-search-input');
    fireEvent.change(search, { target: { value: 'crontab' } });
    expect(screen.getByTestId('menu-tool-crontab')).toBeInTheDocument();
    expect(screen.queryByTestId('menu-tool-json-format')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'nonexistent-tool-xyz' } });
    expect(screen.getByText('未找到匹配工具')).toBeInTheDocument();
  });

  it('detects timestamp input and forwards payload on selection', () => {
    const onSelectTool = vi.fn();
    renderWithI18n(
      <ToolMenu
        activeToolId="json-format"
        settings={DEFAULT_SETTINGS}
        onSelectTool={onSelectTool}
      />,
      'en',
    );

    const search = screen.getByTestId('menu-search-input');
    fireEvent.change(search, { target: { value: '1786543219876' } });

    expect(screen.getByText('Detected')).toBeInTheDocument();
    const detectedBtn = screen.getByRole('button', { name: /Timestamp Converter/ });
    fireEvent.click(detectedBtn);
    expect(onSelectTool).toHaveBeenCalledWith('datetime-calc', '1786543219876');
  });

  it('displays English as primary label and description in zh-en bilingual mode', () => {
    renderWithI18n(
      <ToolMenu
        activeToolId="json-format"
        settings={DEFAULT_SETTINGS}
        onSelectTool={vi.fn()}
      />,
      'zh-en',
    );

    const jsonRow = screen.getByTestId('menu-tool-json-format');
    const text = jsonRow.textContent ?? '';
    expect(text.indexOf('JSON Formatter')).toBeGreaterThanOrEqual(0);
    expect(text.indexOf('JSON 格式化')).toBeGreaterThan(text.indexOf('JSON Formatter'));
    expect(text).toContain('Format, minify, sort keys');
  });
});
