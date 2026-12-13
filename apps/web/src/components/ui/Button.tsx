import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'text'
  | 'amber'
  | 'danger';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

/**
 * Button system matching the Carton reference: pill-shaped, violet primary,
 * hairline secondary; the 'amber' variant is the dark charcoal alternative.
 */
export const buttonVariantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-brass text-white border border-brass shadow-accent hover:bg-brass-600 hover:border-brass-600 hover:-translate-y-px disabled:bg-brass-300 disabled:border-brass-300 disabled:shadow-none',
  secondary:
    'bg-white text-ink border border-line hover:border-brass hover:text-brass-600',
  outline:
    'bg-transparent text-brass-600 border border-brass hover:bg-brass hover:text-white',
  ghost:
    'bg-transparent text-ink-600 border border-transparent hover:bg-canvas hover:text-ink',
  text:
    'bg-transparent text-ink border border-transparent px-0 underline decoration-line underline-offset-4 hover:decoration-ink',
  amber:
    'bg-ink text-white border border-ink hover:bg-ink-900 hover:border-ink-900',
  danger:
    'bg-danger text-white border border-danger hover:bg-[#8A2F28] hover:border-[#8A2F28]',
};

export const buttonSizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-[13px] gap-1.5',
  md: 'h-11 px-6 text-sm gap-2',
  lg: 'h-12 px-8 text-sm gap-2',
  icon: 'h-10 w-10 p-0',
};

export const buttonBaseClasses =
  'inline-flex items-center justify-center whitespace-nowrap rounded-full font-medium tracking-[-0.005em] transition-[background-color,border-color,color,transform] duration-250 ease-editorial active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/35 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0';

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={`${buttonBaseClasses} ${buttonVariantClasses[variant]} ${buttonSizeClasses[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {isLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : leftIcon}
      {children != null && <span>{children}</span>}
      {!isLoading && rightIcon}
    </button>
  );
}
