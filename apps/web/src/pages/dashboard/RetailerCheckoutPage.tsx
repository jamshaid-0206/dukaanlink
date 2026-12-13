import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, MapPin } from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { queryKeys } from '../../lib/queryKeys';
import { marketplaceService, type HydratedCart } from '../../services/marketplace.service';
import { marketService } from '../../services/market.service';
import { ordersService } from '../../services/orders.service';
import { ApiClientError } from '../../services/api';

type CartRow = HydratedCart['items'][number];

export function RetailerCheckoutPage() {
  const { supplierId } = useParams<{ supplierId: string }>();
  const { user } = useAuth();
  const { t, i18n } = useTranslation(['retailer']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const modeQuery = useQuery({
    queryKey: ['market', 'checkoutMode'],
    queryFn: marketService.getCheckoutMode,
    staleTime: 5 * 60 * 1000,
  });
  const payOnline = modeQuery.data?.onlinePaymentsEnabled === true;

  const cartQuery = useQuery({
    queryKey: queryKeys.cart,
    queryFn: marketplaceService.getCart,
  });

  const supplierItems = useMemo(
    () => (cartQuery.data?.items ?? []).filter((i) => i.supplierId === supplierId),
    [cartQuery.data, supplierId]
  );

  const subtotal = useMemo(
    () => supplierItems.reduce((sum, i) => sum + i.lineTotal, 0),
    [supplierItems]
  );
  const allEligible = supplierItems.length > 0 && supplierItems.every((i) => i.eligible);
  const supplierName = supplierItems[0]?.supplierName || 'Wholesaler';

  const checkoutMutation = useMutation({
    mutationFn: async () => {
      const expectedPrices: Record<string, number> = {};
      for (const item of supplierItems) {
        expectedPrices[item.offerId] = item.wholesalePrice;
      }
      const idempotencyKey = `chk_${supplierId}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      return ordersService.initiateCheckout(
        { supplierId: supplierId!, expectedPrices },
        idempotencyKey
      );
    },
    onSuccess: (res) => {
      setCheckoutError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders('retailer') });
      if (res.payment?.gatewaySessionId) {
        navigate(`/retailer/payment-result/${res.payment.gatewaySessionId}`);
      } else {
        navigate(`/retailer/orders/${res.order.id}`);
      }
    },
    onError: (err) => {
      setCheckoutError(
        err instanceof ApiClientError ? err.message : 'Unable to initiate checkout session.'
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
    },
  });

  const columns: TableColumn<CartRow>[] = [
    {
      key: 'product',
      header: 'Product',
      render: (r) => (
        <div>
          <p className="font-semibold text-charcoal">{resolveLocalizedText(r.productName, locale)}</p>
          <p className="text-xs text-charcoal-400">
            {r.brand} &middot; {r.packSize}
          </p>
        </div>
      ),
    },
    {
      key: 'qty',
      header: 'Quantity',
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.quantity}</span>,
    },
    {
      key: 'price',
      header: 'Unit Price',
      align: 'right',
      render: (r) => <span dir="ltr">PKR {r.wholesalePrice.toLocaleString()}</span>,
    },
    {
      key: 'total',
      header: 'Line Total',
      align: 'right',
      render: (r) => (
        <span className="font-semibold tabular-nums" dir="ltr">
          PKR {r.lineTotal.toLocaleString()}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${t('retailer:checkout.title')} — ${supplierName}`}
        description={payOnline ? t('retailer:checkout.subtitle') : t('retailer:checkout.subtitlePlace')}
        actions={
          <Link to="/retailer/cart">
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />}
            >
              {t('retailer:checkout.backToCart')}
            </Button>
          </Link>
        }
      />

      {user && !user.businessProfile.isComplete && (
        <Alert tone="warning" title="Complete your business profile before checkout">
          <Link to="/retailer/profile" className="font-semibold underline">
            Complete Store Profile
          </Link>
        </Alert>
      )}

      {checkoutError && <Alert tone="error">{checkoutError}</Alert>}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-4">
          <DataTable
            columns={columns}
            rows={supplierItems}
            rowKey={(r) => r.offerId}
            isLoading={cartQuery.isLoading}
            emptyTitle="No items in cart for this supplier"
            emptyDescription={t('retailer:cart.emptyDesc')}
          />
        </div>

        <Card padding="lg" className="lg:col-span-4 space-y-5 h-fit">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-charcoal-400">
              {t('retailer:checkout.deliveryHeading')}
            </p>
            <p className="font-semibold text-charcoal">{user?.businessProfile.businessName}</p>
            <p className="flex items-start gap-1.5 text-xs text-charcoal-500">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" aria-hidden="true" />
              <span>
                {user?.businessProfile.address || 'Address missing'}, {user?.businessProfile.city}
              </span>
            </p>
          </div>

          <div className="border-t border-warm-200 pt-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-charcoal-500">Server-Verified Subtotal</span>
              <span className="font-display text-xl font-bold tabular-nums text-forest" dir="ltr">
                PKR {subtotal.toLocaleString()}
              </span>
            </div>
            <Badge tone={allEligible ? 'success' : 'danger'}>
              {allEligible ? 'MOQ & Live Stock Eligible' : 'Review ineligible items'}
            </Badge>
          </div>

          <p className="text-xs leading-relaxed text-charcoal-400">
            {payOnline ? t('retailer:checkout.serverRule') : t('retailer:checkout.payOnDeliveryRule')}
          </p>

          <Button
            variant="primary"
            size="lg"
            fullWidth
            disabled={
              !allEligible ||
              !user?.businessProfile.isComplete ||
              checkoutMutation.isPending ||
              modeQuery.isLoading
            }
            isLoading={checkoutMutation.isPending}
            rightIcon={<ArrowRight className="h-4 w-4 rtl:rotate-180" />}
            onClick={() => checkoutMutation.mutate()}
          >
            {payOnline ? t('retailer:checkout.reserveAndPay') : t('retailer:checkout.placeOrder')}
          </Button>
        </Card>
      </div>
    </div>
  );
}
