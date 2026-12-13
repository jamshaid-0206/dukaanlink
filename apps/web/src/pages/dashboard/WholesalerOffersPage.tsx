import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, Clock, Package, Plus, Search } from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { Select } from '../../components/ui/Select';
import { StatCard } from '../../components/ui/StatCard';
import { useAuth } from '../../context/AuthContext';
import { formatPKR, translateApiError } from '../../lib/formatters';
import {
  marketplaceService,
  type WholesalerOfferRow,
} from '../../services/marketplace.service';

export function WholesalerOffersPage() {
  const { user } = useAuth();
  const { t, i18n } = useTranslation(['wholesaler', 'common', 'validation']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingRow, setEditingRow] = useState<WholesalerOfferRow | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [editMoq, setEditMoq] = useState('');
  const [editStock, setEditStock] = useState('');

  const [productId, setProductId] = useState('');
  const [wholesalerSku, setWholesalerSku] = useState('');
  const [wholesalePrice, setWholesalePrice] = useState('');
  const [moq, setMoq] = useState('5');
  const [stockQty, setStockQty] = useState('50');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const offersQuery = useQuery({
    queryKey: ['wholesaler', 'offers'],
    queryFn: () => marketplaceService.listWholesalerOffers(),
  });

  const canonicalProductsQuery = useQuery({
    queryKey: ['products', 'canonical-all'],
    queryFn: () => marketplaceService.listProducts({ limit: 50, includeWithoutOffers: true }),
    enabled: showCreateForm,
  });

  const createOfferMutation = useMutation({
    mutationFn: marketplaceService.createWholesalerOffer,
    onSuccess: (res) => {
      setFeedback({ type: 'success', text: res.message || t('common:status.pending') });
      setShowCreateForm(false);
      setWholesalerSku('');
      setWholesalePrice('');
      void queryClient.invalidateQueries({ queryKey: ['wholesaler', 'offers'] });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: translateApiError(err, t) });
    },
  });

  const updateOfferMutation = useMutation({
    mutationFn: async (vars: {
      id: string;
      wholesalePrice?: number;
      moq?: number;
      isActive?: boolean;
      stockQty?: number;
    }) => {
      if (
        vars.wholesalePrice !== undefined ||
        vars.moq !== undefined ||
        vars.isActive !== undefined
      ) {
        await marketplaceService.updateWholesalerOffer(vars.id, {
          wholesalePrice: vars.wholesalePrice,
          moq: vars.moq,
          isActive: vars.isActive,
        });
      }
      if (vars.stockQty !== undefined) {
        await marketplaceService.updateWholesalerStock(vars.id, vars.stockQty);
      }
    },
    onSuccess: () => {
      setFeedback({ type: 'success', text: t('common:actions.save') });
      setEditingRow(null);
      void queryClient.invalidateQueries({ queryKey: ['wholesaler', 'offers'] });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: translateApiError(err, t) });
    },
  });

  const offers = offersQuery.data ?? [];
  const filteredOffers = offers.filter((o) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      o.wholesalerSku.toLowerCase().includes(q) ||
      (o.product?.name.en.toLowerCase().includes(q) ?? false) ||
      (o.product?.brand.toLowerCase().includes(q) ?? false)
    );
  });

  const activeCount = offers.filter((o) => o.isActive && o.moderationStatus === 'approved').length;
  const pendingCount = offers.filter((o) => o.moderationStatus === 'pending').length;
  const outOfStockCount = offers.filter((o) => o.availableQty === 0).length;

  const isVerified = user?.businessProfile.verificationStatus === 'verified';

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const selectedId = productId || canonicalProductsQuery.data?.items[0]?.id || '';
    createOfferMutation.mutate({
      productId: selectedId,
      wholesalerSku: wholesalerSku.trim(),
      wholesalePrice: Number(wholesalePrice),
      moq: Number(moq),
      stockQty: Number(stockQty),
    });
  };

  const handleSaveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    updateOfferMutation.mutate({
      id: editingRow.id,
      wholesalePrice: Number(editPrice),
      moq: Number(editMoq),
      stockQty: Number(editStock),
    });
  };

  const columns: TableColumn<WholesalerOfferRow>[] = [
    {
      key: 'product',
      header: t('common:orders.product'),
      render: (row) => (
        <div>
          <p className="font-semibold text-charcoal">
            {row.product ? resolveLocalizedText(row.product.name, locale) : row.wholesalerSku}
          </p>
          <p className="text-xs text-charcoal-400">
            {row.product?.brand} &middot; {row.product?.packSize} &middot;{' '}
            <span className="ltr-isolate" dir="ltr">
              SKU: {row.wholesalerSku}
            </span>
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: t('common:orders.orderStatus'),
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={row.isActive ? 'success' : 'neutral'}>
            {row.isActive ? t('common:status.active') : t('common:status.disabled')}
          </Badge>
          <Badge
            tone={
              row.moderationStatus === 'approved'
                ? 'forest'
                : row.moderationStatus === 'rejected'
                  ? 'danger'
                  : 'amber'
            }
          >
            {t(`common:status.${row.moderationStatus}`, { defaultValue: row.moderationStatus })}
          </Badge>
        </div>
      ),
    },
    {
      key: 'stock',
      header: t('wholesaler:inventory.totalStock'),
      align: 'right',
      render: (row) => (
        <span className="rounded-md bg-warm-100 px-2 py-0.5 text-xs font-medium text-charcoal-600 tabular-nums">
          {t('wholesaler:offers.inStock', { count: row.availableQty })}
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
      key: 'price',
      header: t('common:orders.total'),
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-charcoal ltr-isolate" dir="ltr">
          {formatPKR(row.wholesalePrice, locale)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('common:actions.edit'),
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setEditingRow(row);
              setEditPrice(String(row.wholesalePrice));
              setEditMoq(String(row.moq));
              setEditStock(String(row.stockQty));
            }}
          >
            {t('common:actions.edit')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={updateOfferMutation.isPending}
            onClick={() =>
              updateOfferMutation.mutate({ id: row.id, isActive: !row.isActive })
            }
          >
            {row.isActive ? t('wholesaler:offers.disable') : t('wholesaler:offers.enable')}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('wholesaler:offers.title')}
        description={t('wholesaler:offers.subtitle')}
        actions={
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            disabled={!isVerified}
            onClick={() => setShowCreateForm((v) => !v)}
          >
            {t('wholesaler:overview.addProduct')}
          </Button>
        }
      />

      {!isVerified && (
        <Alert tone="warning" title={t('wholesaler:offers.verifyRequiredTitle')}>
          {t('wholesaler:offers.verifyRequiredBody', {
            status: t(`common:status.${user?.businessProfile.verificationStatus || 'pending'}`),
          })}
        </Alert>
      )}

      {feedback && <Alert tone={feedback.type}>{feedback.text}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          variant="featured"
          label={t('wholesaler:offers.allOffers')}
          value={offersQuery.isLoading ? '—' : offers.length}
          icon={Package}
        />
        <StatCard
          label={t('wholesaler:offers.activeApproved')}
          value={offersQuery.isLoading ? '—' : activeCount}
          icon={CheckCircle2}
        />
        <StatCard
          label={t('wholesaler:offers.pendingModeration')}
          value={offersQuery.isLoading ? '—' : pendingCount}
          icon={Clock}
        />
        <StatCard
          label={t('wholesaler:offers.outOfStock')}
          value={offersQuery.isLoading ? '—' : outOfStockCount}
          icon={AlertTriangle}
        />
      </div>

      {showCreateForm && (
        <Card padding="lg" className="space-y-4 border-forest-200">
          <h2 className="font-display text-base font-bold text-charcoal">
            {t('wholesaler:offers.createHeading')}
          </h2>
          <form onSubmit={handleCreateSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Select
              label={t('wholesaler:offers.canonicalProduct')}
              required
              value={productId || canonicalProductsQuery.data?.items[0]?.id || ''}
              onChange={(e) => setProductId(e.target.value)}
              options={
                (canonicalProductsQuery.data?.items ?? []).length > 0
                  ? (canonicalProductsQuery.data?.items ?? []).map((p) => ({
                      value: p.id,
                      label: `${p.brand} ${resolveLocalizedText(p.name, locale)} (${p.packSize})`,
                    }))
                  : [{ value: '', label: t('wholesaler:offers.noCanonicalProducts') }]
              }
            />
            <Input
              label={t('wholesaler:offers.supplierSku')}
              dir="ltr"
              required
              value={wholesalerSku}
              onChange={(e) => setWholesalerSku(e.target.value)}
              placeholder="SUP-RICE-25KG"
            />
            <Input
              label={t('wholesaler:offers.wholesalePrice')}
              type="number"
              dir="ltr"
              min={1}
              required
              value={wholesalePrice}
              onChange={(e) => setWholesalePrice(e.target.value)}
            />
            <Input
              label={t('wholesaler:offers.moqLabel')}
              type="number"
              dir="ltr"
              min={1}
              required
              value={moq}
              onChange={(e) => setMoq(e.target.value)}
            />
            <Input
              label={t('wholesaler:offers.stockLabel')}
              type="number"
              dir="ltr"
              min={0}
              required
              value={stockQty}
              onChange={(e) => setStockQty(e.target.value)}
            />
            <div className="flex items-end gap-2">
              <Button type="submit" variant="primary" isLoading={createOfferMutation.isPending}>
                {t('wholesaler:offers.submitOffer')}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowCreateForm(false)}>
                {t('common:actions.cancel')}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {editingRow && (
        <Card padding="md" className="space-y-3 border-amber-200 bg-amber-50/40">
          <p className="text-sm font-semibold text-charcoal">
            {t('wholesaler:offers.editHeading', { sku: editingRow.wholesalerSku })}
          </p>
          <form onSubmit={handleSaveEdit} className="grid gap-3 sm:grid-cols-4">
            <Input
              label={t('wholesaler:offers.wholesalePrice')}
              type="number"
              dir="ltr"
              min={1}
              required
              value={editPrice}
              onChange={(e) => setEditPrice(e.target.value)}
            />
            <Input
              label="MOQ"
              type="number"
              dir="ltr"
              min={1}
              required
              value={editMoq}
              onChange={(e) => setEditMoq(e.target.value)}
            />
            <Input
              label={`${t('wholesaler:inventory.totalStock')} (min: ${editingRow.reservedQty})`}
              type="number"
              dir="ltr"
              min={editingRow.reservedQty}
              required
              value={editStock}
              onChange={(e) => setEditStock(e.target.value)}
            />
            <div className="flex items-end gap-2">
              <Button type="submit" size="sm" variant="primary" isLoading={updateOfferMutation.isPending}>
                {t('common:actions.save')}
              </Button>
              <Button type="button" size="sm" variant="secondary" onClick={() => setEditingRow(null)}>
                {t('common:actions.cancel')}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <div className="rounded-lg border border-warm-200 bg-white p-3 shadow-subtle">
        <div className="relative">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-300"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('wholesaler:offers.searchPlaceholder')}
            className="w-full rounded-md border border-warm-200 bg-warm-50 py-2 pe-3 ps-9 text-sm text-charcoal placeholder:text-charcoal-300 focus:border-forest focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/15"
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={filteredOffers}
        rowKey={(row) => row.id}
        isLoading={offersQuery.isLoading}
        emptyTitle={t('wholesaler:offers.emptyTitle')}
        emptyDescription={t('wholesaler:offers.emptyDesc')}
      />
    </div>
  );
}
