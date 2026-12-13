import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Banknote,
  Bell,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { KpiLedgerBar } from '../../components/ui/KpiLedgerBar';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatDate, formatPKR, translateApiError } from '../../lib/formatters';
import { queryKeys } from '../../lib/queryKeys';
import {
  retailerService,
  type RetailerOverviewData,
} from '../../services/retailer.service';

type OrderRow = RetailerOverviewData['recentOrders'][number];

export function RetailerDashboard() {
  const { t, i18n } = useTranslation(['retailer', 'common', 'validation']);
  const locale = i18n.language === 'ur' ? 'ur' : 'en';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [reorderFeedback, setReorderFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['retailer', 'overview'],
    queryFn: retailerService.getOverview,
  });

  const reorderMutation = useMutation({
    mutationFn: (orderId: string) => retailerService.reorderFromOrder(orderId),
    onSuccess: (res) => {
      setReorderFeedback({
        type: 'success',
        text: res.message || 'Eligible items added to cart.',
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
      if ((res.data?.addedCount ?? 0) > 0) {
        navigate('/retailer/cart');
      }
    },
    onError: (err) => {
      setReorderFeedback({
        type: 'error',
        text: translateApiError(err, t),
      });
    },
  });

  const data = overviewQuery.data;

  const orderColumns: TableColumn<OrderRow>[] = [
    {
      key: 'orderNumber',
      header: t('common:orders.orderNumber'),
      render: (row) => (
        <Link
          to={`/retailer/orders/${row.id}`}
          className="font-semibold text-forest hover:underline ltr-isolate"
          dir="ltr"
        >
          {row.orderNumber}
        </Link>
      ),
    },
    {
      key: 'orderStatus',
      header: t('common:orders.orderStatus'),
      render: (row) => (
        <Badge
          tone={
            row.orderStatus === 'confirmed' || row.orderStatus === 'delivered'
              ? 'success'
              : ['payment_failed', 'expired', 'rejected', 'cancelled'].includes(row.orderStatus)
                ? 'danger'
                : 'amber'
          }
        >
          {t(`common:status.${row.orderStatus}`, { defaultValue: row.orderStatus })}
        </Badge>
      ),
    },
    {
      key: 'paymentStatus',
      header: t('common:orders.payment'),
      render: (row) => (
        <Badge tone={row.paymentStatus === 'verified_paid' ? 'success' : 'neutral'}>
          {t(`common:status.${row.paymentStatus}`, { defaultValue: row.paymentStatus })}
        </Badge>
      ),
    },
    {
      key: 'subtotal',
      header: t('common:orders.total'),
      align: 'right',
      render: (row) => (
        <span className="font-semibold tabular-nums ltr-isolate" dir="ltr">
          {formatPKR(row.subtotal, locale, row.currency)}
        </span>
      ),
    },
    {
      key: 'createdAt',
      header: t('common:orders.date'),
      align: 'right',
      render: (row) => (
        <span className="text-xs text-charcoal-400 ltr-isolate" dir="ltr">
          {formatDate(row.createdAt, locale)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('retailer:overview.title')}
        description={t('retailer:overview.subtitle')}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void overviewQuery.refetch()}
              disabled={overviewQuery.isFetching}
            >
              {t('common:workspace.refresh')}
            </Button>
            <Link to="/retailer/catalogue">
              <Button
                variant="primary"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />}
              >
                {t('retailer:overview.browseCta')}
              </Button>
            </Link>
          </>
        }
      />

      {overviewQuery.error && <Alert tone="error">{translateApiError(overviewQuery.error, t)}</Alert>}
      {reorderFeedback && <Alert tone={reorderFeedback.type}>{reorderFeedback.text}</Alert>}

      <KpiLedgerBar
        items={[
          {
            label: t('retailer:overview.ordersPlaced'),
            value: overviewQuery.isLoading ? '—' : data?.metrics.ordersPlaced ?? 0,
            helper: t('retailer:overview.ordersPlacedHelp'),
            icon: CheckCircle2,
            highlight: true,
          },
          {
            label: t('retailer:overview.totalPurchaseValue'),
            value: overviewQuery.isLoading
              ? '—'
              : formatPKR(data?.metrics.totalPurchaseValue ?? 0, locale, data?.currency || 'PKR'),
            helper: t('retailer:overview.totalPurchaseValueHelp'),
            icon: Banknote,
          },
          {
            label: t('retailer:overview.pendingOrders'),
            value: overviewQuery.isLoading ? '—' : data?.metrics.pendingOrders ?? 0,
            helper: t('retailer:overview.pendingOrdersHelp'),
            icon: ClipboardList,
          },
          {
            label: t('retailer:overview.unreadAlerts'),
            value: overviewQuery.isLoading ? '—' : data?.metrics.unreadNotifications ?? 0,
            icon: Bell,
          },
        ]}
      />

      {/* Recently Purchased Products (verified paid orders only) */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-charcoal">
          {t('retailer:overview.recentProductsTitle')}
        </h2>

        {(data?.recentlyPurchasedProducts ?? []).length === 0 ? (
          <Card padding="md">
            <p className="font-display text-sm font-semibold text-charcoal">
              {t('retailer:overview.recentProductsEmpty')}
            </p>
            <p className="mt-1 text-xs text-charcoal-400">
              {t('retailer:overview.recentProductsEmptyDesc')}
            </p>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data!.recentlyPurchasedProducts.map((item) => (
              <Card key={item.productId} padding="md" className="flex flex-col justify-between gap-3">
                <div>
                  <Link
                    to={`/retailer/products/${item.productId}`}
                    className="font-semibold text-charcoal hover:text-forest hover:underline"
                  >
                    {item.productName}
                  </Link>
                  <p className="mt-0.5 text-xs text-charcoal-400">
                    {item.unitLabel} &middot; Last qty: {item.lastQuantity}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-forest" dir="ltr">
                    {data!.currency} {item.lastUnitPrice.toLocaleString()}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  disabled={reorderMutation.isPending}
                  onClick={() => reorderMutation.mutate(item.orderId)}
                >
                  {t('retailer:overview.reorder')}
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Recent Orders */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-charcoal">
            {t('retailer:overview.recentOrdersTitle')}
          </h2>
          <Link to="/retailer/orders" className="text-xs font-semibold text-forest hover:underline">
            {t('retailer:overview.viewAllOrders')}
          </Link>
        </div>

        <DataTable
          columns={orderColumns}
          rows={data?.recentOrders ?? []}
          rowKey={(row) => row.id}
          isLoading={overviewQuery.isLoading}
          emptyTitle={t('common:orders.emptyTitle')}
          emptyDescription={t('common:orders.retailerEmptyDesc')}
          emptyAction={
            <Link to="/retailer/catalogue">
              <Button variant="primary" size="sm">
                {t('retailer:overview.browseCta')}
              </Button>
            </Link>
          }
        />
      </section>
    </div>
  );
}
