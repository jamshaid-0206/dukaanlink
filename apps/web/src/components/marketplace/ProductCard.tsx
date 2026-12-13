import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import type { ProductCatalogueItem } from '../../services/marketplace.service';
import { PriceDisplay, StockDot, VerifiedMark, stockLevel } from './CommercePrimitives';
import { ProductImage } from './ProductImage';
import { useQuickAdd } from './QuickAddProvider';

export type ProductCardVariant = 'default' | 'feature' | 'compact' | 'row';

interface ProductCardProps {
  product: ProductCatalogueItem;
  detailBasePath: string;
  variant?: ProductCardVariant;
  /** Catalogue plate number shown on feature cards ("No. 01"). */
  index?: number;
  eagerImage?: boolean;
}

/**
 * Editorial product card.
 *
 * Anatomy: an off-white photographic "plate" carries the product; text sits beneath on
 * the page itself (no boxed card). Hover gently scales the photograph, draws a hairline
 * around the plate and slides in the add action. On touch devices the add action is
 * always visible beneath the price, and adding always goes through the quick-add sheet
 * (supplier + MOQ-validated quantity), so a tap on the card can never add to cart by accident.
 */
export function ProductCard({
  product,
  detailBasePath,
  variant = 'default',
  index,
  eagerImage = false,
}: ProductCardProps) {
  const { t, i18n } = useTranslation(['storefront', 'public']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const { openQuickAdd } = useQuickAdd();

  const name = resolveLocalizedText(product.name, locale);
  const unit = resolveLocalizedText(product.unitLabel, locale);
  const href = `${detailBasePath}/${product.id}`;
  const summary = product.offerSummary;
  const hasOffers = summary.offerCount > 0;
  const level = stockLevel(summary.totalAvailableQty, summary.minMoq, hasOffers);
  const stockLabel =
    level === 'in'
      ? t('storefront:card.inStock')
      : level === 'low'
        ? t('storefront:card.lowStock')
        : level === 'out'
          ? t('storefront:card.outOfStock')
          : t('storefront:card.noOffers');
  const supplierCount = summary.supplierCount ?? summary.offerCount;
  const best = summary.bestOffer ?? null;
  const hasRange =
    summary.highestPrice != null && summary.lowestPrice != null && summary.highestPrice > summary.lowestPrice;
  const canAdd = hasOffers && level !== 'out';

  const handleAdd = () =>
    openQuickAdd({ productId: product.id, preferredOfferId: best?.offerId });

  const aspect =
    variant === 'feature' ? 'aspect-[4/5]' : variant === 'compact' ? 'aspect-square' : 'aspect-[4/5]';

  const renderAdd = (className = '') => (
    <button
      type="button"
      onClick={handleAdd}
      disabled={!canAdd}
      aria-label={`${t('storefront:card.quickAdd')}: ${name}`}
      className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-brass px-4 text-[13px] font-medium text-white shadow-accent transition-colors duration-250 hover:bg-brass-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/35 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-brass-300 disabled:shadow-none ${className}`}
    >
      <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      {t('storefront:card.quickAdd')}
    </button>
  );

  /* ---------- Row (list view) ---------- */
  if (variant === 'row') {
    return (
      <article className="group grid grid-cols-[96px_1fr] gap-4 border-b border-line py-5 sm:grid-cols-[132px_1fr_auto] sm:gap-6">
        <Link
          to={href}
          tabIndex={-1}
          aria-hidden="true"
          className="relative block aspect-[4/5] overflow-hidden rounded bg-canvas"
        >
          <div className="h-full w-full transition-transform duration-450 ease-editorial group-hover:scale-[1.04]">
            <ProductImage src={product.imageUrl} alt="" fallbackTitle={product.packSize} />
          </div>
        </Link>
        <div className="min-w-0 space-y-1.5">
          <p className="dl-eyebrow truncate">
            {product.brand}
            {product.category && <> · {resolveLocalizedText(product.category.name, locale)}</>}
          </p>
          <h3 className="font-display text-base font-normal leading-snug tracking-[-0.015em] text-ink">
            <Link to={href} className="decoration-line underline-offset-4 hover:underline">
              {name}
            </Link>
          </h3>
          <p className="text-[13px] text-ink-400">
            {product.packSize} · {unit}
            {summary.minMoq != null && <> · {t('storefront:card.moq', { count: summary.minMoq })}</>}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
            <StockDot level={level} label={stockLabel} />
            {best && (
              <span className="inline-flex min-w-0 items-center gap-1 text-[12px] text-ink-400">
                <VerifiedMark label={t('storefront:card.verifiedSupplier')} />
                <span className="truncate">{best.supplier.businessName}</span>
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-3 pt-2 sm:hidden">
            <PriceDisplay amount={summary.lowestPrice} size="md" />
            {renderAdd()}
          </div>
        </div>
        <div className="hidden flex-col items-end justify-between gap-3 sm:flex">
          <div className="text-end">
            <p className="text-[11px] text-ink-400">{t('storefront:card.from')}</p>
            <PriceDisplay amount={summary.lowestPrice} size="lg" />
            {supplierCount > 0 && (
              <p className="mt-1 text-[11px] text-ink-400">
                {t('storefront:card.suppliers', { count: supplierCount })}
              </p>
            )}
          </div>
          {renderAdd()}
        </div>
      </article>
    );
  }

  /* ---------- Grid variants ---------- */
  const isFeature = variant === 'feature';
  const isCompact = variant === 'compact';

  return (
    <article className="group relative flex flex-col">
      {/* Photographic plate */}
      <div
        className={`relative ${aspect} overflow-hidden rounded-md bg-canvas ring-1 ring-inset ring-transparent transition-[box-shadow] duration-450 ease-editorial group-hover:shadow-card group-hover:ring-line`}
      >
        <Link
          to={href}
          tabIndex={-1}
          aria-hidden="true"
          className="absolute inset-0 block"
        >
          <div className="h-full w-full transition-transform duration-700 ease-editorial will-change-transform group-hover:scale-[1.045] motion-reduce:transform-none">
            <ProductImage
              src={product.imageUrl}
              alt=""
              fallbackTitle={product.packSize}
              fallbackSubtitle={product.brand}
              eager={eagerImage}
              sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
            />
          </div>
        </Link>

        {/* Plate captions */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          {isFeature && index != null ? (
            <span className="rounded-sm bg-white/90 px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums tracking-[0.06em] text-ink">
              {t('storefront:home.categoryIndex', { n: String(index).padStart(2, '0') })}
            </span>
          ) : product.category && !isCompact ? (
            <span className="truncate rounded-sm bg-white/90 px-1.5 py-0.5 text-[10.5px] font-medium text-ink-600">
              {resolveLocalizedText(product.category.name, locale)}
            </span>
          ) : (
            <span />
          )}
          {level !== 'in' && (
            <span className="rounded-sm bg-white/90 px-1.5 py-0.5">
              <StockDot level={level} label={stockLabel} />
            </span>
          )}
        </div>

        {/* Hover action bar (pointer devices only) */}
        {!isCompact && (
          <div className="absolute inset-x-0 bottom-0 hidden translate-y-2 p-3 opacity-0 transition-[opacity,transform] duration-350 ease-editorial group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 [@media(hover:hover)]:block">
            <div className="flex gap-2">
              {renderAdd('flex-1')}
              <Link
                to={href}
                className="inline-flex h-10 items-center justify-center rounded border border-line bg-white/95 px-3.5 text-[13px] font-medium text-ink transition-colors duration-250 hover:border-ink"
              >
                {t('storefront:card.viewDetails')}
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Caption */}
      <div className={`flex flex-1 flex-col ${isCompact ? 'pt-3' : 'pt-4'}`}>
        <div className="flex items-center justify-between gap-3">
          <p className="dl-eyebrow truncate">{product.brand}</p>
          {!isCompact && supplierCount > 0 && (
            <p className="shrink-0 text-[11px] text-ink-400">
              {t('storefront:card.suppliers', { count: supplierCount })}
            </p>
          )}
        </div>

        <h3
          className={`mt-1.5 font-display font-normal leading-snug tracking-[-0.015em] text-ink ${
            isFeature ? 'text-lg' : isCompact ? 'text-sm' : 'text-[15px]'
          }`}
        >
          <Link
            to={href}
            className="line-clamp-2 decoration-line underline-offset-4 transition-colors focus-visible:underline hover:underline"
          >
            {name}
          </Link>
        </h3>

        <p className="mt-1 text-[12.5px] text-ink-400">
          {product.packSize} · {unit}
          {!isCompact && summary.minMoq != null && (
            <> · {t('storefront:card.moq', { count: summary.minMoq })}</>
          )}
        </p>

        <div className="mt-auto pt-3">
          <div className="flex items-end justify-between gap-2 border-t border-line pt-3">
            <div className="min-w-0">
              {hasOffers ? (
                <>
                  <span className="block text-[11px] text-ink-400">
                    {hasRange ? t('storefront:card.from') : t('public:marketplace.priceCol')}
                  </span>
                  <PriceDisplay amount={summary.lowestPrice} size={isFeature ? 'lg' : 'md'} />
                </>
              ) : (
                <span className="text-[13px] text-ink-400">{t('storefront:card.noOffers')}</span>
              )}
            </div>
            {!isCompact && level === 'in' && <StockDot level={level} label={stockLabel} />}
          </div>

          {!isCompact && best && (
            <p className="mt-2 flex min-w-0 items-center gap-1 text-[12px] text-ink-400">
              <VerifiedMark label={t('storefront:card.verifiedSupplier')} />
              <span className="truncate">
                {best.supplier.businessName}
                {best.supplier.city && <span className="text-ink-300"> · {best.supplier.city}</span>}
              </span>
            </p>
          )}

          {/* Touch devices: action always visible, never hover-dependent */}
          {!isCompact && (
            <div className="mt-3 [@media(hover:hover)]:hidden">
              {renderAdd('w-full')}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
