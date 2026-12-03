import React from 'react';
import { ChevronRight } from 'lucide-react';
import { cx } from '../utils/formatters';

export type Tone = 'neutral' | 'accent' | 'pos' | 'neg' | 'warn' | 'info';

/* ------------------------------------------------------------------ Section */

interface SectionProps {
  id: string;
  index: number;
  chapter: string;
  title: React.ReactNode;
  lede?: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
}

export const Section: React.FC<SectionProps> = ({ id, index, chapter, title, lede, aside, children }) => (
  <section
    id={id}
    aria-labelledby={`${id}-title`}
    className="scroll-mt-16 py-10 sm:py-12 border-b border-line last:border-b-0"
  >
    <header className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl">
        <div className="flex items-center gap-2.5 mb-2">
          <span className="num font-mono text-xs font-semibold text-accent">{String(index).padStart(2, '0')}</span>
          <span className="h-px w-5 bg-line-strong" aria-hidden />
          <span className="eyebrow">{chapter}</span>
        </div>
        <h2 id={`${id}-title`} className="text-[1.625rem] sm:text-[1.95rem] font-semibold">
          {title}
        </h2>
        {lede && <p className="mt-1.5 text-[0.9375rem] sm:text-base leading-snug text-body">{lede}</p>}
      </div>
      {aside && <div className="shrink-0">{aside}</div>}
    </header>
    {children}
  </section>
);

/* ------------------------------------------------------------------ Card */

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  as?: 'div' | 'article' | 'figure';
  tone?: Tone;
  title?: string;
}> = ({ children, className, as = 'div', tone, title }) => {
  const Tag = as;
  const toneCls =
    tone === 'pos' || tone === 'accent'
      ? 'border-accent/40'
      : tone === 'neg'
        ? 'border-neg/40'
        : 'border-line';
  return (
    <Tag title={title} className={cx('rounded-xl border bg-surface shadow-card', toneCls, className)}>
      {children}
    </Tag>
  );
};

export const CardHeader: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, right, className }) => (
  <div className={cx('flex flex-wrap items-start justify-between gap-x-4 gap-y-2', className)}>
    <div className="min-w-0">
      <h3 className="text-base sm:text-[1.0625rem] font-semibold">{title}</h3>
      {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
    </div>
    {right}
  </div>
);

/* ------------------------------------------------------------------ Stat */

const toneText: Record<Tone, string> = {
  neutral: 'text-ink',
  accent: 'text-accent',
  pos: 'text-pos',
  neg: 'text-neg',
  warn: 'text-warn',
  info: 'text-series-2',
};

export const Stat: React.FC<{
  label: React.ReactNode;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: Tone;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}> = ({ label, value, sub, tone = 'neutral', size = 'md', className }) => {
  const sizeCls = {
    sm: 'text-lg',
    md: 'text-xl sm:text-2xl',
    lg: 'text-2xl sm:text-[1.875rem]',
    xl: 'text-3xl sm:text-[2.5rem]',
  }[size];
  return (
    <div className={cx('min-w-0', className)}>
      <div className="text-[0.8125rem] font-medium text-muted leading-snug">{label}</div>
      <div className={cx('num mt-1 font-semibold tracking-tight leading-none', sizeCls, toneText[tone])}>{value}</div>
      {sub && <div className="mt-1.5 text-[0.8125rem] text-muted leading-snug">{sub}</div>}
    </div>
  );
};

/* ------------------------------------------------------------------ Tag */

const tagTone: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-body border-line',
  accent: 'bg-accent-soft text-accent border-transparent',
  pos: 'bg-pos-soft text-pos border-transparent',
  neg: 'bg-neg-soft text-neg border-transparent',
  warn: 'bg-warn-soft text-warn border-transparent',
  info: 'bg-surface-2 text-series-2 border-line',
};

export const Tag: React.FC<{
  tone?: Tone;
  children: React.ReactNode;
  className?: string;
  solid?: boolean;
  title?: string;
}> = ({
  tone = 'neutral',
  children,
  className,
  solid,
  title,
}) => (
  <span
    title={title}
    className={cx(
      'inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold',
      solid ? 'bg-accent text-on-accent border-transparent' : tagTone[tone],
      className
    )}
  >
    {children}
  </span>
);

