import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Inbox, Package, Plus, RefreshCw, Search } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { KpiLedgerBar } from '../../components/ui/KpiLedgerBar';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatPKR, translateApiError } from '../../lib/formatters';
import { queryKeys } from '../../lib/queryKeys';
import { dashboardService, type RecentOrderRow } from '../../services/dashboard.service';

export function WholesalerDashboard() {
  const { t, i18n } = useTranslation(['wholesaler', 'common', 'validation']);
  const locale = i18n.language === 'ur' ? 'ur' : 'en';
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: queryKeys.dashboard('wholesaler'),
    queryFn: dashboardService.getWholesalerSummary,
  });

  const verificationStatus =
    data?.verificationStatus || user?.businessProfile.verificationStatus || 'pending';

  const filteredOrders = (data?.recentOrders ?? []).filter((order) =>
    order.orderNumber.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const orderColumns: TableColumn<RecentOrderRow>[] = [
    {
      key: 'orderNumber',
      header: t('common:orders.orderNumber'),
      render: (row) => (
        <Link
          to={`/wholesaler/orders/${row.id}`}
          className="font-semibold text-forest hover:underline ltr-isolate"
          dir="ltr"
        >
          {row.orderNumber}
        </Link>
      ),
    },
    {
      key: 'status',
      header: t('common:orders.orderStatus'),
      render: (row) => (
        <Badge tone={row.status === 'delivered' || row.status === 'confirmed' ? 'success' : 'amber'}>
          {t(`common:status.${row.status}`, { defaultValue: row.status })}
        </Badge>
      ),
    },
    {
      key: 'items',
      header: t('common:orders.quantity'),
      align: 'right',
      render: (row) => (
        <span className="rounded-md bg-warm-100 px-2 py-0.5 text-xs font-medium text-charcoal-600">
          {t('common:orders.itemsCount', { count: row.itemCount })}
        </span>
      ),
    },
    {
      key: 'subtotal',
      header: t('common:orders.total'),
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-charcoal ltr-isolate" dir="ltr">
          {formatPKR(row.subtotal, locale)}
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
        title={t('wholesaler:overview.title')}
        description={t('wholesaler:overview.subtitle')}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              {t('common:workspace.refresh')}
            </Button>
            <Link to="/wholesaler/products/new">
              <Button variant="primary" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />}>
                {t('wholesaler:overview.addProduct')}
              </Button>
            </Link>
          </>
        }
      />

      {verificationStatus === 'pending' && (
        <Alert tone="warning" title={t('wholesaler:overview.pendingTitle')}>
          {t('wholesaler:overview.pendingBody')}
        </Alert>
      )}

      {error && <Alert tone="error">{translateApiError(error, t)}</Alert>}

      <KpiLedgerBar
        items={[
          {
            label: t('wholesaler:overview.activeOffers'),
            value: isLoading ? '—' : data?.metrics.activeListings ?? 0,
            helper: t('wholesaler:overview.activeOffersHelp'),
            icon: Package,
            highlight: true,
          },
          {
            label: t('wholesaler:overview.incomingOrders'),
            value: isLoading ? '—' : data?.metrics.incomingOrders ?? 0,
            helper: t('wholesaler:overview.incomingOrdersHelp'),
            icon: Inbox,
          },
          {
            label: t('wholesaler:overview.lowStock'),
            value: isLoading ? '—' : data?.metrics.lowStockListings ?? 0,
            helper: t('wholesaler:overview.lowStockHelp'),
            icon: AlertTriangle,
          },
        ]}
      />

      <div className="flex flex-col gap-3 rounded-lg border border-warm-200 bg-white p-3 shadow-subtle sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-300"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('wholesaler:overview.searchPlaceholder')}
            className="w-full rounded-md border border-warm-200 bg-warm-50 py-2 pe-3 ps-9 text-sm text-charcoal placeholder:text-charcoal-300 focus:border-forest focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/15"
          />
        </div>
        <Link to="/wholesaler/orders">
          <Button variant="secondary" size="md">
            {t('wholesaler:overview.orderQueue')}
          </Button>
        </Link>
      </div>

      <DataTable
        columns={orderColumns}
        rows={filteredOrders}
        rowKey={(row) => row.id}
        isLoading={isLoading}
        emptyTitle={t('wholesaler:overview.emptyTitle')}
        emptyDescription={t('wholesaler:overview.emptyDesc')}
        emptyAction={
          <Link to="/wholesaler/inventory">
            <Button variant="secondary" size="sm">
              {t('wholesaler:overview.inspectStock')}
            </Button>
          </Link>
        }
      />
    </div>
  );
}
