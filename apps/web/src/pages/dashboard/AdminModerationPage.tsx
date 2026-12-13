import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatPKR, translateApiError } from '../../lib/formatters';
import {
  marketplaceService,
  type AdminOfferModerationRow,
} from '../../services/marketplace.service';

export function AdminModerationPage() {
  const { t, i18n } = useTranslation(['admin', 'common', 'validation']);
  const locale = i18n.language === 'ur' ? 'ur' : 'en';
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [moderationNote, setModerationNote] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const offersQuery = useQuery({
    queryKey: ['admin', 'offers', statusFilter],
    queryFn: () => marketplaceService.listAdminOffers(statusFilter),
  });

  const moderateMutation = useMutation({
    mutationFn: (vars: { id: string; decision: 'approved' | 'rejected'; moderationNote?: string }) =>
      marketplaceService.moderateOffer(vars.id, {
        decision: vars.decision,
        moderationNote: vars.moderationNote,
      }),
    onSuccess: (res) => {
      setFeedback({ type: 'success', text: res.message || t('common:status.approved') });
      setRejectingId(null);
      setModerationNote('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'offers'] });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: translateApiError(err, t) });
    },
  });

  const columns: TableColumn<AdminOfferModerationRow>[] = [
    {
      key: 'product',
      header: t('admin:table.productPack'),
      render: (row) => (
        <div>
          <p className="font-semibold text-charcoal">{row.product?.name.en || row.wholesalerSku}</p>
          <p className="text-xs text-charcoal-400">
            {row.product?.brand} &middot; {row.product?.variantLabel} &middot; {row.product?.packSize}
          </p>
        </div>
      ),
    },
    {
      key: 'supplier',
      header: t('admin:table.supplier'),
      render: (row) => (
        <div>
          <p className="font-medium text-charcoal">{row.supplier?.businessName}</p>
          <p className="text-xs text-charcoal-400">{row.supplier?.city}</p>
        </div>
      ),
    },
    {
      key: 'terms',
      header: t('admin:table.terms'),
      align: 'right',
      render: (row) => (
        <div dir="ltr" className="text-xs ltr-isolate">
          <p className="font-semibold text-charcoal">{formatPKR(row.wholesalePrice, locale)}</p>
          <p className="text-charcoal-400">
            MOQ {row.moq} &middot; {row.stockQty}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: t('admin:table.moderation'),
      render: (row) => (
        <Badge
          tone={
            row.moderationStatus === 'approved'
              ? 'success'
              : row.moderationStatus === 'rejected'
                ? 'danger'
                : 'amber'
          }
        >
          {t(`common:status.${row.moderationStatus}`, { defaultValue: row.moderationStatus })}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: t('admin:table.decision'),
      align: 'right',
      render: (row) => (
        <div className="inline-flex gap-2">
          {row.moderationStatus !== 'approved' && (
            <Button
              size="sm"
              variant="primary"
              leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
              disabled={moderateMutation.isPending}
              onClick={() => moderateMutation.mutate({ id: row.id, decision: 'approved' })}
            >
              {t('common:actions.approve')}
            </Button>
          )}
          {row.moderationStatus !== 'rejected' && (
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<XCircle className="h-3.5 w-3.5" />}
              disabled={moderateMutation.isPending}
              onClick={() => {
                setRejectingId(row.id);
                setModerationNote('');
              }}
            >
              {t('common:actions.reject')}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin:moderation.title')}
        description={t('admin:moderation.subtitle')}
        actions={
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void offersQuery.refetch()}
          >
            {t('common:workspace.refresh')}
          </Button>
        }
      />

      {feedback && <Alert tone={feedback.type}>{feedback.text}</Alert>}

      <div className="flex flex-wrap gap-2">
        {(['pending', 'approved', 'rejected', 'all'] as const).map((tab) => (
          <Button
            key={tab}
            size="sm"
            variant={statusFilter === tab ? 'primary' : 'secondary'}
            onClick={() => setStatusFilter(tab)}
          >
            {t(`common:status.${tab}`, { defaultValue: tab })}
          </Button>
        ))}
      </div>

      {rejectingId && (
        <Card padding="md" className="space-y-3 border-danger-line bg-danger-bg/40">
          <Input
            label={t('admin:moderation.rejectNote')}
            required
            value={moderationNote}
            onChange={(e) => setModerationNote(e.target.value)}
            placeholder={t('admin:moderation.rejectPlaceholder')}
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="danger"
              isLoading={moderateMutation.isPending}
              onClick={() =>
                moderateMutation.mutate({
                  id: rejectingId,
                  decision: 'rejected',
                  moderationNote: moderationNote.trim(),
                })
              }
            >
              {t('admin:moderation.confirmReject')}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setRejectingId(null)}>
              {t('common:actions.cancel')}
            </Button>
          </div>
        </Card>
      )}

      <DataTable
        columns={columns}
        rows={offersQuery.data ?? []}
        rowKey={(r) => r.id}
        isLoading={offersQuery.isLoading}
        emptyTitle={t('admin:moderation.emptyTitle')}
        emptyDescription={t('admin:moderation.emptyDesc')}
      />
    </div>
  );
}
