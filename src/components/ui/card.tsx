import type { HTMLAttributes } from 'react';
import { cn } from 'cn';

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="card"
      className={cn(
        'card-hover rounded-2xl border border-border/80 bg-card text-card-foreground shadow-[0_1px_2px_rgb(30_27_75/0.04),0_8px_24px_-12px_rgb(30_27_75/0.08)]',
        className,
      )}
      {...props}
    />
  );
}
