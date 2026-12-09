import { Switch as RadixSwitch } from 'radix-ui';
import React from 'react';
import { cn } from '../cn';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'xs' | 'sm' | 'icon';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'secondary', size = 'sm', type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'ts-pressable inline-flex items-center justify-center gap-1.5 rounded-[6px] font-medium whitespace-nowrap select-none disabled:pointer-events-none disabled:opacity-45 cursor-pointer',
          size === 'xs' && 'h-6 px-2 text-[11px]',
          size === 'sm' && 'h-7 px-2.5 text-[12px]',
          size === 'icon' && 'h-7 w-7 p-0',
          variant === 'primary' &&
            'bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]',
          variant === 'secondary' &&
            'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-muted)]',
          variant === 'ghost' &&
            'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]',
          variant === 'danger' &&
            'bg-[var(--danger-soft)] text-[var(--danger)] hover:opacity-90',
          className,
        )}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'inline-flex items-center rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--text-secondary)]',
        className,
      )}
    >
      {children}
    </kbd>
  );
}

export function Badge({
  children,
  variant = 'muted',
  className,
}: {
  children: React.ReactNode;
  variant?: 'muted' | 'accent' | 'danger' | 'success';
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-[4px] px-1.5 py-0.5 text-[10px] font-medium leading-none',
        variant === 'muted' && 'bg-[var(--bg-muted)] text-[var(--text-tertiary)]',
        variant === 'accent' && 'bg-[var(--accent-soft)] text-[var(--accent)]',
        variant === 'danger' && 'bg-[var(--danger-soft)] text-[var(--danger)]',
        variant === 'success' && 'bg-[var(--success-soft)] text-[var(--success)]',
        className,
      )}
    >
      {children}
    </span>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
  title?: string;
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: SegmentOption<T>[];
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex max-w-full flex-wrap items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-0.5',
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={opt.disabled}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            className={cn(
              'min-h-6 h-auto rounded-[4px] px-2 py-0.5 text-[11.5px] font-medium whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-45',
              active
                ? 'bg-[var(--bg-surface)] text-[var(--accent)] border border-[var(--border-subtle)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({
  checked,
  onCheckedChange,
  'aria-label': ariaLabel,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  'aria-label'?: string;
}) {
  return (
    <RadixSwitch.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      aria-label={ariaLabel}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-[var(--border-subtle)] transition-colors duration-150 motion-reduce:transition-none',
        checked ? 'bg-[var(--accent)]' : 'bg-[var(--bg-muted)]',
      )}
    >
      <RadixSwitch.Thumb
        className={cn(
          'pointer-events-none block h-3.5 w-3.5 rounded-full bg-white transition-transform duration-150 motion-reduce:transition-none',
          checked ? 'translate-x-[18px]' : 'translate-x-[2px]',
        )}
      />
    </RadixSwitch.Root>
  );
}
