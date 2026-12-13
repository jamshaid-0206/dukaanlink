import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Bookmark, MapPin, ShieldCheck } from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { useAuth } from '../../context/AuthContext';
import { formatPKR, translateApiError } from '../../lib/formatters';
import {
  marketplaceService,
  type SupplierProfileResponse,
} from '../../services/marketplace.service';
import { retailerService } from '../../services/retailer.service';

type SupplierOfferRow = SupplierProfileResponse['offers'][number];

interface SupplierProfileViewPageProps {
  mode?: 'retailer' | 'public';
}

export function SupplierProfileViewPage({ mode = 'retailer' }: SupplierProfileViewPageProps) {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation(['public', 'retailer', 'common', 'validation']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const { isAuthenticated, user } = useAuth();
  const queryClient = useQueryClient();
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const canSave = isAuthenticated && user?.role === 'retailer';
  const cataloguePath = mode === 'retailer' ? '/retailer/catalogue' : '/marketplace';
  const productBasePath = mode === 'retailer' ? '/retailer/products' : '/marketplace/products';

  const { data, isLoading, error } = useQuery({
    queryKey: ['supplier', id],
    queryFn: () => marketplaceService.getSupplierProfile(id!),
    enabled: Boolean(id),
  });

  const saveMutation = useMutation({
    mutationFn: () => retailerService.saveSupplier(id!),
    onSuccess: (res) => {
      setSaveMessage(res.message || t('public:marketplace.saveSupplier'));
      void queryClient.invalidateQueries({ queryKey: ['retailer', 'saved-suppliers'] });
    },
  });

  const columns: TableColumn<SupplierOfferRow>[] = [
    {
      key: 'product',
      header: t('common:orders.product'),
      render: (row) => (
        <Link
          to={`${productBasePath}/${row.productId}`}
          className="font-semibold text-forest hover:underline"
        >
          {resolveLocalizedText(row.productName, locale)}
          <span className="block text-xs font-normal text-charcoal-400">
            {row.brand} &middot; {row.variantLabel} &middot; {row.packSize}
          </span>
        </Link>
      ),
    },
    {
      key: 'price',
      header: t('public:marketplace.priceCol'),
      align: 'right',
      render: (row) => (
        <span dir="ltr" className="font-semibold tabular-nums ltr-isolate">
          {formatPKR(row.wholesalePrice, locale)}
        </span>
      ),
    },
    {
      key: 'moq',
      header: 'MOQ',
      align: 'right',
      render: (row) => <span className="tabular-nums">{row.moq}</span>,
    },
    {
      key: 'available',
      header: t('public:marketplace.availableCol'),
      align: 'right',
      render: (row) => (
        <Badge tone={row.eligibleForOrder ? 'success' : 'danger'}>
          {t('public:marketplace.availableCount', { count: row.availableQty })}
        </Badge>
      ),
    },
  ];

  const wrapperClass =
    mode === 'public' ? 'mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8' : 'space-y-6';

  return (
    <div className={wrapperClass}>
      {/* Carton Clean Supplier Storefront Banner */}
      <div className="overflow-hidden rounded-lg border border-[#E5E5E2] bg-white">
        <div className="bg-[#F6F6F4] px-6 py-7 text-[#242424] sm:px-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brass-50 font-display text-lg font-medium text-brass-600">
                {(data?.supplier.businessName || 'W').charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-bold tracking-tight text-[#242424]">
                    {data?.supplier.businessName || t('common:roles.wholesaler')}
                  </h1>
                  {data && (
                    <Badge tone={data.supplier.verificationStatus === 'verified' ? 'success' : 'amber'}>
                      <ShieldCheck className="me-1 h-3 w-3" aria-hidden="true" />
                      {t(`common:status.${data.supplier.verificationStatus}`, {
                        defaultValue: data.supplier.verificationStatus,
                      })}
                    </Badge>
                  )}
                </div>
                {data && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[#777777]">
                    <MapPin className="h-4 w-4 text-[#242424]" aria-hidden="true" />
                    <span>
                      {data.supplier.address || data.supplier.city}
                      {data.supplier.zoneCode ? ` · ${data.supplier.zoneCode}` : ''}
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canSave && (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Bookmark className="h-3.5 w-3.5" />}
                  isLoading={saveMutation.isPending}
                  onClick={() => saveMutation.mutate()}
                >
                  {t('public:marketplace.saveSupplier')}
                </Button>
              )}
              <Link to={cataloguePath}>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />}
                >
                  {t('public:marketplace.backToCatalogue')}
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {data && (
          <div className="grid gap-4 border-t border-warm-200 bg-warm-50 px-6 py-4 text-sm sm:grid-cols-3 sm:px-8">
            <div>
              <p className="text-xs font-medium text-charcoal-400">
                {t('public:marketplace.supplierContactLabel')}
              </p>
              <p className="mt-0.5 font-semibold text-charcoal">{data.supplier.contactName}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-charcoal-400">
                {t('public:marketplace.supplierWarehouseLabel')}
              </p>
              <p className="mt-0.5 font-medium text-charcoal">{data.supplier.city}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-charcoal-400">
                {t('public:marketplace.featuredProductsTitle')}
              </p>
              <p className="mt-0.5 font-semibold tabular-nums text-forest">
                {t('public:marketplace.supplierBannerOffers', { count: data.offers.length })}
              </p>
            </div>
          </div>
        )}
      </div>

      {saveMessage && <Alert tone="success">{saveMessage}</Alert>}
      {error && <Alert tone="error">{translateApiError(error, t)}</Alert>}

      <DataTable
        columns={columns}
        rows={data?.offers ?? []}
        rowKey={(row) => row.id}
        isLoading={isLoading}
        emptyTitle={t('retailer:catalogue.emptyTitle')}
        emptyDescription={t('retailer:catalogue.emptyDesc')}
      />
    </div>
  );
}
