import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface SelectOptionItem {
  value: string;
  label: string;
  description?: string;
}

interface SearchableSelectProps {
  label: string;
  options: SelectOptionItem[];
  value: string | string[];
  onChange: (next: string | string[]) => void;
  multiple?: boolean;
  searchable?: boolean;
  isLoading?: boolean;
  placeholder?: string;
  emptyText?: string;
  error?: string;
  required?: boolean;
}

export function SearchableSelect({
  label,
  options,
  value,
  onChange,
  multiple = false,
  searchable = true,
  isLoading = false,
  placeholder = 'Select...',
  emptyText = 'No matching options',
  error,
  required,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  const selectedValues = Array.isArray(value) ? value : value ? [value] : [];

  useEffect(() => {
    if (!isOpen) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside, { passive: true });
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) || (opt.description?.toLowerCase().includes(q) ?? false)
    );
  }, [options, query]);

  const displayLabel = useMemo(() => {
    if (selectedValues.length === 0) return placeholder;
    const labels = options
      .filter((o) => selectedValues.includes(o.value))
      .map((o) => o.label);
    return labels.length > 0 ? labels.join(', ') : placeholder;
  }, [options, placeholder, selectedValues]);

  const toggleOption = (optValue: string) => {
    if (multiple) {
      const next = selectedValues.includes(optValue)
        ? selectedValues.filter((v) => v !== optValue)
        : [...selectedValues, optValue];
      onChange(next);
    } else {
      onChange(optValue);
      setIsOpen(false);
    }
  };

  return (
    <div ref={wrapperRef} className="relative space-y-1.5">
      <span className="block text-sm font-medium text-charcoal">
        {label}
        {required && <span className="ms-0.5 text-danger">*</span>}
      </span>

      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-md border bg-white px-3 text-start text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 ${
          error
            ? 'border-danger focus-visible:ring-danger-line'
            : 'border-warm-300 hover:border-charcoal-300 focus-visible:border-forest focus-visible:ring-forest/15'
        }`}
      >
        <span className={`truncate ${selectedValues.length === 0 ? 'text-charcoal-400' : 'text-charcoal'}`}>
          {displayLabel}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-charcoal-400 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-multiselectable={multiple}
          className="absolute start-0 top-full z-50 mt-1.5 w-full min-w-[220px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-warm-300 bg-white shadow-card"
        >
          {searchable && (
            <div className="border-b border-warm-200 p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-charcoal-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter..."
                  className="w-full rounded border border-warm-200 bg-warm-50 py-1.5 pe-7 ps-8 text-xs text-charcoal focus:border-forest focus:bg-white focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute end-2 top-1/2 -translate-y-1/2 text-charcoal-400 hover:text-charcoal"
                    aria-label="Clear search"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="max-h-56 overflow-y-auto p-1">
            {isLoading ? (
              <p className="px-3 py-4 text-center text-xs text-charcoal-400">Loading...</p>
            ) : filtered.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-charcoal-400">{emptyText}</p>
            ) : (
              filtered.map((opt) => {
                const isSelected = selectedValues.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => toggleOption(opt.value)}
                    className={`flex w-full items-center justify-between gap-2 rounded px-3 py-2 text-start text-sm transition-colors ${
                      isSelected
                        ? 'bg-forest-50 font-medium text-forest'
                        : 'text-charcoal hover:bg-warm-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate">{opt.label}</p>
                      {opt.description && (
                        <p className="truncate text-xs text-charcoal-400">{opt.description}</p>
                      )}
                    </div>
                    {isSelected && <Check className="h-4 w-4 shrink-0 text-forest" aria-hidden="true" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
