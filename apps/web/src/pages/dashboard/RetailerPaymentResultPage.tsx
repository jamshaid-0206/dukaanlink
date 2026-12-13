import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { retailerService } from '../../services/retailer.service';
import { ApiClientError } from '../../services/api';

export function RetailerPaymentResultPage() {
  const { gatewaySessionId } = useParams<{ gatewaySessionId: string }>();
  const { t } = useTranslation(['retailer']);

  const statusQuery = useQuery({
    queryKey: ['payment', 'session', gatewaySessionId],
    queryFn: () => retailerService.getPaymentSessionStatus(gatewaySessionId!),
    enabled: Boolean(gatewaySessionId),
  });

  const payment = statusQuery.data?.payment;
  const order = statusQuery.data?.order;

  const isConfirmed = payment?.status === 'verified_paid' && order?.orderStatus === 'confirmed';
  const isFailed = payment?.status === 'failed' || payment?.status === 'expired';

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('retailer:paymentResult.title')}
        description={t('retailer:paymentResult.subtitle')}
        actions={
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void statusQuery.refetch()}
            disabled={statusQuery.isFetching}
          >
            {t('retailer:paymentResult.refresh')}
          </Button>
        }
      />

      {statusQuery.error && (
        <Alert tone="error">
          {statusQuery.error instanceof ApiClientError
            ? statusQuery.error.message
            : 'Unable to query authoritative payment status.'}
        </Alert>
      )}

      {payment && !payment.isLive && (
        <Alert tone="warning" title="NOT LIVE — Sandbox Payment Gateway">
          This payment session is running on the sandbox adapter. Orders will only transition to
          CONFIRMED after a signed, trusted payment webhook or reconciliation verifies settlement.
        </Alert>
      )}

      {statusQuery.isLoading ? (
        <Card padding="lg">
          <div className="h-6 w-56 animate-pulse rounded bg-warm-200" />
        </Card>
      ) : payment ? (
        <Card padding="lg" className="space-y-5">
          <div className="flex items-start gap-3">
            {isConfirmed ? (
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-forest" aria-hidden="true" />
            ) : isFailed ? (
              <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-danger" aria-hidden="true" />
            ) : (
              <Clock className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" aria-hidden="true" />
            )}
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-charcoal">
                {isConfirmed
                  ? t('retailer:paymentResult.confirmedTitle')
                  : isFailed
                    ? t('retailer:paymentResult.failedTitle')
                    : t('retailer:paymentResult.pendingTitle')}
              </h2>
              {isFailed && (
                <p className="text-sm text-charcoal-500">
                  {t('retailer:paymentResult.failedBody')}
                </p>
              )}
            </div>
          </div>

          <dl className="grid gap-4 border-t border-warm-200 pt-4 sm:grid-cols-4 text-sm">
            <div>
              <dt className="text-xs text-charcoal-400">Order Number</dt>
              <dd className="mt-1 font-semibold" dir="ltr">
                {order?.orderNumber || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-charcoal-400">Amount</dt>
              <dd className="mt-1 font-semibold tabular-nums" dir="ltr">
                {payment.currency} {payment.amount.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-charcoal-400">Payment Status</dt>
              <dd className="mt-1">
                <Badge tone={isConfirmed ? 'success' : isFailed ? 'danger' : 'amber'}>
                  {payment.status}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-charcoal-400">Gateway Session</dt>
              <dd className="mt-1 font-mono text-xs" dir="ltr">
                {payment.gatewaySessionId}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-3 border-t border-warm-200 pt-4">
            {order && (
              <Link to={`/retailer/orders/${order.id}`}>
                <Button variant="primary" size="sm">
                  {t('retailer:paymentResult.viewOrder')}
                </Button>
              </Link>
            )}
            <Link to="/retailer/orders">
              <Button variant="secondary" size="sm">
                {t('retailer:paymentResult.backToOrders')}
              </Button>
            </Link>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
