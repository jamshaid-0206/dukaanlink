import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Banknote, CheckCircle2, ClipboardList, Truck } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { formatPKR, translateApiError } from '../../lib/formatters';
import { wholesalerService } from '../../services/wholesaler.service';
import { OrdersListPage } from './OrdersListPage';

export function WholesalerSalesHistoryPage() {
  const { t, i18n } = useTranslation(['wholesaler', 'common', 'validation']);
  const locale = i18n.language === 'ur' ? 'ur' : 'en';

  const summaryQuery = useQuery({
    queryKey: ['wholesaler', 'sales-summary'],
    queryFn: wholesalerService.getSalesSummary,
  });

  const s = summaryQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('wholesaler:sales.title')}
        description={t('wholesaler:sales.subtitle')}
      />

      {summaryQuery.error && <Alert tone="error">{translateApiError(summaryQuery.error, t)}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          variant="featured"
          label={t('wholesaler:sales.grossSales')}
          value={
            summaryQuery.isLoading
              ? '—'
              : formatPKR(s?.grossSalesAmount ?? 0, locale, s?.currency || 'PKR')
          }
          icon={Banknote}
        />
        <StatCard
          label={t('wholesaler:sales.deliveredSales')}
          value={
            summaryQuery.isLoading
              ? '—'
              : formatPKR(s?.deliveredSalesAmount ?? 0, locale, s?.currency || 'PKR')
          }
          icon={CheckCircle2}
        />
        <StatCard
          label={t('wholesaler:sales.confirmedOrders')}
          value={summaryQuery.isLoading ? '—' : s?.totalConfirmedOrders ?? 0}
          icon={ClipboardList}
        />
        <StatCard
          label={t('wholesaler:sales.inProgress')}
          value={summaryQuery.isLoading ? '—' : s?.inProgressOrders ?? 0}
          icon={Truck}
        />
      </div>

      <OrdersListPage scope="wholesaler" mode="history" />
    </div>
  );
}