/* ------------------------------------------------------------------ Segmented control */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  size = 'md',
  className,
}: {
  options: { id: T; label: React.ReactNode; icon?: React.ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  size?: 'sm' | 'md';
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx('inline-flex flex-wrap gap-1 rounded-lg border border-line bg-surface-2 p-1', className)}
    >
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.id)}
            className={cx(
              'inline-flex items-center gap-1.5 rounded-md font-medium transition-colors',
              size === 'sm' ? 'px-2.5 py-1 text-[0.8125rem]' : 'px-3 py-1.5 text-sm',
              active ? 'bg-surface text-ink shadow-card ring-1 ring-line-strong' : 'text-muted hover:text-ink'
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ Switch */

export const Switch: React.FC<{
  checked: boolean;
  onChange: (v: boolean) => void;
  label: React.ReactNode;
  description?: React.ReactNode;
}> = ({ checked, onChange, label, description }) => (
  <label className="flex cursor-pointer items-start gap-3 select-none">
    <span className="relative mt-0.5 inline-flex shrink-0">
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="h-5 w-9 rounded-full bg-line-strong transition-colors peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-surface" />
      <span className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-surface shadow-card transition-transform peer-checked:translate-x-4" />
    </span>
    <span className="min-w-0">
      <span className="block text-sm font-medium text-ink leading-snug">{label}</span>
      {description && <span className="block text-[0.8125rem] text-muted leading-snug">{description}</span>}
    </span>
  </label>
);

/* ------------------------------------------------------------------ Buttons */

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost'; size?: 'sm' | 'md' }
> = ({ variant = 'secondary', size = 'md', className, children, ...rest }) => (
  <button
    type="button"
    {...rest}
    className={cx(
      'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:opacity-50',
      size === 'sm' ? 'px-2.5 py-1.5 text-[0.8125rem]' : 'px-3.5 py-2 text-sm',
      variant === 'primary' && 'bg-accent text-on-accent hover:bg-accent-strong',
      variant === 'secondary' && 'border border-line-strong bg-surface text-ink hover:bg-surface-2',
      variant === 'ghost' && 'text-body hover:bg-surface-2 hover:text-ink',
      className
    )}
  >
    {children}
  </button>
);

/* ------------------------------------------------------------------ Callout (key finding) */

export const Callout: React.FC<{
  tone?: Tone;
  title?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'accent', title, children, className }) => {
  const bar = { accent: 'bg-accent', pos: 'bg-pos', neg: 'bg-neg', warn: 'bg-warn', neutral: 'bg-line-strong', info: 'bg-series-2' }[tone];
  return (
    <div className={cx('relative overflow-hidden rounded-lg border border-line bg-surface-2/60 py-3 pl-5 pr-4', className)}>
      <span className={cx('absolute inset-y-0 left-0 w-1', bar)} aria-hidden />
      {title && <div className="text-sm font-semibold text-ink">{title}</div>}
      <div className={cx('text-[0.9375rem] leading-relaxed text-body', Boolean(title) && 'mt-1')}>{children}</div>
    </div>
  );
};

/* ------------------------------------------------------------------ Notes (supplementary disclosure) */

export const Notes: React.FC<{ title?: string; children: React.ReactNode; className?: string }> = ({
  title = 'Method notes',
  children,
  className,
}) => (
  <details className={cx('group rounded-lg border border-dashed border-line-strong px-4 py-2.5', className)}>
    <summary className="flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
      <ChevronRight className="details-chevron h-4 w-4 transition-transform" aria-hidden />
      {title}
    </summary>
    <div className="mt-2 space-y-2 pb-1 text-sm leading-relaxed text-body">{children}</div>
  </details>
);

/* ------------------------------------------------------------------ Legend chip */

export const LegendDot: React.FC<{ color: string; label: React.ReactNode; shape?: 'dot' | 'square' | 'line' }> = ({
  color,
  label,
  shape = 'square',
}) => (
  <span className="inline-flex items-center gap-1.5 text-[0.8125rem] text-body">
    <span
      aria-hidden
      className={cx(shape === 'dot' && 'h-2.5 w-2.5 rounded-full', shape === 'square' && 'h-2.5 w-2.5 rounded-0.75', shape === 'line' && 'h-0.5 w-4 rounded')}
      style={{ background: color }}
    />
    {label}
  </span>
);

/* ------------------------------------------------------------------ Slider */

export const Slider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  display: React.ReactNode;
  minLabel: string;
  maxLabel: string;
}> = ({ label, value, min, max, step, onChange, display, minLabel, maxLabel }) => {
  const id = React.useId();
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        <span className="num text-sm font-semibold text-accent">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
        style={{ ['--fill' as string]: `${fill}%` }}
        className="mt-1"
      />
      <div className="flex justify-between text-xs text-muted">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>
    </div>
  );
};
