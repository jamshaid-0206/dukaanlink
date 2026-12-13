import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, CheckCircle2, Clock, Printer, RefreshCw, X, XCircle } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime, formatPKR, translateApiError } from '../../lib/formatters';
import { ordersService, type OrderAction, type OrderDetail } from '../../services/orders.service';

type OrderItemRow = OrderDetail['items'][number];

export function OrderDetailPage() {
  const { t, i18n } = useTranslation(['common', 'validation']);
  const locale = i18n.language === 'ur' ? 'ur' : 'en';
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmReject, setConfirmReject] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['orders', 'detail', id],
    queryFn: () => ordersService.getOrderDetail(id!),
    enabled: Boolean(id),
  });

  const advanceMutation = useMutation({
    mutationFn: (nextStatus: OrderAction) =>
      ordersService.advanceOrderStatus(id!, nextStatus),
    onSuccess: (res) => {
      setConfirmReject(false);
      setFeedback({ type: 'success', text: res.message || t('common:status.confirmed') });
      void queryClient.invalidateQueries({ queryKey: ['orders', 'detail', id] });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: translateApiError(err, t) });
    },
  });

  const order = detailQuery.data;
  const backPath =
    user?.role === 'wholesaler'
      ? '/wholesaler/orders'
      : user?.role === 'super_admin'
        ? '/admin/orders'
        : '/retailer/orders';
  const isWholesaler = user?.role === 'wholesaler';
  const isPending = order?.orderStatus === 'pending';

  const columns: TableColumn<OrderItemRow>[] = [
    {
      key: 'product',
      header: t('common:orders.product'),
      render: (r) => (
        <div>
          <p className="font-semibold text-charcoal">{r.productName}</p>
          <p className="text-xs text-charcoal-400">{r.unitLabel}</p>
        </div>
      ),
    },
    {
      key: 'unitPrice',
      header: t('common:orders.frozenUnitPrice'),
      align: 'right',
      render: (r) => (
        <span className="ltr-isolate" dir="ltr">
          {formatPKR(r.unitPrice, locale, order?.currency || 'PKR')}
        </span>
      ),
    },
    {
      key: 'quantity',
      header: t('common:orders.quantity'),
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.quantity}</span>,
    },
    {
      key: 'lineTotal',
      header: t('common:orders.lineTotal'),
      align: 'right',
      render: (r) => (
        <span className="font-semibold tabular-nums ltr-isolate" dir="ltr">
          {formatPKR(r.lineTotal, locale, order?.currency || 'PKR')}
        </span>
      ),
    },
  ];

  const nextAction =
    user?.role === 'wholesaler' && order
      ? order.orderStatus === 'confirmed'
        ? { next: 'packing' as const, label: t('common:orders.startPacking') }
        : order.orderStatus === 'packing'
          ? { next: 'dispatched' as const, label: t('common:orders.markDispatched') }
          : order.orderStatus === 'dispatched'
            ? { next: 'delivered' as const, label: t('common:orders.markDelivered') }
            : null
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          order
            ? t('common:orders.detailTitle', { number: order.orderNumber })
            : t('common:orders.detailFallbackTitle')
        }
        description={
          order
            ? `${formatDateTime(order.createdAt, locale)} · ${order.marketCode}`
            : t('common:orders.detailLoading')
        }
        badge={
          order && (
            <Badge
              tone={
                order.orderStatus === 'confirmed' || order.orderStatus === 'delivered'
                  ? 'success'
                  : order.orderStatus === 'expired' ||
                      order.orderStatus === 'payment_failed' ||
                      order.orderStatus === 'rejected' ||
                      order.orderStatus === 'cancelled'
                    ? 'danger'
                    : 'amber'
              }
            >
              {t(`common:status.${order.orderStatus}`, { defaultValue: order.orderStatus })}
            </Badge>
          )
        }
        actions={
          <>
            <Link to={backPath}>
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />}
              >
                {t('common:orders.backToOrders')}
              </Button>
            </Link>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void detailQuery.refetch()}
            >
              {t('common:orders.refreshStatus')}
            </Button>
            {order && (
              <Link to="invoice">
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Printer className="h-3.5 w-3.5" />}
                >
                  {t('common:orders.invoice')}
                </Button>
              </Link>
            )}
            {isWholesaler && isPending && (
              <>
                {confirmReject ? (
                  <>
                    <Button size="sm" variant="secondary" onClick={() => setConfirmReject(false)}>
                      {t('common:orders.keepOrder')}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      leftIcon={<X className="h-3.5 w-3.5" />}
                      isLoading={advanceMutation.isPending}
                      onClick={() => advanceMutation.mutate('rejected')}
                    >
                      {t('common:orders.confirmReject')}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<X className="h-3.5 w-3.5" />}
                      disabled={advanceMutation.isPending}
                      onClick={() => setConfirmReject(true)}
                    >
                      {t('common:orders.reject')}
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      leftIcon={<Check className="h-3.5 w-3.5" />}
                      isLoading={advanceMutation.isPending}
                      onClick={() => advanceMutation.mutate('confirmed')}
                    >
                      {t('common:orders.accept')}
                    </Button>
                  </>
                )}
              </>
            )}
            {nextAction && (
              <Button
                size="sm"
                variant="primary"
                isLoading={advanceMutation.isPending}
                onClick={() => advanceMutation.mutate(nextAction.next)}
              >
                {nextAction.label}
              </Button>
            )}
          </>
        }
      />

      {detailQuery.error && <Alert tone="error">{translateApiError(detailQuery.error, t)}</Alert>}
      {feedback && <Alert tone={feedback.type}>{feedback.text}</Alert>}

      {order && isPending && (
        <Alert
          tone="warning"
          title={
            isWholesaler
              ? t('common:orders.pendingTitleWholesaler')
              : t('common:orders.pendingTitleRetailer')
          }
        >
          {order.reservationExpiresAt &&
            t(isWholesaler ? 'common:orders.answerBy' : 'common:orders.heldUntil', {
              time: formatDateTime(order.reservationExpiresAt, locale),
            })}
        </Alert>
      )}

      {order?.orderStatus === 'rejected' && (
        <Alert tone="error" title={t('common:orders.rejectedTitle')}>
          {isWholesaler ? t('common:orders.rejectedWholesaler') : t('common:orders.rejectedRetailer')}
        </Alert>
      )}

      {order?.orderStatus === 'awaiting_payment' && order.payment && (
        <Alert tone="warning" title={t('common:orders.awaitingPaymentTitle')}>
          {order.payment.isLive === false && (
            <span className="mb-1 block font-semibold">{t('common:orders.sandboxBanner')}</span>
          )}
          {t('common:orders.reservedUntil', {
            time: formatDateTime(order.payment.expiresAt, locale),
            session: order.payment.gatewaySessionId,
          })}
        </Alert>
      )}

      {order && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card padding="md" className="space-y-1">
            <p className="text-xs font-semibold text-charcoal-400">{t('common:roles.wholesaler')}</p>
            <p className="font-semibold text-charcoal">{order.wholesaler.businessName}</p>
            <p className="text-xs text-charcoal-500">
              {order.wholesaler.city} &middot;{' '}
              <span className="ltr-isolate" dir="ltr">
                {order.wholesaler.phone}
              </span>
            </p>
          </Card>
          <Card padding="md" className="space-y-1">
            <p className="text-xs font-semibold text-charcoal-400">
              {t('common:orders.retailerDelivery')}
            </p>
            <p className="font-semibold text-charcoal">{order.retailer.businessName}</p>
            <p className="text-xs text-charcoal-500">{order.deliveryAddress}</p>
          </Card>
          <Card padding="md" className="space-y-1">
            <p className="text-xs font-semibold text-charcoal-400">
              {t('common:orders.paymentTotal')}
            </p>
            <p
              className="font-display text-xl font-bold tabular-nums text-forest ltr-isolate"
              dir="ltr"
            >
              {formatPKR(order.subtotal, locale, order.currency)}
            </p>
            <p className="text-xs text-charcoal-500">
              {t('common:orders.paymentStatusLabel')}:{' '}
              <strong>
                {t(`common:status.${order.paymentStatus}`, { defaultValue: order.paymentStatus })}
              </strong>
              {order.payment?.gatewayReference ? (
                <span className="ms-1 ltr-isolate" dir="ltr">
                  ({order.payment.gatewayReference})
                </span>
              ) : null}
            </p>
          </Card>
        </div>
      )}

      <DataTable
        columns={columns}
        rows={order?.items ?? []}
        rowKey={(r) => `${r.offerId}-${r.quantity}`}
        isLoading={detailQuery.isLoading}
        emptyTitle={t('common:orders.noLineItems')}
        emptyDescription=""
      />

      {order && order.statusHistory.length > 0 && (
        <Card padding="lg" className="space-y-4">
          <h2 className="font-display text-base font-bold text-charcoal">
            {t('common:orders.statusTimeline')}
          </h2>
          <ol className="space-y-3">
            {order.statusHistory.map((entry, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm">
                {entry.to === 'confirmed' || entry.to === 'delivered' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
                ) : entry.to === 'rejected' || entry.to === 'expired' || entry.to === 'cancelled' ? (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                ) : (
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                )}
                <div>
                  <p className="font-semibold text-charcoal">
                    {entry.from
                      ? `${t(`common:status.${entry.from}`, { defaultValue: entry.from })} → `
                      : ''}
                    {t(`common:status.${entry.to}`, { defaultValue: entry.to })}
                  </p>
                  {entry.note && <p className="text-xs text-charcoal-500">{entry.note}</p>}
                  <p className="text-[11px] text-charcoal-400 ltr-isolate" dir="ltr">
                    {formatDateTime(entry.timestamp, locale)} &middot; {entry.actorRole || 'system'}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  );
}
