import { Minus, Plus, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '../ui/Badge';
import { formatPKR } from '../../lib/formatters';
import { ProductImage } from './ProductImage';

/**
 * Editorial price: small-cap currency code, light tabular numeral.
 * Sizes: sm (tables), md (cards), lg (feature cards), xl (product page).
 */
export function PriceDisplay({
  amount,
  currency = 'PKR',
  size = 'md',
  className = '',
}: {
  amount: number | null;
  currency?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  if (amount == null) {
    return <span className="text-ink-400">—</span>;
  }
  const number = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 }).format(amount);
  const numClass =
    size === 'xl'
      ? 'text-[34px] font-light tracking-[-0.035em] sm:text-[40px]'
      : size === 'lg'
        ? 'text-[22px] font-light tracking-[-0.03em]'
        : size === 'sm'
          ? 'text-[13px] font-medium'
          : 'text-[17px] font-normal tracking-[-0.02em]';
  const curClass =
    size === 'xl' ? 'text-xs' : size === 'sm' ? 'text-[10px]' : 'text-[10.5px]';

  return (
    <span
      className={`inline-flex items-baseline gap-1 whitespace-nowrap font-display tabular-nums text-ink ltr-isolate ${className}`}
      dir="ltr"
    >
      <span className={`${curClass} font-medium uppercase tracking-[0.08em] text-ink-400`}>{currency}</span>
      <span className={`${numClass} leading-none`}>{number}</span>
    </span>
  );
}

/** Plain-text helper for contexts where a component isn't suitable (aria labels etc.). */
export function priceText(amount: number | null, locale: 'en' | 'ur' = 'en', currency = 'PKR') {
  return formatPKR(amount, locale, currency);
}

export function VerificationIndicator({ status }: { status: string }) {
  const { t } = useTranslation(['common']);
  const tone = status === 'verified' ? 'success' : status === 'rejected' ? 'danger' : 'amber';
  return (
    <Badge tone={tone}>
      <ShieldCheck className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      {t(`common:status.${status}`, { defaultValue: status })}
    </Badge>
  );
}

/** Inline verified mark used beside supplier names. Only render when the backend says "verified". */
export function VerifiedMark({ label, className = '' }: { label: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 text-brass-600 ${className}`} title={label}>
      <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function SupplierBadge({
  name,
  city,
  verificationStatus,
}: {
  name: string;
  city?: string;
  verificationStatus?: string;
}) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-canvas font-display text-xs font-medium text-ink">
        {name.charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0">
        <p className="truncate text-[13px] font-medium text-ink">{name}</p>
        {city && <p className="truncate text-[11px] text-ink-400">{city}</p>}
      </div>
      {verificationStatus && <VerificationIndicator status={verificationStatus} />}
    </div>
  );
}

export function MoqIndicator({ moq }: { moq: number | null }) {
  if (moq == null) return null;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-sm border border-line bg-white px-1.5 py-[2px] text-[11px] font-medium tabular-nums text-ink-600 ltr-isolate"
      dir="ltr"
    >
      <span className="text-ink-400">MOQ</span> {moq}
    </span>
  );
}

export type StockLevel = 'in' | 'low' | 'out' | 'none';

export function stockLevel(availableQty: number, moq: number | null, hasOffers = true): StockLevel {
  if (!hasOffers) return 'none';
  if (availableQty <= 0 || (moq != null && availableQty < moq)) return 'out';
  if (availableQty <= 10) return 'low';
  return 'in';
}

/** Dot + label stock signal. */
export function StockDot({ level, label }: { level: StockLevel; label: string }) {
  const dot =
    level === 'in'
      ? 'bg-success'
      : level === 'low'
        ? 'bg-warning'
        : level === 'out'
          ? 'bg-danger'
          : 'bg-ink-300';
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-600">
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}

export function StockIndicator({
  availableQty,
  eligible,
}: {
  availableQty: number;
  eligible: boolean;
}) {
  const { t } = useTranslation(['public']);
  return (
    <Badge
      dot
      tone={!eligible || availableQty === 0 ? 'danger' : availableQty <= 10 ? 'amber' : 'success'}
    >
      <span className="tabular-nums">{t('public:marketplace.availableCount', { count: availableQty })}</span>
    </Badge>
  );
}

export function QuantitySelector({
  value,
  min,
  max,
  disabled,
  ariaLabel,
  onChange,
  size = 'md',
}: {
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  ariaLabel: string;
  onChange: (next: number) => void;
  size?: 'sm' | 'md' | 'lg';
}) {
  const upper = Math.max(min, max);
  const clamp = (n: number) => Math.min(upper, Math.max(min, n));
  const dec = () => onChange(clamp(value - 1));
  const inc = () => onChange(clamp(value + 1));
  const h = size === 'lg' ? 'h-12' : size === 'sm' ? 'h-9' : 'h-11';
  const w = size === 'lg' ? 'w-12' : size === 'sm' ? 'w-9' : 'w-10';

  return (
    <div
      className={`inline-flex ${h} items-stretch overflow-hidden rounded border border-line bg-white transition-colors focus-within:border-ink`}
      dir="ltr"
    >
      <button
        type="button"
        disabled={disabled || value <= min}
        onClick={dec}
        aria-label="Decrease quantity"
        className={`flex ${w} items-center justify-center text-ink transition-colors hover:bg-canvas disabled:text-ink-300 disabled:hover:bg-transparent`}
      >
        <Minus className="h-3.5 w-3.5" strokeWidth={1.5} />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={upper}
        disabled={disabled}
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => {
          const raw = Number(e.target.value);
          onChange(Number.isFinite(raw) && raw > 0 ? Math.min(upper, Math.floor(raw)) : min);
        }}
        onBlur={(e) => onChange(clamp(Number(e.target.value) || min))}
        className="w-14 border-x border-line bg-white text-center text-sm font-medium tabular-nums text-ink focus:outline-none disabled:text-ink-300"
      />
      <button
        type="button"
        disabled={disabled || value >= upper}
        onClick={inc}
        aria-label="Increase quantity"
        className={`flex ${w} items-center justify-center text-ink transition-colors hover:bg-canvas disabled:text-ink-300 disabled:hover:bg-transparent`}
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
      </button>
    </div>
  );
}

export function ProductImageGallery({
  imageUrl,
  alt,
  packSize,
  sku,
}: {
  imageUrl?: string | null;
  alt: string;
  packSize: string;
  sku: string;
}) {
  return (
    <div className="aspect-[4/5] overflow-hidden rounded-md bg-canvas">
      <ProductImage src={imageUrl} alt={alt} fallbackTitle={packSize} fallbackSubtitle={sku} eager />
    </div>
  );
}

export function OrderSummaryCard({
  title,
  rows,
  totalLabel,
  totalAmount,
  currency = 'PKR',
}: {
  title: string;
  rows: Array<{ label: string; value: string }>;
  totalLabel: string;
  totalAmount: number;
  currency?: string;
}) {
  return (
    <div className="rounded-md border border-line bg-canvas p-5 sm:p-6">
      <h3 className="font-display text-base font-normal tracking-[-0.01em] text-ink">{title}</h3>
      <dl className="mt-4 space-y-2.5 text-[13px]">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-3 text-ink-400">
            <dt>{r.label}</dt>
            <dd className="text-end font-medium tabular-nums text-ink">{r.value}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 border-t border-line pt-4">
          <dt className="text-sm font-medium text-ink">{totalLabel}</dt>
          <dd>
            <PriceDisplay amount={totalAmount} currency={currency} size="lg" />
          </dd>
        </div>
      </dl>
    </div>
  );
}
