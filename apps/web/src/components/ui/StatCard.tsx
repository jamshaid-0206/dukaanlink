import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  variant?: 'featured' | 'default';
  helper?: string;
}

/** Ledger-style figure: label, large light numeral, quiet helper. */
export function StatCard({ label, value, icon: Icon, variant = 'default', helper }: StatCardProps) {
  const featured = variant === 'featured';
  return (
    <div
      className={`flex flex-col justify-between rounded-lg border p-5 transition-[transform,box-shadow] duration-350 ease-editorial hover:-translate-y-0.5 ${
        featured ? 'border-brass bg-brass text-white shadow-accent' : 'border-line bg-white text-ink hover:shadow-card'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className={`text-[13px] ${featured ? 'text-white/70' : 'text-ink-400'}`}>{label}</p>
        <Icon
          className={`h-4 w-4 ${featured ? 'text-white/80' : 'text-ink-300'}`}
          strokeWidth={1.5}
          aria-hidden="true"
        />
      </div>
      <p className="mt-6 font-display text-[30px] font-light leading-none tabular-nums tracking-[-0.03em]">
        {value}
      </p>
      {helper && (
        <p className={`mt-2 text-xs ${featured ? 'text-white/60' : 'text-ink-400'}`}>{helper}</p>
      )}
    </div>
  );
}
