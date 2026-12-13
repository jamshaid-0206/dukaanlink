import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, CheckCircle2, Plus } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { Select } from '../../components/ui/Select';
import { StatCard } from '../../components/ui/StatCard';
import { formatPKR, translateApiError } from '../../lib/formatters';
import {
  adminService,
  type AdminCommissionResponse,
  type AdminSubscriptionRow,
} from '../../services/admin.service';

type CommissionRow = AdminCommissionResponse['records'][number];

interface AdminBillingPageProps {
  section: 'subscriptions' | 'commissions';
}

export function AdminBillingPage({ section }: AdminBillingPageProps) {
  const { t, i18n } = useTranslation(['admin', 'common', 'validation']);
  const locale = i18n.language === 'ur' ? 'ur' : 'en';
  const queryClient = useQueryClient();
  const [wholesalerId, setWholesalerId] = useState('');
  const [planName, setPlanName] = useState('Standard Wholesale');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'quarterly' | 'annual'>('monthly');
  const [feeAmount, setFeeAmount] = useState('5000');
  const [commissionRatePct, setCommissionRatePct] = useState('1.5');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const subsQuery = useQuery({
    queryKey: ['admin', 'subscriptions'],
    queryFn: adminService.listSubscriptions,
    enabled: section === 'subscriptions',
  });

  const wholesalersQuery = useQuery({
    queryKey: ['admin', 'wholesalers', 'all-for-sub'],
    queryFn: () => adminService.listWholesalers(),
    enabled: section === 'subscriptions',
  });

  const commissionsQuery = useQuery({
    queryKey: ['admin', 'commissions'],
    queryFn: adminService.getCommissions,
    enabled: section === 'commissions',
  });

  const assignMutation = useMutation({
    mutationFn: adminService.assignSubscription,
    onSuccess: (res) => {
      setFeedback({ type: 'success', text: res.message || t('common:status.active') });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'subscriptions'] });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: translateApiError(err, t) });
    },
  });

  const handleAssign = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const targetId = wholesalerId || wholesalersQuery.data?.[0]?.id || '';
    assignMutation.mutate({
      wholesalerId: targetId,
      planName: planName.trim(),
      status: 'active',
      billingCycle,
      feeAmount: Number(feeAmount),
      commissionRatePct: Number(commissionRatePct),
      periodDays: billingCycle === 'annual' ? 365 : billingCycle === 'quarterly' ? 90 : 30,
    });
  };

  if (section === 'commissions') {
    const comm = commissionsQuery.data;
    const cols: TableColumn<CommissionRow>[] = [
      {
        key: 'order',
        header: t('common:orders.orderNumber'),
        render: (r) => (
          <span className="font-semibold ltr-isolate" dir="ltr">
            {r.orderNumber}
          </span>
        ),
      },
      { key: 'wholesaler', header: t('common:roles.wholesaler'), render: (r) => r.wholesalerName },
      {
        key: 'gross',
        header: t('admin:table.grossOrder'),
        align: 'right',
        render: (r) => (
          <span className="ltr-isolate" dir="ltr">
            {formatPKR(r.grossOrderAmount, locale, r.currency)}
          </span>
        ),
      },
      {
        key: 'rate',
        header: t('admin:table.rate'),
        align: 'right',
        render: (r) => (
          <span className="ltr-isolate" dir="ltr">
            {r.commissionRatePct}%
          </span>
        ),
      },
      {
        key: 'amount',
        header: t('admin:table.commission'),
        align: 'right',
        render: (r) => (
          <span className="font-semibold text-forest ltr-isolate" dir="ltr">
            {formatPKR(r.commissionAmount, locale, r.currency)}
          </span>
        ),
      },
      {
        key: 'status',
        header: t('admin:table.status'),
        render: (r) => (
          <Badge tone={r.status === 'settled' ? 'success' : 'amber'}>
            {t(`common:status.${r.status}`, { defaultValue: r.status })}
          </Badge>
        ),
      },
    ];

    return (
      <div className="space-y-6">
        <PageHeader
          title={t('admin:commissions.title')}
          description={t('admin:commissions.subtitle')}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard
            variant="featured"
            label={t('admin:commissions.accrued')}
            value={
              commissionsQuery.isLoading
                ? '—'
                : formatPKR(comm?.summary.totalAccrued ?? 0, locale, comm?.currency || 'PKR')
            }
            icon={Banknote}
          />
          <StatCard
            label={t('admin:commissions.settled')}
            value={
              commissionsQuery.isLoading
                ? '—'
                : formatPKR(comm?.summary.totalSettled ?? 0, locale, comm?.currency || 'PKR')
            }
            icon={CheckCircle2}
          />
        </div>

        <DataTable
          columns={cols}
          rows={comm?.records ?? []}
          rowKey={(r) => r.id}
          isLoading={commissionsQuery.isLoading}
          emptyTitle={t('admin:commissions.emptyTitle')}
          emptyDescription={t('admin:commissions.emptyDesc')}
        />
      </div>
    );
  }

  const subCols: TableColumn<AdminSubscriptionRow>[] = [
    {
      key: 'wholesaler',
      header: t('common:roles.wholesaler'),
      render: (r) => <span className="font-semibold">{r.wholesalerName}</span>,
    },
    { key: 'plan', header: t('admin:table.plan'), render: (r) => `${r.planName} (${r.billingCycle})` },
    {
      key: 'fee',
      header: t('admin:table.fee'),
      align: 'right',
      render: (r) => (
        <span className="ltr-isolate" dir="ltr">
          {formatPKR(r.feeAmount, locale, r.currency)}
        </span>
      ),
    },
    {
      key: 'comm',
      header: t('admin:table.commissionPct'),
      align: 'right',
      render: (r) => (
        <span className="ltr-isolate" dir="ltr">
          {r.commissionRatePct}%
        </span>
      ),
    },
    {
      key: 'status',
      header: t('admin:table.status'),
      render: (r) => (
        <Badge tone={r.status === 'active' || r.status === 'trial' ? 'success' : 'danger'}>
          {t(`common:status.${r.status}`, { defaultValue: r.status })}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin:subscriptions.title')}
        description={t('admin:subscriptions.subtitle')}
      />

      {feedback && <Alert tone={feedback.type}>{feedback.text}</Alert>}

      <Card padding="lg">
        <h2 className="font-display text-base font-bold text-charcoal">
          {t('admin:subscriptions.assignHeading')}
        </h2>
        <form onSubmit={handleAssign} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Select
            label={t('common:roles.wholesaler')}
            required
            value={wholesalerId || wholesalersQuery.data?.[0]?.id || ''}
            onChange={(e) => setWholesalerId(e.target.value)}
            options={
              (wholesalersQuery.data ?? []).length > 0
                ? (wholesalersQuery.data ?? []).map((w) => ({
                    value: w.id,
                    label: `${w.businessProfile.businessName} (${w.businessProfile.city})`,
                  }))
                : [{ value: '', label: t('admin:subscriptions.noWholesalers') }]
            }
          />
          <Input
            label={t('admin:subscriptions.planName')}
            required
            value={planName}
            onChange={(e) => setPlanName(e.target.value)}
          />
          <Select
            label={t('admin:subscriptions.billingCycle')}
            value={billingCycle}
            onChange={(e) => setBillingCycle(e.target.value as 'monthly' | 'quarterly' | 'annual')}
            options={[
              { value: 'monthly', label: t('admin:subscriptions.monthly') },
              { value: 'quarterly', label: t('admin:subscriptions.quarterly') },
              { value: 'annual', label: t('admin:subscriptions.annual') },
            ]}
          />
          <Input
            label={t('admin:subscriptions.planFee')}
            type="number"
            dir="ltr"
            min={0}
            required
            value={feeAmount}
            onChange={(e) => setFeeAmount(e.target.value)}
          />
          <Input
            label={t('admin:subscriptions.commissionRate')}
            type="number"
            dir="ltr"
            step="0.1"
            min={0}
            max={100}
            required
            value={commissionRatePct}
            onChange={(e) => setCommissionRatePct(e.target.value)}
          />
          <div className="flex items-end">
            <Button
              type="submit"
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" />}
              isLoading={assignMutation.isPending}
              disabled={(wholesalersQuery.data ?? []).length === 0}
            >
              {t('admin:subscriptions.assignBtn')}
            </Button>
          </div>
        </form>
      </Card>

      <DataTable
        columns={subCols}
        rows={subsQuery.data ?? []}
        rowKey={(r) => r.id}
        isLoading={subsQuery.isLoading}
        emptyTitle={t('admin:subscriptions.emptyTitle')}
        emptyDescription={t('admin:subscriptions.emptyDesc')}
      />
    </div>
  );
}
