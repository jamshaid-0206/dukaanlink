import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { PageHeader } from '../../components/ui/PageHeader';
import { translateApiError } from '../../lib/formatters';
import { retailerService, type SavedSupplierRow } from '../../services/retailer.service';

export function RetailerSavedSuppliersPage() {
  const { t } = useTranslation(['retailer', 'common', 'wholesaler', 'validation']);
  const queryClient = useQueryClient();

  const savedQuery = useQuery({
    queryKey: ['retailer', 'saved-suppliers'],
    queryFn: retailerService.getSavedSuppliers,
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => retailerService.removeSavedSupplier(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['retailer', 'saved-suppliers'] });
    },
  });

  const columns: TableColumn<SavedSupplierRow>[] = [
    {
      key: 'name',
      header: t('common:roles.wholesaler'),
      render: (r) => (
        <div>
          <Link
            to={`/retailer/suppliers/${r.id}`}
            className="font-semibold text-forest hover:underline"
          >
            {r.businessName}
          </Link>
          <p className="text-xs text-charcoal-400">
            {r.city}
            {r.zoneCode ? ` · ${r.zoneCode}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'verification',
      header: t('common:orders.orderStatus'),
      render: (r) => (
        <Badge tone={r.verificationStatus === 'verified' ? 'success' : 'amber'}>
          <ShieldCheck className="me-1 h-3 w-3" aria-hidden="true" />
          {t(`common:status.${r.verificationStatus}`, { defaultValue: r.verificationStatus })}
        </Badge>
      ),
    },
    {
      key: 'offers',
      header: t('wholesaler:overview.activeOffers'),
      align: 'right',
      render: (r) => <span className="font-semibold tabular-nums">{r.activeOfferCount}</span>,
    },
    {
      key: 'actions',
      header: t('common:actions.edit'),
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-2">
          <Link to={`/retailer/suppliers/${r.id}`}>
            <Button size="sm" variant="secondary">
              {t('retailer:savedSuppliers.viewProfile')}
            </Button>
          </Link>
          <Button
            size="sm"
            variant="ghost"
            aria-label={t('retailer:savedSuppliers.remove')}
            disabled={removeMutation.isPending}
            onClick={() => removeMutation.mutate(r.id)}
          >
            <Trash2 className="h-4 w-4 text-charcoal-400 hover:text-danger" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('retailer:savedSuppliers.title')}
        description={t('retailer:savedSuppliers.subtitle')}
      />

      {savedQuery.error && <Alert tone="error">{translateApiError(savedQuery.error, t)}</Alert>}

      <DataTable
        columns={columns}
        rows={savedQuery.data ?? []}
        rowKey={(r) => r.id}
        isLoading={savedQuery.isLoading}
        emptyTitle={t('retailer:savedSuppliers.emptyTitle')}
        emptyDescription={t('retailer:savedSuppliers.emptyDesc')}
        emptyAction={
          <Link to="/retailer/catalogue">
            <Button variant="primary" size="sm">
              {t('retailer:overview.browseCta')}
            </Button>
          </Link>
        }
      />
    </div>
  );
}
