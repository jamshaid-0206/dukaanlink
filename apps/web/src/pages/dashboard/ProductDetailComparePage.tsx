import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Check, MapPin, ShoppingBag, Truck } from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import {
  PriceDisplay,
  QuantitySelector,
  StockIndicator,
  VerificationIndicator,
  VerifiedMark,
} from '../../components/marketplace/CommercePrimitives';
import { ProductGrid } from '../../components/marketplace/ProductGrid';
import { ProductImage } from '../../components/marketplace/ProductImage';
import { Reveal } from '../../components/motion/Reveal';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { Breadcrumb, Skeleton } from '../../components/ui/NavigationPrimitives';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../context/AuthContext';
import { useMarketConfig } from '../../hooks/useMarketConfig';
import { formatDate, translateApiError } from '../../lib/formatters';
import { queryKeys } from '../../lib/queryKeys';
import { marketplaceService, type ComparableOffer } from '../../services/marketplace.service';

interface ProductDetailComparePageProps {
  mode?: 'retailer' | 'public';
}

export function ProductDetailComparePage({ mode = 'retailer' }: ProductDetailComparePageProps) {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation(['storefront', 'public', 'retailer', 'common', 'validation']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const { isAuthenticated, user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const { data: market } = useMarketConfig();
  const buyBoxRef = useRef<HTMLDivElement>(null);

  const canOrder = isAuthenticated && user?.role === 'retailer';
  const cataloguePath = mode === 'retailer' ? '/retailer/catalogue' : '/marketplace';
  const supplierBasePath = mode === 'retailer' ? '/retailer/suppliers' : '/marketplace/suppliers';
  const detailBasePath = mode === 'retailer' ? '/retailer/products' : '/marketplace/products';

  const detailQuery = useQuery({
    queryKey: queryKeys.productDetail(id || ''),
    queryFn: () => marketplaceService.getProductDetail(id!),
    enabled: Boolean(id),
  });

  const product = detailQuery.data?.product;
  const offers = useMemo(() => detailQuery.data?.comparableOffers ?? [], [detailQuery.data]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);

  // Reset selection when navigating between products.
  useEffect(() => {
    setSelectedId(null);
  }, [id]);

  useEffect(() => {
    if (offers.length === 0 || (selectedId && offers.some((o) => o.id === selectedId))) return;
    const first = offers.find((o) => o.eligibleForOrder) ?? offers[0];
    setSelectedId(first.id);
    setQty(first.moq);
  }, [offers, selectedId]);

  const selected = offers.find((o) => o.id === selectedId);

  const relatedParams = {
    page: 1,
    limit: 5,
    categoryId: product?.category?.id,
    sort: 'newest',
  };
  const relatedQuery = useQuery({
    queryKey: queryKeys.products(relatedParams),
    queryFn: () => marketplaceService.listProducts(relatedParams),
    enabled: Boolean(product?.category?.id),
  });
  const related = (relatedQuery.data?.items ?? []).filter((p) => p.id !== id).slice(0, 4);

  const addToCartMutation = useMutation({
    mutationFn: ({ offerId, quantity }: { offerId: string; quantity: number }) =>
      marketplaceService.upsertCartItem(offerId, quantity),
    onSuccess: () => {
      notify(t('public:marketplace.addToCartSuccess'), 'success');
      void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
    },
    onError: (err) => {
      notify(translateApiError(err, t), 'error');
    },
  });

  const selectOffer = (offer: ComparableOffer, scroll = false) => {
    setSelectedId(offer.id);
    setQty(offer.moq);
    if (scroll) buyBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const prices = offers.map((o) => o.wholesalePrice);
  const lowest = prices.length ? Math.min(...prices) : null;
  const highest = prices.length ? Math.max(...prices) : null;
  const name = product ? resolveLocalizedText(product.name, locale) : '';
  const description = product ? resolveLocalizedText(product.description, locale) : '';
  const zones = market?.serviceZones ?? [];
  const selectedZone = selected?.supplier.zoneCode
    ? zones.find((z) => z.code === selected.supplier.zoneCode)
    : undefined;

  const canSubmit =
    canOrder && selected && selected.eligibleForOrder && qty >= selected.moq && qty <= selected.availableQty;

  const columns: TableColumn<ComparableOffer>[] = [
    {
      key: 'supplier',
      header: t('public:marketplace.supplierCol'),
      render: (row) => (
        <div className="min-w-0">
          <Link
            to={`${supplierBasePath}/${row.supplier.id}`}
            className="font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
          >
            {row.supplier.businessName}
          </Link>
          <p className="text-[12px] text-ink-400">{row.supplier.city}</p>
        </div>
      ),
    },
    {
      key: 'verification',
      header: t('public:marketplace.verificationCol'),
      render: (row) => <VerificationIndicator status={row.supplier.verificationStatus} />,
    },
    {
      key: 'price',
      header: t('public:marketplace.priceCol'),
      align: 'right',
      render: (row) => <PriceDisplay amount={row.wholesalePrice} size="sm" />,
    },
    {
      key: 'moq',
      header: 'MOQ',
      align: 'right',
      render: (row) => <span className="tabular-nums">{row.moq}</span>,
    },
    {
      key: 'available',
      header: t('public:marketplace.availableCol'),
      align: 'right',
      render: (row) => <StockIndicator availableQty={row.availableQty} eligible={row.eligibleForOrder} />,
    },
    {
      key: 'updatedAt',
      header: t('public:marketplace.updatedCol'),
      align: 'right',
      hideOnMobile: true,
      render: (row) => (
        <span className="text-[12px] text-ink-400 ltr-isolate" dir="ltr">
          {formatDate(row.updatedAt, locale)}
        </span>
      ),
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      render: (row) =>
        row.id === selectedId ? (
          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-ink">
            <Check className="h-3.5 w-3.5" strokeWidth={2} />
            {t('storefront:pdp.selected')}
          </span>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => selectOffer(row, true)}>
            {t('storefront:pdp.select')}
          </Button>
        ),
    },
  ];

  const isPublic = mode === 'public';

  if (detailQuery.isLoading) {
    return (
      <div className={isPublic ? 'dl-container py-8 lg:py-12' : ''}>
        <Skeleton className="h-3 w-48" />
        <div className="mt-8 grid gap-10 lg:grid-cols-12">
          <Skeleton className="aspect-[4/5] w-full lg:col-span-7" />
          <div className="space-y-4 lg:col-span-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-10 w-4/5" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="mt-6 h-12 w-40" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={isPublic ? 'dl-container py-8 lg:py-12' : ''}>
      <Breadcrumb
        items={[
          { label: t('retailer:catalogue.title'), to: cataloguePath },
          ...(product?.category
            ? [
                {
                  label: resolveLocalizedText(product.category.name, locale),
                  to: `${cataloguePath}?category=${encodeURIComponent(product.category.id)}`,
                },
              ]
            : []),
          { label: name || t('retailer:catalogue.compareOffers') },
        ]}
      />

      {detailQuery.error && (
        <Alert tone="error" className="mt-6">
          {translateApiError(detailQuery.error, t)}
        </Alert>
      )}

      {product && (
        <>
          <div className="mt-6 grid grid-cols-1 gap-10 lg:mt-8 lg:grid-cols-12 lg:gap-12 xl:gap-16">
            {/* Gallery */}
            <div className="min-w-0 lg:col-span-7">
              <div className="lg:sticky lg:top-28">
                <div className="aspect-[4/5] animate-fade-in overflow-hidden rounded-md bg-canvas sm:aspect-[5/5] lg:aspect-[4/5]">
                  <ProductImage
                    src={product.imageUrl}
                    alt={name}
                    fallbackTitle={product.packSize}
                    fallbackSubtitle={t('storefront:pdp.noImage')}
                    eager
                  />
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] text-ink-400">
                  <span className="font-mono ltr-isolate" dir="ltr">
                    {product.canonicalSku}
                  </span>
                  <span>
                    {product.variantLabel} · {product.packSize}
                  </span>
                </div>
              </div>
            </div>

            {/* Buy box */}
            <div ref={buyBoxRef} className="min-w-0 scroll-mt-28 lg:col-span-5">
              <p className="dl-eyebrow">
                {product.brand}
                {product.category && <> · {resolveLocalizedText(product.category.name, locale)}</>}
              </p>
              <h1 className="dl-display mt-3 text-[32px] leading-[1.08] sm:text-[40px]">{name}</h1>
              <p className="mt-3 text-[14px] text-ink-400">
                {product.variantLabel} · {product.packSize} · {resolveLocalizedText(product.unitLabel, locale)}
              </p>

              <div className="mt-8 border-y border-line py-6">
                {offers.length > 0 ? (
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="text-[12px] text-ink-400">{t('storefront:pdp.bestPrice')}</p>
                      <PriceDisplay amount={lowest} size="xl" className="mt-1" />
                      <p className="mt-1.5 text-[12px] text-ink-400">
                        {t('storefront:card.perUnit', { unit: resolveLocalizedText(product.unitLabel, locale) })}
                      </p>
                    </div>
                    <div className="text-end">
                      <p className="text-[12px] text-ink-400">{t('storefront:pdp.offers', { count: offers.length })}</p>
                      {highest != null && lowest != null && highest > lowest && (
                        <p className="mt-1 text-[13px] tabular-nums text-ink ltr-isolate" dir="ltr">
                          PKR {lowest.toLocaleString('en-PK')} – {highest.toLocaleString('en-PK')}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-[14px] text-ink-400">{t('storefront:pdp.noOffers')}</p>
                )}
              </div>

              {offers.length > 0 && (
                <fieldset className="mt-6 min-w-0 space-y-2">
                  <legend className="mb-3 text-[13px] font-medium text-ink">{t('storefront:pdp.orderFrom')}</legend>
                  {offers.map((offer, idx) => {
                    const active = offer.id === selectedId;
                    return (
                      <label
                        key={offer.id}
                        className={`flex cursor-pointer items-center gap-3 rounded border p-4 transition-colors duration-250 ${
                          active ? 'border-brass bg-brass-50/60' : 'border-line hover:border-brass-300'
                        } ${!offer.eligibleForOrder ? 'opacity-60' : ''}`}
                      >
                        <input
                          type="radio"
                          name="pdp-offer"
                          className="sr-only"
                          checked={active}
                          onChange={() => selectOffer(offer)}
                        />
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            active ? 'border-brass bg-brass text-white' : 'border-ink-300'
                          }`}
                          aria-hidden="true"
                        >
                          {active && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 text-[14px] text-ink">
                            <span className="truncate">{offer.supplier.businessName}</span>
                            {offer.supplier.verificationStatus === 'verified' && (
                              <VerifiedMark label={t('storefront:card.verifiedSupplier')} />
                            )}
                          </span>
                          <span className="mt-0.5 block text-[12px] text-ink-400">
                            MOQ {offer.moq} · {t('storefront:card.unitsAvailable', { count: offer.availableQty })}
                          </span>
                        </span>
                        <span className="flex flex-col items-end">
                          <PriceDisplay amount={offer.wholesalePrice} size="md" />
                          {idx === 0 && offers.length > 1 && (
                            <span className="mt-0.5 text-[10.5px] font-medium text-brass-600">
                              {t('storefront:quickView.bestPrice')}
                            </span>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
              )}

              {selected && (
                <div className="mt-6 space-y-4">
                  {canOrder ? (
                    selected.eligibleForOrder ? (
                      <>
                        <div className="flex flex-wrap items-center gap-3">
                          <QuantitySelector
                            value={qty}
                            min={selected.moq}
                            max={selected.availableQty}
                            ariaLabel={t('storefront:pdp.quantity')}
                            onChange={setQty}
                            size="lg"
                          />
                          <Button
                            size="lg"
                            className="flex-1"
                            disabled={!canSubmit}
                            isLoading={addToCartMutation.isPending}
                            leftIcon={<ShoppingBag className="h-4 w-4" strokeWidth={1.5} />}
                            onClick={() => addToCartMutation.mutate({ offerId: selected.id, quantity: qty })}
                          >
                            {t('storefront:pdp.addToCart')}
                          </Button>
                        </div>
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="text-ink-400">
                            {t('storefront:pdp.moqRule', { moq: selected.moq, available: selected.availableQty })}
                          </span>
                          <span className="flex items-baseline gap-2">
                            <span className="text-ink-400">{t('storefront:pdp.subtotal')}</span>
                            <PriceDisplay amount={selected.wholesalePrice * qty} size="md" />
                          </span>
                        </div>
                        <Link
                          to="/retailer/cart"
                          className="inline-block text-[13px] text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
                        >
                          {t('retailer:catalogue.viewCart')}
                        </Link>
                      </>
                    ) : (
                      <Alert tone="warning">{t('storefront:pdp.notEligible')}</Alert>
                    )
                  ) : (
                    <div className="rounded bg-canvas p-5">
                      <p className="text-[14px] text-ink">{t('public:marketplace.signInToOrder')}</p>
                      {!isAuthenticated && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          <Link to="/login">
                            <Button size="md">{t('common:nav.signIn')}</Button>
                          </Link>
                          <Link to="/register">
                            <Button size="md" variant="secondary">
                              {t('common:nav.openAccount')}
                            </Button>
                          </Link>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Selected supplier + delivery */}
                  <div className="divide-y divide-line border-y border-line">
                    <Link
                      to={`${supplierBasePath}/${selected.supplier.id}`}
                      className="group flex items-center justify-between gap-3 py-4"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-canvas font-display text-[13px] text-ink">
                          {selected.supplier.businessName.charAt(0).toUpperCase()}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[14px] text-ink">{selected.supplier.businessName}</span>
                          <span className="mt-0.5 flex items-center gap-1 text-[12px] text-ink-400">
                            <MapPin className="h-3 w-3" strokeWidth={1.5} />
                            {selected.supplier.city}
                            {selectedZone && <> · {resolveLocalizedText(selectedZone.name, locale)}</>}
                          </span>
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        <VerificationIndicator status={selected.supplier.verificationStatus} />
                        <ArrowRight
                          className="h-4 w-4 text-ink-300 transition-transform duration-350 group-hover:translate-x-0.5 group-hover:text-ink rtl:rotate-180"
                          strokeWidth={1.5}
                        />
                      </span>
                    </Link>
                    <div className="flex gap-3 py-4">
                      <Truck className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" strokeWidth={1.5} />
                      <div className="text-[13px] leading-relaxed">
                        <p className="font-medium text-ink">{t('storefront:pdp.delivery')}</p>
                        <p className="mt-1 text-ink-400">{t('storefront:pdp.deliveryBody')}</p>
                        {zones.length > 0 && (
                          <p className="mt-2 text-ink-400">
                            <span className="text-ink-600">{t('storefront:pdp.deliveryZones')}:</span>{' '}
                            {zones.map((z) => resolveLocalizedText(z.name, locale)).join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Specifications + description */}
          <section className="mt-20 grid grid-cols-1 gap-10 border-t border-line pt-10 lg:grid-cols-12">
            <Reveal className="lg:col-span-4">
              <h2 className="dl-section-title">{t('storefront:pdp.specifications')}</h2>
            </Reveal>
            <Reveal className="lg:col-span-8" delay={80}>
              <dl className="grid sm:grid-cols-2 sm:gap-x-10">
                {[
                  [t('storefront:pdp.specBrand'), product.brand],
                  [t('storefront:pdp.specCategory'), product.category ? resolveLocalizedText(product.category.name, locale) : '—'],
                  [t('storefront:pdp.specVariant'), product.variantLabel],
                  [t('storefront:pdp.specPack'), product.packSize],
                  [t('storefront:pdp.specUnit'), resolveLocalizedText(product.unitLabel, locale)],
                  [t('storefront:pdp.specUnitType'), product.unitType],
                  [t('storefront:pdp.specSku'), product.canonicalSku],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between gap-4 border-b border-line py-3.5 text-[14px]">
                    <dt className="text-ink-400">{label}</dt>
                    <dd className="text-end capitalize text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
              {description && (
                <div className="mt-8">
                  <h3 className="text-[13px] font-medium text-ink">{t('storefront:pdp.description')}</h3>
                  <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-600">{description}</p>
                </div>
              )}
            </Reveal>
          </section>

          {/* Supplier comparison */}
          {offers.length > 0 && (
            <section className="mt-20">
              <Reveal>
                <div className="border-b border-line pb-5">
                  <h2 className="dl-section-title">{t('storefront:pdp.compareTitle')}</h2>
                  <p className="mt-2 max-w-2xl text-[14px] text-ink-400">
                    {t('storefront:pdp.compareBody', { variant: product.variantLabel, packSize: product.packSize })}
                  </p>
                </div>
              </Reveal>
              <div className="mt-6">
                <DataTable
                  columns={columns}
                  rows={offers}
                  rowKey={(row) => row.id}
                  emptyTitle={t('retailer:catalogue.emptyTitle')}
                  emptyDescription={t('retailer:catalogue.emptyDesc')}
                />
              </div>
            </section>
          )}

          {/* Related */}
          {related.length > 0 && (
            <section className="mt-20 border-t border-line pt-10">
              <div className="mb-8 flex items-end justify-between gap-4">
                <h2 className="dl-section-title">
                  {product.category
                    ? t('storefront:pdp.related', { category: resolveLocalizedText(product.category.name, locale) })
                    : t('storefront:pdp.relatedFallback')}
                </h2>
                {product.category && (
                  <Link
                    to={`${cataloguePath}?category=${encodeURIComponent(product.category.id)}`}
                    className="shrink-0 text-[13px] text-ink underline decoration-line underline-offset-[6px] hover:decoration-ink"
                  >
                    {t('storefront:home.viewAll')}
                  </Link>
                )}
              </div>
              <ProductGrid products={related} detailBasePath={detailBasePath} columns="related" />
            </section>
          )}
        </>
      )}
    </div>
  );
}
