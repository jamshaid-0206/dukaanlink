import type { ReactNode } from 'react';

type BadgeTone = 'neutral' | 'forest' | 'amber' | 'success' | 'danger' | 'info' | 'brass' | 'ink';

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
  dot?: boolean;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-canvas text-ink-600 border-line',
  forest: 'bg-white text-ink border-line',
  ink: 'bg-ink text-white border-ink',
  brass: 'bg-brass-50 text-brass-700 border-brass-200',
  amber: 'bg-warning-bg text-warning border-warning-line',
  success: 'bg-success-bg text-success border-success-line',
  danger: 'bg-danger-bg text-danger border-danger-line',
  info: 'bg-info-bg text-info border-info-line',
};

const dotClasses: Record<BadgeTone, string> = {
  neutral: 'bg-ink-400',
  forest: 'bg-ink',
  ink: 'bg-white',
  brass: 'bg-brass',
  amber: 'bg-warning',
  success: 'bg-success',
  danger: 'bg-danger',
  info: 'bg-info',
};

export function Badge({ tone = 'neutral', children, className = '', dot = false }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border px-2 py-[3px] text-[11px] font-medium leading-tight ${toneClasses[tone]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotClasses[tone]}`} aria-hidden="true" />}
      {children}
    </span>
  );
}
