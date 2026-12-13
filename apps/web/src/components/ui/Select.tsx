import type { SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { fieldBaseClasses, fieldLabelClasses, fieldStateClasses, RequiredMark } from './Input';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: SelectOption[];
  error?: string;
}

export function Select({ label, id, options, error, className = '', ...rest }: SelectProps) {
  const selectId = id || label.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className="space-y-1.5">
      <label htmlFor={selectId} className={fieldLabelClasses}>
        {label}
        {rest.required && <RequiredMark />}
      </label>
      <div className="relative">
        <select
          id={selectId}
          className={`${fieldBaseClasses} ${fieldStateClasses(Boolean(error))} h-11 cursor-pointer truncate bg-none py-2 pe-10 ps-3.5 [background-image:none] ${className}`}
          aria-invalid={Boolean(error)}
          {...rest}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute end-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
          strokeWidth={1.5}
          aria-hidden="true"
        />
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
