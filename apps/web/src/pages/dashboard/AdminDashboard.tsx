import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Activity, PackageCheck, RefreshCw, Search, ShieldCheck, Users } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { KpiLedgerBar } from '../../components/ui/KpiLedgerBar';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatDate, translateApiError } from '../../lib/formatters';
import { queryKeys } from '../../lib/queryKeys';
import { dashboardService, type AdminDashboardData } from '../../services/dashboard.service';

type AccountRow = AdminDashboardData['recentAccounts'][number];

export function AdminDashboard() {
  const { t, i18n } = useTranslation(['admin', 'common', 'validation']);
  const locale = i18n.language === 'ur' ? 'ur' : 'en';
  const [searchQuery, setSearchQuery] = useState('');

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: queryKeys.dashboard('super_admin'),
    queryFn: dashboardService.getAdminSummary,
  });

  const filteredAccounts = (data?.recentAccounts ?? []).filter((account) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      account.businessName.toLowerCase().includes(q) ||
      account.fullName.toLowerCase().includes(q) ||
      account.city.toLowerCase().includes(q)
    );
  });

  const totalAccounts =
    (data?.metrics.totalRetailers ?? 0) + (data?.metrics.totalWholesalers ?? 0);

  const accountColumns: TableColumn<AccountRow>[] = [
    {
      key: 'businessName',
      header: t('admin:table.business'),
      render: (row) => (
        <div>
          <p className="font-semibold text-charcoal">{row.businessName}</p>
          <p className="text-xs text-charcoal-400">{row.fullName}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: t('admin:table.role'),
      render: (row) => (
        <Badge tone={row.role === 'wholesaler' ? 'forest' : 'neutral'}>
          {t(`common:roles.${row.role}`, { defaultValue: row.role })}
        </Badge>
      ),
    },
    {
      key: 'city',
      header: t('admin:table.city'),
      render: (row) => row.city,
    },
    {
      key: 'verificationStatus',
      header: t('admin:table.status'),
      render: (row) => (
        <Badge
          tone={
            row.verificationStatus === 'verified'
              ? 'success'
              : row.verificationStatus === 'rejected'
                ? 'danger'
                : 'amber'
          }
        >
          {t(`common:status.${row.verificationStatus}`, { defaultValue: row.verificationStatus })}
        </Badge>
      ),
    },
    {
      key: 'createdAt',
      header: t('admin:table.registered'),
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
        title={t('admin:overview.title')}
        description={t('admin:overview.subtitle')}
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
            <Link to="/admin/verifications">
              <Button variant="primary" size="sm">
                {t('admin:overview.verificationQueue')}
              </Button>
            </Link>
          </>
        }
      />

      {error && <Alert tone="error">{translateApiError(error, t)}</Alert>}

      <KpiLedgerBar
        items={[
          {
            label: t('admin:overview.totalAccounts'),
            value: isLoading ? '—' : totalAccounts,
            helper: isLoading
              ? undefined
              : t('admin:overview.accountsBreakdown', {
                  retailers: data?.metrics.totalRetailers ?? 0,
                  wholesalers: data?.metrics.totalWholesalers ?? 0,
                }),
            icon: Users,
            highlight: true,
          },
          {
            label: t('admin:overview.pendingVerifications'),
            value: isLoading ? '—' : data?.metrics.pendingVerifications ?? 0,
            helper: t('admin:overview.pendingVerificationsHelp'),
            icon: ShieldCheck,
          },
          {
            label: t('admin:overview.pendingOffers'),
            value: isLoading ? '—' : data?.metrics.pendingProducts ?? 0,
            helper: t('admin:overview.pendingOffersHelp'),
            icon: PackageCheck,
          },
          {
            label: t('admin:overview.totalOrders'),
            value: isLoading ? '—' : data?.metrics.totalOrders ?? 0,
            helper: t('admin:overview.totalOrdersHelp'),
            icon: Activity,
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
            placeholder={t('admin:overview.searchPlaceholder')}
            className="w-full rounded-md border border-warm-200 bg-warm-50 py-2 pe-3 ps-9 text-sm text-charcoal placeholder:text-charcoal-300 focus:border-forest focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/15"
          />
        </div>
        <Link to="/admin/retailers">
          <Button variant="secondary" size="md">
            {t('admin:overview.manageAccounts')}
          </Button>
        </Link>
      </div>

      <DataTable
        columns={accountColumns}
        rows={filteredAccounts}
        rowKey={(row) => row.id}
        isLoading={isLoading}
        emptyTitle={t('admin:overview.emptyTitle')}
        emptyDescription={t('admin:overview.emptyDesc')}
      />
    </div>
  );
}
