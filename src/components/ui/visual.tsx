'use client';

import Image from 'next/image';
import type { CSSProperties, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { PatternKind } from '@/types';
import { cn } from 'cn';

const PATTERN_CLASS: Record<PatternKind, string> = {
  diagonal: 'pattern-diagonal',
  dots: 'pattern-dots',
  horizontal: 'pattern-horizontal',
  crosshatch: 'pattern-crosshatch',
};

/** Pratinjau CSS jenis pola (ilustrasi UI, bukan hasil render engine). */
export function PatternSwatch({
  kind,
  gapPx = 8,
  color,
  className,
}: {
  kind: PatternKind;
  gapPx?: number;
  color?: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn('block', PATTERN_CLASS[kind], className)}
      style={
        {
          '--pattern-gap': `${gapPx}px`,
          backgroundColor: color,
        } as CSSProperties
      }
    />
  );
}

/** Logo WarnaAjar (ikon buku + matahari, /public/logo.png). Dekoratif: teks nama ada di sebelahnya. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <Image
      src="/logo.png"
      alt=""
      width={480}
      height={325}
      priority
      className={cn('h-11 w-auto shrink-0 -translate-y-[0.4rem]', className)}
    />
  );
}

/** Kepala setiap tahap wizard: ikon, judul singkat, satu kalimat, aksi opsional. */
export function StepHeader({
  icon: Icon,
  title,
  subtitle,
  actions,
  headingLevel: Heading = 'h1',
}: {
  icon?: LucideIcon;
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  headingLevel?: 'h1' | 'h2';
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        {Icon && (
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-brand-ink">
            <Icon className="size-5" aria-hidden="true" />
          </span>
        )}
        <div>
          <Heading tabIndex={-1} className="text-xl font-bold tracking-tight outline-none sm:text-2xl">{title}</Heading>
          {subtitle && (
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Kontrol pilihan tunggal berbentuk pil (dapat dioperasikan keyboard). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  size = 'md',
  className,
}: {
  value: T;
  options: readonly { value: T; label: string; title?: string; icon?: LucideIcon }[];
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex flex-wrap gap-0.5 rounded-xl border border-border bg-muted/70 p-1',
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-all focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
              size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-sm',
              active
                ? 'bg-card text-foreground shadow-sm ring-1 ring-border'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {Icon && <Icon className="size-3.5" aria-hidden="true" />}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/** Kotak warna dengan tepi agar warna terang tetap terlihat. */
export function ColorDot({
  hex,
  className,
}: {
  hex: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-block size-5 shrink-0 rounded-md ring-1 ring-black/10 ring-inset',
        className,
      )}
      style={{ backgroundColor: hex }}
    />
  );
}

/** Sakelar on/off berbasis checkbox native (role="switch"). */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <label className="relative inline-flex shrink-0 cursor-pointer items-center has-disabled:cursor-not-allowed has-disabled:opacity-50">
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="h-6 w-11 rounded-full bg-input transition-colors peer-checked:bg-primary peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50"
      />
      <span
        aria-hidden="true"
        className="absolute left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-5"
      />
    </label>
  );
}

/** Daftar pesan ringkas di dalam Alert. */
export function MessageList({ items }: { items: readonly string[] }) {
  if (items.length === 1) return <span>{items[0]}</span>;
  return (
    <ul className="list-disc space-y-0.5 pl-4">
      {items.map((m, i) => (
        <li key={i}>{m}</li>
      ))}
    </ul>
  );
}
