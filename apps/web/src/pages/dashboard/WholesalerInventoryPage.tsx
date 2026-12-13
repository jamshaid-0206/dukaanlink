import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatDateTime, translateApiError } from '../../lib/formatters';
import {
  marketplaceService,
  type WholesalerOfferRow,
} from '../../services/marketplace.service';
import {
  wholesalerService,
  type StockAdjustmentRow,
} from '../../services/wholesaler.service';

export function WholesalerInventoryPage() {
  const { t, i18n } = useTranslation(['wholesaler', 'common', 'validation']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const queryClient = useQueryClient();

  const [selectedOffer, setSelectedOffer] = useState<WholesalerOfferRow | null>(null);
  const [newStockQty, setNewStockQty] = useState('');
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const offersQuery = useQuery({
    queryKey: ['wholesaler', 'offers'],
    queryFn: () => marketplaceService.listWholesalerOffers(),
  });

  const historyQuery = useQuery({
    queryKey: ['wholesaler', 'stock-history'],
    queryFn: () => wholesalerService.getStockHistory(1, 20),
  });

  const adjustMutation = useMutation({
    mutationFn: (vars: { id: string; stockQty: number; reason: string }) =>
      wholesalerService.updateStockWithReason(vars.id, vars.stockQty, vars.reason),
    onSuccess: (res) => {
      setFeedback({ type: 'success', text: res.message || t('common:actions.save') });
      setSelectedOffer(null);
      setReason('');
      void queryClient.invalidateQueries({ queryKey: ['wholesaler', 'offers'] });
      void queryClient.invalidateQueries({ queryKey: ['wholesaler', 'stock-history'] });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: translateApiError(err, t) });
    },
  });

  const handleAdjustSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOffer) return;
    adjustMutation.mutate({
      id: selectedOffer.id,
      stockQty: Number(newStockQty),
      reason: reason.trim() || 'Warehouse physical stock count',
    });
  };

  const offerColumns: TableColumn<WholesalerOfferRow>[] = [
    {
      key: 'sku',
      header: t('wholesaler:inventory.skuProduct'),
      render: (r) => (
        <div>
          <p className="font-semibold text-charcoal">
            {r.product ? resolveLocalizedText(r.product.name, locale) : r.wholesalerSku}
          </p>
          <p className="text-xs text-charcoal-400 ltr-isolate" dir="ltr">
            {r.wholesalerSku} &middot; {r.product?.packSize}
          </p>
        </div>
      ),
    },
    {
      key: 'stock',
      header: t('wholesaler:inventory.totalStock'),
      align: 'right',
      render: (r) => <span className="font-semibold tabular-nums">{r.stockQty}</span>,
    },
    {
      key: 'reserved',
      header: t('wholesaler:inventory.reservedCol'),
      align: 'right',
      render: (r) => (
        <Badge tone={r.reservedQty > 0 ? 'amber' : 'neutral'}>
          {t('wholesaler:inventory.reservedBadge', { count: r.reservedQty })}
        </Badge>
      ),
    },
    {
      key: 'available',
      header: t('wholesaler:inventory.availableCol'),
      align: 'right',
      render: (r) => (
        <Badge tone={r.availableQty === 0 ? 'danger' : r.availableQty <= 10 ? 'amber' : 'success'}>
          {t('wholesaler:inventory.availableBadge', { count: r.availableQty })}
        </Badge>
      ),
    },
    {
      key: 'action',
      header: t('wholesaler:inventory.adjustCol'),
      align: 'right',
      render: (r) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setSelectedOffer(r);
            setNewStockQty(String(r.stockQty));
            setReason('');
          }}
        >
          {t('wholesaler:inventory.adjustBtn')}
        </Button>
      ),
    },
  ];

  const historyColumns: TableColumn<StockAdjustmentRow>[] = [
    {
      key: 'sku',
      header: 'SKU',
      render: (r) => (
        <span className="font-mono text-xs font-semibold ltr-isolate" dir="ltr">
          {r.wholesalerSku}
        </span>
      ),
    },
    {
      key: 'change',
      header: t('wholesaler:inventory.stockChange'),
      align: 'right',
      render: (r) => (
        <span dir="ltr" className="text-xs tabular-nums ltr-isolate">
          {r.previousQty} &rarr; <strong>{r.newQty}</strong> ({r.delta >= 0 ? `+${r.delta}` : r.delta})
        </span>
      ),
    },
    {
      key: 'reason',
      header: t('wholesaler:inventory.auditReason'),
      render: (r) => <span className="text-xs text-charcoal-600">{r.reason}</span>,
    },
    {
      key: 'date',
      header: t('wholesaler:inventory.timestamp'),
      align: 'right',
      render: (r) => (
        <span className="text-xs text-charcoal-400 ltr-isolate" dir="ltr">
          {formatDateTime(r.createdAt, locale)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('wholesaler:inventory.title')}
        description={t('wholesaler:inventory.subtitle')}
        actions={
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => {
              void offersQuery.refetch();
              void historyQuery.refetch();
            }}
          >
            {t('common:workspace.refresh')}
          </Button>
        }
      />

      {feedback && <Alert tone={feedback.type}>{feedback.text}</Alert>}

      {selectedOffer && (
        <Card padding="md" className="space-y-3 border-forest-200 bg-forest-50/40">
          <p className="text-sm font-semibold text-charcoal">
            {t('wholesaler:inventory.adjustHeading', {
              sku: selectedOffer.wholesalerSku,
              reserved: selectedOffer.reservedQty,
            })}
          </p>
          <form onSubmit={handleAdjustSubmit} className="grid gap-3 sm:grid-cols-3">
            <Input
              label={t('wholesaler:inventory.newStockLabel')}
              type="number"
              dir="ltr"
              min={selectedOffer.reservedQty}
              required
              value={newStockQty}
              onChange={(e) => setNewStockQty(e.target.value)}
            />
            <Input
              label={t('wholesaler:inventory.reasonLabel')}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('wholesaler:inventory.reasonPlaceholder')}
            />
            <div className="flex items-end gap-2">
              <Button type="submit" size="sm" variant="primary" isLoading={adjustMutation.isPending}>
                {t('wholesaler:inventory.saveAdjustment')}
              </Button>
              <Button type="button" size="sm" variant="secondary" onClick={() => setSelectedOffer(null)}>
                {t('common:actions.cancel')}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <DataTable
        columns={offerColumns}
        rows={offersQuery.data ?? []}
        rowKey={(r) => r.id}
        isLoading={offersQuery.isLoading}
        emptyTitle={t('wholesaler:inventory.emptyTitle')}
        emptyDescription={t('wholesaler:inventory.emptyDesc')}
      />

      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-charcoal">
          {t('wholesaler:inventory.ledgerHeading')}
        </h2>
        <DataTable
          columns={historyColumns}
          rows={historyQuery.data?.items ?? []}
          rowKey={(r) => r.id}
          isLoading={historyQuery.isLoading}
          emptyTitle={t('wholesaler:inventory.ledgerEmptyTitle')}
          emptyDescription={t('wholesaler:inventory.ledgerEmptyDesc')}
        />
      </section>
    </div>
  );
}
