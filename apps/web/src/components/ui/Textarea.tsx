import type { TextareaHTMLAttributes } from 'react';
import { fieldBaseClasses, fieldLabelClasses, fieldStateClasses, RequiredMark } from './Input';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
}

export function Textarea({ label, id, error, className = '', ...rest }: TextareaProps) {
  const textareaId = id || label.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className="space-y-1.5">
      <label htmlFor={textareaId} className={fieldLabelClasses}>
        {label}
        {rest.required && <RequiredMark />}
      </label>
      <textarea
        id={textareaId}
        className={`${fieldBaseClasses} ${fieldStateClasses(Boolean(error))} px-3.5 py-2.5 leading-relaxed ${className}`}
        aria-invalid={Boolean(error)}
        {...rest}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
