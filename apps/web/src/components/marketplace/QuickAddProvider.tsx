import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Check } from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';
import { Skeleton } from '../ui/NavigationPrimitives';
import { useToast } from '../ui/Toast';
import { useAuth } from '../../context/AuthContext';
import { translateApiError } from '../../lib/formatters';
import { queryKeys } from '../../lib/queryKeys';
import { marketplaceService, type ComparableOffer } from '../../services/marketplace.service';
import { PriceDisplay, QuantitySelector, VerifiedMark } from './CommercePrimitives';
import { ProductImage } from './ProductImage';

interface QuickAddTarget {
  productId: string;
  /** Pre-select this offer when it is present in the live list. */
  preferredOfferId?: string;
}

interface QuickAddContextValue {
  openQuickAdd: (target: QuickAddTarget) => void;
}

const QuickAddContext = createContext<QuickAddContextValue>({ openQuickAdd: () => undefined });

export function useQuickAdd() {
  return useContext(QuickAddContext);
}

export function QuickAddProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<QuickAddTarget | null>(null);
  const openQuickAdd = useCallback((next: QuickAddTarget) => setTarget(next), []);
  const close = useCallback(() => setTarget(null), []);

  return (
    <QuickAddContext.Provider value={{ openQuickAdd }}>
      {children}
      {target && <QuickAddDrawer target={target} onClose={close} />}
    </QuickAddContext.Provider>
  );
}

