import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Search } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatDate, formatPKR, translateApiError } from '../../lib/formatters';
import { adminService, type AdminOrderRow } from '../../services/admin.service';

export function AdminOrdersPage() {
  const { t, i18n } = useTranslation(['admin', 'common', 'validation']);
  const locale = i18n.language === 'ur' ? 'ur' : 'en';
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const ordersQuery = useQuery({
    queryKey: ['admin', 'orders', status, search, page],
    queryFn: () => adminService.listOrders({ status, search: search.trim() || undefined, page }),
  });

  const columns: TableColumn<AdminOrderRow>[] = [
    {
      key: 'orderNumber',
      header: t('common:orders.orderNumber'),
      render: (r) => (
        <Link
          to={`/admin/orders/${r.id}`}
          className="font-semibold text-forest hover:underline ltr-isolate"
          dir="ltr"
        >
          {r.orderNumber}
        </Link>
      ),
    },
    {
      key: 'parties',
      header: t('admin:table.parties'),
      render: (r) => (
        <div className="text-xs">
          <p className="font-semibold text-charcoal">{r.retailerName}</p>
          <p className="text-charcoal-400">{r.wholesalerName}</p>
        </div>
      ),
    },
    {
      key: 'orderStatus',
      header: t('common:orders.orderStatus'),
      render: (r) => (
        <Badge
          tone={
            r.orderStatus === 'confirmed' || r.orderStatus === 'delivered'
              ? 'success'
              : ['expired', 'payment_failed', 'rejected', 'cancelled'].includes(r.orderStatus)
                ? 'danger'
                : 'amber'
          }
        >
          {t(`common:status.${r.orderStatus}`, { defaultValue: r.orderStatus })}
        </Badge>
      ),
    },
    {
      key: 'paymentStatus',
      header: t('common:orders.payment'),
      render: (r) => (
        <Badge tone={r.paymentStatus === 'verified_paid' ? 'success' : 'neutral'}>
          {t(`common:status.${r.paymentStatus}`, { defaultValue: r.paymentStatus })}
        </Badge>
      ),
    },
    {
      key: 'subtotal',
      header: t('common:orders.total'),
      align: 'right',
      render: (r) => (
        <span className="font-semibold tabular-nums ltr-isolate" dir="ltr">
          {formatPKR(r.subtotal, locale, r.currency)}
        </span>
      ),
    },
    {
      key: 'date',
      header: t('common:orders.date'),
      align: 'right',
      render: (r) => (
        <span className="text-xs text-charcoal-400 ltr-isolate" dir="ltr">
          {formatDate(r.createdAt, locale)}
        </span>
      ),
    },
  ];

  const meta = ordersQuery.data?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin:orders.title')}
        description={t('admin:orders.subtitle')}
        actions={
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void ordersQuery.refetch()}
          >
            {t('common:workspace.refresh')}
          </Button>
        }
      />

      {ordersQuery.error && <Alert tone="error">{translateApiError(ordersQuery.error, t)}</Alert>}

      <div className="flex flex-wrap gap-2">
        {['all', 'pending', 'confirmed', 'packing', 'dispatched', 'delivered', 'rejected', 'expired'].map(
          (tab) => (
            <Button
              key={tab}
              size="sm"
              variant={status === tab ? 'primary' : 'secondary'}
              onClick={() => {
                setStatus(tab);
                setPage(1);
              }}
            >
              {t(`common:status.${tab}`, { defaultValue: tab.replace(/_/g, ' ') })}
            </Button>
          )
        )}
      </div>

      <div className="rounded-lg border border-warm-200 bg-white p-3 shadow-subtle">
        <div className="relative">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-300"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t('admin:orders.searchPlaceholder')}
            className="w-full rounded-md border border-warm-200 bg-warm-50 py-2 pe-3 ps-9 text-sm text-charcoal placeholder:text-charcoal-300 focus:border-forest focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/15"
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={ordersQuery.data?.items ?? []}
        rowKey={(r) => r.id}
        isLoading={ordersQuery.isLoading}
        emptyTitle={t('admin:orders.emptyTitle')}
        emptyDescription={t('admin:orders.emptyDesc')}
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
