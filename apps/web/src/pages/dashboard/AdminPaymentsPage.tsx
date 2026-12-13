import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, CheckCircle2, Clock, RefreshCw, RotateCcw } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { formatPKR, translateApiError } from '../../lib/formatters';
import { adminService, type AdminPaymentRow } from '../../services/admin.service';

interface AdminPaymentsPageProps {
  defaultStatus?: string;
}

export function AdminPaymentsPage({ defaultStatus = 'all' }: AdminPaymentsPageProps) {
  const { t, i18n } = useTranslation(['admin', 'common', 'validation']);
  const locale = i18n.language === 'ur' ? 'ur' : 'en';
  const queryClient = useQueryClient();
  const [status, setStatus] = useState(defaultStatus);
  const [page, setPage] = useState(1);
  const [refundingRow, setRefundingRow] = useState<AdminPaymentRow | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const paymentsQuery = useQuery({
    queryKey: ['admin', 'payments', status, page],
    queryFn: () => adminService.listPayments({ status, page }),
  });

  const reconcileMutation = useMutation({
    mutationFn: adminService.reconcilePayments,
    onSuccess: (res) => {
      setFeedback({
        type: 'success',
        text: t('admin:payments.reconcileResult', {
          checked: res.data?.checked ?? 0,
          confirmed: res.data?.confirmedCount ?? 0,
          failed: res.data?.failedCount ?? 0,
        }),
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'payments'] });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: translateApiError(err, t) });
    },
  });

  const refundMutation = useMutation({
    mutationFn: (vars: { orderId: string; reason: string }) =>
      adminService.refundOrder(vars.orderId, vars.reason),
    onSuccess: (res) => {
      setFeedback({ type: 'success', text: res.message || t('common:status.refunded') });
      setRefundingRow(null);
      setRefundReason('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'payments'] });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: translateApiError(err, t) });
    },
  });

  const summary = paymentsQuery.data?.data.summary;
  const rows = paymentsQuery.data?.data.transactions ?? [];

  const columns: TableColumn<AdminPaymentRow>[] = [
    {
      key: 'orderNumber',
      header: t('admin:table.orderSession'),
      render: (r) => (
        <div className="ltr-isolate" dir="ltr">
          <p className="font-semibold text-charcoal">{r.orderNumber}</p>
          <p className="font-mono text-[11px] text-charcoal-400">{r.gatewaySessionId}</p>
        </div>
      ),
    },
    {
      key: 'provider',
      header: t('admin:table.gateway'),
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-medium ltr-isolate" dir="ltr">
            {r.gatewayProvider}
          </span>
          {!r.isLive && <Badge tone="amber">NOT LIVE</Badge>}
        </div>
      ),
    },
    {
      key: 'status',
      header: t('admin:table.status'),
      render: (r) => (
        <Badge
          tone={
            r.status === 'verified_paid'
              ? 'success'
              : r.status === 'failed' || r.status === 'expired'
                ? 'danger'
                : 'amber'
          }
        >
          {t(`common:status.${r.status}`, { defaultValue: r.status })}
        </Badge>
      ),
    },
    {
      key: 'amount',
      header: t('admin:table.amount'),
      align: 'right',
      render: (r) => (
        <span className="font-semibold tabular-nums ltr-isolate" dir="ltr">
          {formatPKR(r.amount, locale, r.currency)}
        </span>
      ),
    },
    {
      key: 'ref',
      header: t('admin:table.providerRef'),
      render: (r) => (
        <span className="font-mono text-xs text-charcoal-500 ltr-isolate" dir="ltr">
          {r.refundReference || r.gatewayReference || '—'}
        </span>
      ),
    },
    {
      key: 'action',
      header: t('admin:table.refund'),
      align: 'right',
      render: (r) =>
        r.status === 'verified_paid' ? (
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            onClick={() => {
              setRefundingRow(r);
              setRefundReason('');
            }}
          >
            {t('admin:table.refund')}
          </Button>
        ) : (
          <span className="text-xs text-charcoal-300">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          defaultStatus === 'refund_pending' ? t('admin:refunds.title') : t('admin:payments.title')
        }
        description={
          defaultStatus === 'refund_pending'
            ? t('admin:refunds.subtitle')
            : t('admin:payments.subtitle')
        }
        actions={
          <Button
            size="sm"
            variant="primary"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            isLoading={reconcileMutation.isPending}
            onClick={() => reconcileMutation.mutate()}
          >
            {t('admin:payments.reconcile')}
          </Button>
        }
      />

      {feedback && <Alert tone={feedback.type}>{feedback.text}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          variant="featured"
          label={t('admin:payments.verifiedVolume')}
          value={
            paymentsQuery.isLoading
              ? '—'
              : formatPKR(summary?.totalVerifiedVolume ?? 0, locale, summary?.currency || 'PKR')
          }
          icon={Banknote}
        />
        <StatCard
          label={t('admin:payments.verifiedCount')}
          value={paymentsQuery.isLoading ? '—' : summary?.verifiedCount ?? 0}
          icon={CheckCircle2}
        />
        <StatCard
          label={t('admin:payments.pendingCount')}
          value={paymentsQuery.isLoading ? '—' : summary?.pendingCount ?? 0}
          icon={Clock}
        />
        <StatCard
          label={t('admin:payments.refundedCount')}
          value={paymentsQuery.isLoading ? '—' : summary?.refundedCount ?? 0}
          icon={RotateCcw}
        />
      </div>

      {refundingRow && (
        <Card padding="md" className="space-y-3 border-danger-line bg-danger-bg/40">
          <p className="text-sm font-semibold text-charcoal">
            {t('admin:payments.refundTitle', {
              order: refundingRow.orderNumber,
              amount: formatPKR(refundingRow.amount, locale, refundingRow.currency),
            })}
          </p>
          <Input
            label={t('admin:payments.refundReason')}
            required
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            placeholder={t('admin:payments.refundPlaceholder')}
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="danger"
              isLoading={refundMutation.isPending}
              onClick={() =>
                refundMutation.mutate({
                  orderId: refundingRow.orderId,
                  reason: refundReason.trim(),
                })
              }
            >
              {t('admin:payments.confirmRefund')}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setRefundingRow(null)}>
              {t('common:actions.cancel')}
            </Button>
          </div>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        {['all', 'pending_gateway', 'verified_paid', 'failed', 'expired', 'refund_pending', 'refunded'].map(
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

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        isLoading={paymentsQuery.isLoading}
        emptyTitle={t('admin:payments.emptyTitle')}
        emptyDescription={t('admin:payments.emptyDesc')}
      />
    </div>
  );
}
