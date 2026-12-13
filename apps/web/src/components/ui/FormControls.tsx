import type { InputHTMLAttributes } from 'react';
import { Check } from 'lucide-react';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  description?: string;
}

export function Checkbox({ label, description, checked, className = '', ...rest }: CheckboxProps) {
  return (
    <label className={`flex cursor-pointer items-start gap-2.5 text-sm ${className}`}>
      <span className="relative mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
        <input type="checkbox" checked={checked} className="peer sr-only" {...rest} />
        <span className="h-4 w-4 rounded border border-warm-400 bg-white transition-colors peer-checked:border-brass peer-checked:bg-brass peer-focus-visible:ring-2 peer-focus-visible:ring-brass/30" />
        <Check className="pointer-events-none absolute h-3 w-3 text-warm-50 opacity-0 transition-opacity peer-checked:opacity-100" />
      </span>
      <span className="min-w-0">
        <span className="block font-medium text-charcoal">{label}</span>
        {description && <span className="block text-xs text-charcoal-400">{description}</span>}
      </span>
    </label>
  );
}

interface RadioOption {
  value: string;
  label: string;
  description?: string;
}

interface RadioGroupProps {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: RadioOption[];
}

export function RadioGroup({ name, label, value, onChange, options }: RadioGroupProps) {
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-xs font-semibold text-charcoal-500">{label}</legend>
      <div className="space-y-1.5">
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <label
              key={opt.value}
              className={`flex cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2 text-xs transition-colors ${
                active
                  ? 'border-forest bg-forest-50/70 text-forest'
                  : 'border-warm-200 bg-white text-charcoal-600 hover:border-warm-300'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={opt.value}
                checked={active}
                onChange={() => onChange(opt.value)}
                className="mt-0.5 h-3.5 w-3.5 accent-forest"
              />
              <span>
                <span className="block font-medium">{opt.label}</span>
                {opt.description && <span className="block text-charcoal-400">{opt.description}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

interface SwitchProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function Switch({ label, checked, onChange, disabled }: SwitchProps) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/30 disabled:opacity-50 ${
          checked ? 'border-brass bg-brass' : 'border-warm-300 bg-warm-200'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform duration-150 ${
            checked ? 'translate-x-4 rtl:-translate-x-4' : 'translate-x-0.5 rtl:-translate-x-0.5'
          }`}
        />
      </button>
      <span className="font-medium text-charcoal">{label}</span>
    </label>
  );
}

interface RangeFilterProps {
  label: string;
  minLabel: string;
  maxLabel: string;
  minValue: string;
  maxValue: string;
  onMinChange: (v: string) => void;
  onMaxChange: (v: string) => void;
  currency?: string;
}

export function RangeFilter({
  label,
  minLabel,
  maxLabel,
  minValue,
  maxValue,
  onMinChange,
  onMaxChange,
  currency = 'PKR',
}: RangeFilterProps) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-charcoal-500">
        {label} <span className="font-normal text-charcoal-400">({currency})</span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <input
          type="number"
          dir="ltr"
          min={0}
          value={minValue}
          onChange={(e) => onMinChange(e.target.value)}
          placeholder={minLabel}
          aria-label={minLabel}
          className="h-9 w-full rounded-md border border-warm-300 bg-white px-2.5 text-xs tabular-nums text-charcoal placeholder:text-charcoal-400 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
        />
        <input
          type="number"
          dir="ltr"
          min={0}
          value={maxValue}
          onChange={(e) => onMaxChange(e.target.value)}
          placeholder={maxLabel}
          aria-label={maxLabel}
          className="h-9 w-full rounded-md border border-warm-300 bg-white px-2.5 text-xs tabular-nums text-charcoal placeholder:text-charcoal-400 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
        />
      </div>
    </div>
  );
}