function QuickAddDrawer({ target, onClose }: { target: QuickAddTarget; onClose: () => void }) {
  const { t, i18n } = useTranslation(['storefront', 'public', 'common', 'validation']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const { isAuthenticated, user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const isRetailer = isAuthenticated && user?.role === 'retailer';

  const detailQuery = useQuery({
    queryKey: queryKeys.productDetail(target.productId),
    queryFn: () => marketplaceService.getProductDetail(target.productId),
  });

  const product = detailQuery.data?.product;
  const offers = useMemo(() => detailQuery.data?.comparableOffers ?? [], [detailQuery.data]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [qty, setQty] = useState<number>(1);

  // Default selection: preferred offer if still live, else first orderable, else first.
  useEffect(() => {
    if (offers.length === 0 || selectedId) return;
    const preferred = offers.find((o) => o.id === target.preferredOfferId && o.eligibleForOrder);
    const first = preferred ?? offers.find((o) => o.eligibleForOrder) ?? offers[0];
    setSelectedId(first.id);
    setQty(first.moq);
  }, [offers, selectedId, target.preferredOfferId]);

  const selected: ComparableOffer | undefined = offers.find((o) => o.id === selectedId);

  const addMutation = useMutation({
    mutationFn: ({ offerId, quantity }: { offerId: string; quantity: number }) =>
      marketplaceService.upsertCartItem(offerId, quantity),
    onSuccess: () => {
      notify(t('public:marketplace.addToCartSuccess'), 'success');
      void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
      onClose();
    },
    onError: (err) => notify(translateApiError(err, t), 'error'),
  });

  const detailPath = `${isRetailer ? '/retailer/products' : '/marketplace/products'}/${target.productId}`;
  const productName = product ? resolveLocalizedText(product.name, locale) : '';
  const canSubmit =
    isRetailer && selected && selected.eligibleForOrder && qty >= selected.moq && qty <= selected.availableQty;

  const footer = (
    <div className="space-y-3">
      {selected && (
        <div className="flex items-baseline justify-between text-[13px]">
          <span className="text-ink-400">{t('storefront:quickView.subtotal')}</span>
          <PriceDisplay amount={selected.wholesalePrice * qty} size="lg" />
        </div>
      )}
      {isRetailer ? (
        <Button
          fullWidth
          size="lg"
          disabled={!canSubmit}
          isLoading={addMutation.isPending}
          onClick={() => selected && addMutation.mutate({ offerId: selected.id, quantity: qty })}
        >
          {t('storefront:quickView.add')}
        </Button>
      ) : isAuthenticated ? (
        <p className="text-center text-[13px] text-ink-400">{t('storefront:quickView.retailerOnly')}</p>
      ) : (
        <div className="space-y-2">
          <p className="text-center text-[13px] text-ink-400">{t('storefront:quickView.signInPrompt')}</p>
          <Link to="/login" onClick={onClose} className="block">
            <Button fullWidth size="lg">
              {t('common:nav.signIn')}
            </Button>
          </Link>
        </div>
      )}
    </div>
  );

  return (
    <Drawer
      open
      onClose={onClose}
      title={t('storefront:quickView.title')}
      side="end"
      widthClass="w-[26rem]"
      footer={offers.length > 0 ? footer : undefined}
    >
      {detailQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="aspect-[4/3] w-full" />
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : detailQuery.error ? (
        <Alert tone="error">{translateApiError(detailQuery.error, t)}</Alert>
      ) : product ? (
        <div className="space-y-6">
          <div className="flex gap-4">
            <div className="aspect-[4/5] w-24 shrink-0 overflow-hidden rounded bg-canvas">
              <ProductImage
                src={product.imageUrl}
                alt={productName}
                fallbackTitle={product.packSize}
                eager
              />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="dl-eyebrow">{product.brand}</p>
              <h3 className="font-display text-lg font-normal leading-snug tracking-[-0.02em] text-ink">
                {productName}
              </h3>
              <p className="text-[13px] text-ink-400">
                {product.packSize} · {resolveLocalizedText(product.unitLabel, locale)}
              </p>
              <Link
                to={detailPath}
                onClick={onClose}
                className="inline-flex items-center gap-1 pt-1 text-[13px] text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
              >
                {t('storefront:quickView.fullDetails')}
                <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" strokeWidth={1.5} />
              </Link>
            </div>
          </div>

          {offers.length === 0 ? (
            <p className="rounded bg-canvas px-4 py-6 text-center text-[13px] text-ink-400">
              {t('storefront:quickView.noOffers')}
            </p>
          ) : (
            <fieldset className="min-w-0 space-y-2">
              <legend className="mb-2 text-[13px] font-medium text-ink">
                {t('storefront:quickView.chooseOffer')}
              </legend>
              {offers.map((offer, idx) => {
                const active = offer.id === selectedId;
                return (
                  <label
                    key={offer.id}
                    className={`relative flex cursor-pointer items-start gap-3 rounded border p-3.5 transition-colors duration-250 ${
                      active ? 'border-brass bg-brass-50/60' : 'border-line hover:border-brass-300'
                    } ${!offer.eligibleForOrder ? 'opacity-60' : ''}`}
                  >
                    <input
                      type="radio"
                      name="quick-add-offer"
                      className="sr-only"
                      checked={active}
                      onChange={() => {
                        setSelectedId(offer.id);
                        setQty(offer.moq);
                      }}
                    />
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        active ? 'border-brass bg-brass text-white' : 'border-ink-300'
                      }`}
                      aria-hidden="true"
                    >
                      {active && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                        <span className="truncate">{offer.supplier.businessName}</span>
                        {offer.supplier.verificationStatus === 'verified' && (
                          <VerifiedMark label={t('storefront:card.verifiedSupplier')} />
                        )}
                      </span>
                      <span className="mt-0.5 block text-[12px] text-ink-400">
                        {offer.supplier.city} · MOQ {offer.moq} ·{' '}
                        {t('storefront:card.unitsAvailable', { count: offer.availableQty })}
                      </span>
                      {!offer.eligibleForOrder && (
                        <span className="mt-1 block text-[12px] text-danger">
                          {t('storefront:quickView.notEligible')}
                        </span>
                      )}
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <PriceDisplay amount={offer.wholesalePrice} size="md" />
                      {idx === 0 && offers.length > 1 && (
                        <span className="text-[10.5px] font-medium text-brass-600">
                          {t('storefront:quickView.bestPrice')}
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          )}

          {selected && isRetailer && selected.eligibleForOrder && (
            <div className="space-y-2">
              <p className="text-[13px] font-medium text-ink">{t('storefront:quickView.quantity')}</p>
              <QuantitySelector
                value={qty}
                min={selected.moq}
                max={selected.availableQty}
                ariaLabel={t('storefront:quickView.quantity')}
                onChange={setQty}
              />
              <p className="text-[12px] text-ink-400">
                {t('storefront:quickView.moqHint', { moq: selected.moq, max: selected.availableQty })}
              </p>
            </div>
          )}
        </div>
      ) : null}
    </Drawer>
  );
}
