import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  tone?: 'paper' | 'canvas';
}

const paddingClasses = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

/** Flat editorial surface: hairline border, no floating shadow. */
export function Card({ children, className = '', padding = 'md', tone = 'paper' }: CardProps) {
  return (
    <div
      className={`rounded-md border border-line ${tone === 'canvas' ? 'bg-canvas' : 'bg-white'} ${paddingClasses[padding]} ${className}`}
    >
      {children}
    </div>
  );
}
