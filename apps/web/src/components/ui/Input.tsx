import type { InputHTMLAttributes, ReactNode } from 'react';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  label: string;
  error?: string;
  hint?: string;
  prefix?: ReactNode;
  suffix?: ReactNode;
}

/** Shared field styling for every text-like control in the design system. */
export const fieldBaseClasses =
  'block w-full rounded border bg-white text-sm text-ink placeholder:text-ink-300 transition-[border-color,box-shadow] duration-250 focus:outline-none disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-400';

export function fieldStateClasses(hasError: boolean) {
  return hasError
    ? 'border-danger focus:border-danger focus:shadow-[0_0_0_3px_rgba(162,59,50,0.12)]'
    : 'border-line hover:border-ink-300 focus:border-ink focus:shadow-[0_0_0_3px_rgba(36,36,36,0.08)]';
}

export const fieldLabelClasses = 'block text-[13px] font-medium text-ink';

export function RequiredMark() {
  return (
    <span className="ms-0.5 text-brass" aria-hidden="true">
      *
    </span>
  );
}

export function Input({
  label,
  id,
  error,
  hint,
  prefix,
  suffix,
  className = '',
  ...rest
}: InputProps) {
  const inputId = id || `input-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const helperId = `${inputId}-helper`;

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className={fieldLabelClasses}>
        {label}
        {rest.required && <RequiredMark />}
      </label>
      <div className="relative flex items-center">
        {prefix && (
          <span className="pointer-events-none absolute start-3 flex items-center text-xs font-medium text-ink-400">
            {prefix}
          </span>
        )}
        <input
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? helperId : undefined}
          className={`${fieldBaseClasses} ${fieldStateClasses(Boolean(error))} h-11 py-2 ${
            prefix ? 'ps-10' : 'ps-3.5'
          } ${suffix ? 'pe-10' : 'pe-3.5'} ${className}`}
          {...rest}
        />
        {suffix && (
          <span className="absolute end-3 flex items-center text-xs font-medium text-ink-400">
            {suffix}
          </span>
        )}
      </div>
      {error && (
        <p id={helperId} role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      {!error && hint && (
        <p id={helperId} className="text-xs text-ink-400">
          {hint}
        </p>
      )}
    </div>
  );
}
