import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatDate, formatPKR, translateApiError } from '../../lib/formatters';
import { queryKeys } from '../../lib/queryKeys';
import { ordersService, type OrderListRow } from '../../services/orders.service';

interface OrdersListPageProps {
  scope: 'retailer' | 'wholesaler';
  mode?: 'active' | 'history';
}

const statusTone = (status: string) => {
  if (status === 'delivered' || status === 'confirmed') return 'success' as const;
  if (
    status === 'payment_failed' ||
    status === 'expired' ||
    status === 'cancelled' ||
    status === 'rejected'
  )
    return 'danger' as const;
  return 'amber' as const;
};

export function OrdersListPage({ scope, mode = 'active' }: OrdersListPageProps) {
  const { t, i18n } = useTranslation(['common', 'validation']);
  const locale = i18n.language === 'ur' ? 'ur' : 'en';
  const [statusFilter, setStatusFilter] = useState(mode === 'history' ? 'delivered' : 'all');
  const [page, setPage] = useState(1);

  const ordersQuery = useQuery({
    queryKey: queryKeys.orders(scope, { status: statusFilter, page }),
    queryFn: () => ordersService.listOrders(scope, { page, limit: 15, status: statusFilter }),
  });

  const basePath = scope === 'retailer' ? '/retailer/orders' : '/wholesaler/orders';

  const columns: TableColumn<OrderListRow>[] = [
    {
      key: 'orderNumber',
      header: t('common:orders.orderNumber'),
      render: (row) => (
        <Link
          to={`${basePath}/${row.id}`}
          className="font-semibold text-forest hover:underline ltr-isolate"
          dir="ltr"
        >
          {row.orderNumber}
        </Link>
      ),
    },
    {
      key: 'counterparty',
      header: scope === 'retailer' ? t('common:roles.wholesaler') : t('common:roles.retailer'),
      render: (row) => (
        <div>
          <p className="font-medium text-charcoal">{row.counterpartyName}</p>
          <p className="text-xs text-charcoal-400">{row.counterpartyCity}</p>
        </div>
      ),
    },
    {
      key: 'orderStatus',
      header: t('common:orders.orderStatus'),
      render: (row) => (
        <Badge tone={statusTone(row.orderStatus)}>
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

  const filterTabs =
    scope === 'retailer'
      ? ['all', 'pending', 'confirmed', 'packing', 'dispatched', 'delivered', 'rejected', 'expired']
      : ['all', 'pending', 'confirmed', 'packing', 'dispatched', 'delivered', 'rejected'];

  const meta = ordersQuery.data?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          mode === 'history'
            ? scope === 'retailer'
              ? t('common:orders.retailerHistoryTitle')
              : t('common:orders.wholesalerHistoryTitle')
            : scope === 'retailer'
              ? t('common:orders.retailerTitle')
              : t('common:orders.wholesalerTitle')
        }
        description={
          scope === 'retailer'
            ? t('common:orders.retailerSubtitle')
            : t('common:orders.wholesalerSubtitle')
        }
        actions={
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void ordersQuery.refetch()}
            disabled={ordersQuery.isFetching}
          >
            {t('common:workspace.refresh')}
          </Button>
        }
      />

      {ordersQuery.error && <Alert tone="error">{translateApiError(ordersQuery.error, t)}</Alert>}

      <div className="flex flex-wrap gap-2">
        {filterTabs.map((tab) => (
          <Button
            key={tab}
            size="sm"
            variant={statusFilter === tab ? 'primary' : 'secondary'}
            onClick={() => {
              setStatusFilter(tab);
              setPage(1);
            }}
          >
            {t(`common:status.${tab}`, { defaultValue: tab.replace(/_/g, ' ') })}
          </Button>
        ))}
      </div>

      <DataTable
        columns={columns}
        rows={ordersQuery.data?.items ?? []}
        rowKey={(row) => row.id}
        isLoading={ordersQuery.isLoading}
        emptyTitle={t('common:orders.emptyTitle')}
        emptyDescription={
          scope === 'retailer'
            ? t('common:orders.retailerEmptyDesc')
            : t('common:orders.wholesalerEmptyDesc')
        }
      />

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-warm-200 pt-4 text-xs text-charcoal-500">
          <span>
            {t('common:orders.pageSummary', {
              page: meta.page,
              totalPages: meta.totalPages,
              total: meta.total,
            })}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              {t('common:actions.previous')}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              {t('common:actions.next')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
