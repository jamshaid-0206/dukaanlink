import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { PriceDisplay, QuantitySelector } from '../../components/marketplace/CommercePrimitives';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState, Skeleton } from '../../components/ui/NavigationPrimitives';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../context/AuthContext';
import { translateApiError } from '../../lib/formatters';
import { queryKeys } from '../../lib/queryKeys';
import { marketService } from '../../services/market.service';
import { marketplaceService, type HydratedCart } from '../../services/marketplace.service';
import { ordersService } from '../../services/orders.service';

type CartRow = HydratedCart['items'][number];

export function RetailerCartPage() {
  const { user } = useAuth();
  const { t, i18n } = useTranslation(['retailer', 'common', 'validation', 'storefront']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [activeSupplierCheckout, setActiveSupplierCheckout] = useState<string | null>(null);
  const [pendingOfferId, setPendingOfferId] = useState<string | null>(null);

  const cartQuery = useQuery({
    queryKey: queryKeys.cart,
    queryFn: marketplaceService.getCart,
  });

  const removeMutation = useMutation({
    mutationFn: (offerId: string) => marketplaceService.removeCartItem(offerId),
    onMutate: (offerId) => setPendingOfferId(offerId),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.cart, updated);
    },
    onError: (err) => notify(translateApiError(err, t), 'error'),
    onSettled: () => setPendingOfferId(null),
  });

  const quantityMutation = useMutation({
    mutationFn: ({ offerId, quantity }: { offerId: string; quantity: number }) =>
      marketplaceService.upsertCartItem(offerId, quantity),
    onMutate: ({ offerId }) => setPendingOfferId(offerId),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.cart, updated);
    },
    onError: (err) => {
      notify(translateApiError(err, t), 'error');
      void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
    },
    onSettled: () => setPendingOfferId(null),
  });

  const modeQuery = useQuery({
    queryKey: ['market', 'checkoutMode'],
    queryFn: marketService.getCheckoutMode,
    staleTime: 5 * 60 * 1000,
  });
  const payOnline = modeQuery.data?.onlinePaymentsEnabled === true;

  const checkoutMutation = useMutation({
    mutationFn: async (vars: { supplierId: string; items: CartRow[] }) => {
      setActiveSupplierCheckout(vars.supplierId);
      const expectedPrices: Record<string, number> = {};
      for (const item of vars.items) {
        expectedPrices[item.offerId] = item.wholesalePrice;
      }
      const idempotencyKey = `chk_${vars.supplierId}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      return ordersService.initiateCheckout({ supplierId: vars.supplierId, expectedPrices }, idempotencyKey);
    },
    onSuccess: (res) => {
      setCheckoutError(null);
      setActiveSupplierCheckout(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders('retailer') });
      navigate(
        res.payment?.gatewaySessionId
          ? `/retailer/payment-result/${res.payment.gatewaySessionId}`
          : `/retailer/orders/${res.order.id}`
      );
    },
    onError: (err) => {
      setActiveSupplierCheckout(null);
      setCheckoutError(translateApiError(err, t));
      void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
    },
  });

  const cart = cartQuery.data;

  const supplierGroups = useMemo(() => {
    const groups = new Map<
      string,
      { supplierId: string; supplierName: string; items: CartRow[]; subtotal: number; allEligible: boolean }
    >();
    for (const item of cart?.items ?? []) {
      const existing = groups.get(item.supplierId);
      if (existing) {
        existing.items.push(item);
        existing.subtotal += item.lineTotal;
        if (!item.eligible) existing.allEligible = false;
      } else {
        groups.set(item.supplierId, {
          supplierId: item.supplierId,
          supplierName: item.supplierName,
          items: [item],
          subtotal: item.lineTotal,
          allEligible: item.eligible,
        });
      }
    }
    return Array.from(groups.values());
  }, [cart]);

  const grandTotal = supplierGroups.reduce((s, g) => s + g.subtotal, 0);
  const profileIncomplete = Boolean(user && !user.businessProfile.isComplete);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={t('storefront:nav.cart')}
        title={t('retailer:cart.title')}
        description={t('retailer:cart.subtitle')}
        actions={
          <Link to="/retailer/catalogue">
            <Button variant="secondary" size="sm">
              {t('retailer:cart.continueBrowsing')}
            </Button>
          </Link>
        }
      />

      {profileIncomplete && (
        <Alert tone="warning" title={t('retailer:cart.incompleteProfileTitle')}>
          {t('retailer:cart.incompleteProfileDesc')}{' '}
          <Link to="/retailer/profile" className="font-medium underline underline-offset-2">
            {t('retailer:cart.completeProfileLink')}
          </Link>
        </Alert>
      )}

      {checkoutError && <Alert tone="error">{checkoutError}</Alert>}
      {cartQuery.error && <Alert tone="error">{translateApiError(cartQuery.error, t)}</Alert>}

      {cartQuery.isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex gap-4 border-b border-line pb-4">
              <Skeleton className="h-24 w-20" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : supplierGroups.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="h-5 w-5" strokeWidth={1.5} />}
          title={t('retailer:cart.emptyTitle')}
          description={t('retailer:cart.emptyDesc')}
          action={
            <Link to="/retailer/catalogue">
              <Button>{t('retailer:cart.browseCta')}</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-12 lg:col-span-8">
            {supplierGroups.map((group) => (
              <section key={group.supplierId} aria-labelledby={`sup-${group.supplierId}`}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink pb-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <h2 id={`sup-${group.supplierId}`} className="truncate font-display text-lg font-normal tracking-[-0.02em]">
                      {group.supplierName}
                    </h2>
                    <Badge tone="neutral">
                      <ShieldCheck className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                      {t('retailer:cart.singleSupplierBadge')}
                    </Badge>
                  </div>
                  <span className="text-[12px] text-ink-400">
                    {t('storefront:pdp.offers', { count: group.items.length })}
                  </span>
                </div>

                <ul className="divide-y divide-line">
                  {group.items.map((row) => {
                    const busy = pendingOfferId === row.offerId;
                    return (
                      <li
                        key={row.offerId}
                        className={`grid grid-cols-[72px_1fr] gap-4 py-5 transition-opacity sm:grid-cols-[84px_1fr_auto] sm:gap-5 ${
                          busy ? 'opacity-60' : ''
                        }`}
                      >
                        <Link
                          to={`/retailer/products/${row.productId}`}
                          className="flex aspect-[4/5] flex-col items-center justify-center rounded bg-canvas px-1 text-center"
                          aria-hidden="true"
                          tabIndex={-1}
                        >
                          <span className="font-display text-[13px] font-light leading-tight text-ink">{row.packSize}</span>
                          <span className="mt-1 text-[9px] uppercase tracking-[0.12em] text-ink-400">{row.brand}</span>
                        </Link>

                        <div className="min-w-0 space-y-1.5">
                          <p className="dl-eyebrow">{row.brand}</p>
                          <Link
                            to={`/retailer/products/${row.productId}`}
                            className="block text-[15px] leading-snug text-ink decoration-line underline-offset-4 hover:underline"
                          >
                            {resolveLocalizedText(row.productName, locale)}
                          </Link>
                          <p className="text-[12.5px] text-ink-400">
                            {row.variantLabel} · {row.packSize} · {resolveLocalizedText(row.unitLabel, locale)}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {row.eligible ? (
                              <Badge tone="success" dot>
                                {t('retailer:cart.eligible')}
                              </Badge>
                            ) : (
                              <Badge tone="danger" dot>
                                {row.ineligibleReason || t('retailer:cart.unavailable')}
                              </Badge>
                            )}
                            <span className="text-[12px] text-ink-400">
                              MOQ {row.moq} · {t('storefront:card.unitsAvailable', { count: row.availableQty })}
                            </span>
                          </div>

                          {/* Mobile controls */}
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 sm:hidden">
                            <QuantitySelector
                              value={row.quantity}
                              min={row.moq}
                              max={Math.max(row.moq, row.availableQty)}
                              disabled={busy}
                              size="sm"
                              ariaLabel={`${t('common:orders.quantity')} — ${resolveLocalizedText(row.productName, locale)}`}
                              onChange={(next) =>
                                next !== row.quantity && quantityMutation.mutate({ offerId: row.offerId, quantity: next })
                              }
                            />
                            <PriceDisplay amount={row.lineTotal} size="md" />
                          </div>
                        </div>

                        <div className="hidden flex-col items-end justify-between gap-3 sm:flex">
                          <div className="flex items-start gap-2">
                            <div className="text-end">
                              <PriceDisplay amount={row.lineTotal} size="md" />
                              <p className="mt-1 text-[11px] tabular-nums text-ink-400 ltr-isolate" dir="ltr">
                                {row.quantity} × PKR {row.wholesalePrice.toLocaleString('en-PK')}
                              </p>
                            </div>
                          </div>
                          <QuantitySelector
                            value={row.quantity}
                            min={row.moq}
                            max={Math.max(row.moq, row.availableQty)}
                            disabled={busy}
                            size="sm"
                            ariaLabel={`${t('common:orders.quantity')} — ${resolveLocalizedText(row.productName, locale)}`}
                            onChange={(next) =>
                              next !== row.quantity && quantityMutation.mutate({ offerId: row.offerId, quantity: next })
                            }
                          />
                        </div>

                        <div className="col-span-2 flex justify-end sm:col-span-3 sm:-mt-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => removeMutation.mutate(row.offerId)}
                            className="inline-flex h-9 items-center gap-1 rounded px-2 text-[12px] text-ink-400 transition-colors hover:bg-danger-bg hover:text-danger disabled:opacity-50"
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                            {t('retailer:cart.remove')}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-2 flex flex-col gap-4 rounded-md bg-canvas p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[12px] text-ink-400">{t('retailer:cart.subtotal')}</p>
                    <PriceDisplay amount={group.subtotal} size="lg" />
                    <p className="mt-1 max-w-sm text-[11.5px] leading-relaxed text-ink-400">
                      {payOnline ? t('retailer:checkout.serverRule') : t('retailer:checkout.payOnDeliveryRule')}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link to={`/retailer/checkout/${group.supplierId}`}>
                      <Button variant="secondary">{t('retailer:cart.checkoutSummary')}</Button>
                    </Link>
                    <Button
                      disabled={!group.allEligible || profileIncomplete || checkoutMutation.isPending || modeQuery.isLoading}
                      isLoading={checkoutMutation.isPending && activeSupplierCheckout === group.supplierId}
                      rightIcon={<ArrowRight className="h-4 w-4 rtl:rotate-180" strokeWidth={1.5} />}
                      onClick={() => checkoutMutation.mutate({ supplierId: group.supplierId, items: group.items })}
                    >
                      {payOnline ? t('retailer:cart.reserveAndPay') : t('retailer:checkout.placeOrder')}
                    </Button>
                  </div>
                </div>
              </section>
            ))}
          </div>

          <aside className="lg:col-span-4">
            <div className="rounded-md border border-line p-6 lg:sticky lg:top-24">
              <p className="dl-eyebrow">{t('storefront:quickView.subtotal')}</p>
              <PriceDisplay amount={grandTotal} size="xl" className="mt-3" />
              <dl className="mt-6 space-y-2.5 border-t border-line pt-5 text-[13px]">
                {supplierGroups.map((g) => (
                  <div key={g.supplierId} className="flex items-center justify-between gap-3">
                    <dt className="truncate text-ink-400">{g.supplierName}</dt>
                    <dd className="tabular-nums text-ink ltr-isolate" dir="ltr">
                      PKR {g.subtotal.toLocaleString('en-PK')}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-5 border-t border-line pt-5 text-[12px] leading-relaxed text-ink-400">
                {t('retailer:cart.subtitle')}
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
