import type { LucideIcon } from 'lucide-react';

export interface KpiLedgerItem {
  label: string;
  value: string | number;
  helper?: string;
  icon?: LucideIcon;
  highlight?: boolean;
}

/**
 * A single ruled ledger strip instead of a row of floating cards:
 * figures sit side by side, divided by hairlines.
 */
export function KpiLedgerBar({ items }: { items: KpiLedgerItem[] }) {
  const gridCols =
    items.length <= 2
      ? 'sm:grid-cols-2'
      : items.length === 3
        ? 'sm:grid-cols-3'
        : 'sm:grid-cols-2 lg:grid-cols-4';

  return (
    <div
      className={`grid grid-cols-1 overflow-hidden rounded-md border border-line bg-line ${gridCols} gap-px`}
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <div key={item.label} className="relative bg-white p-5 sm:p-6">
            {item.highlight && (
              <span className="absolute inset-x-0 top-0 h-[2px] bg-brass" aria-hidden="true" />
            )}
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] text-ink-400">{item.label}</p>
              {Icon && <Icon className="h-4 w-4 text-ink-300" strokeWidth={1.5} aria-hidden="true" />}
            </div>
            <p className="mt-5 font-display text-[28px] font-light leading-none tabular-nums tracking-[-0.03em] text-ink">
              {item.value}
            </p>
            {item.helper && <p className="mt-2 text-xs text-ink-400">{item.helper}</p>}
          </div>
        );
      })}
    </div>
  );
}
