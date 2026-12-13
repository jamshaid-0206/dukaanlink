import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import type { VerificationStatus } from '@dukaanlink/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { translateApiError } from '../../lib/formatters';
import { adminService } from '../../services/admin.service';
import type { User } from '../../types/auth';

export function WholesalerVerificationPage() {
  const { t } = useTranslation(['admin', 'common', 'validation']);
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<VerificationStatus | 'all'>('pending');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const { data: wholesalers = [], isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin', 'wholesalers', statusFilter],
    queryFn: () =>
      adminService.listWholesalers(statusFilter === 'all' ? undefined : statusFilter),
  });

  const verifyMutation = useMutation({
    mutationFn: (vars: {
      id: string;
      decision: 'verified' | 'rejected';
      rejectionReason?: string;
    }) =>
      adminService.verifyWholesaler(vars.id, {
        decision: vars.decision,
        rejectionReason: vars.rejectionReason,
      }),
    onSuccess: (res) => {
      setActionError(null);
      setActionSuccess(res.message);
      setRejectingId(null);
      setRejectionReason('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'wholesalers'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'super_admin'] });
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(translateApiError(err, t));
    },
  });

  const columns: TableColumn<User>[] = [
    {
      key: 'business',
      header: t('admin:verifications.firmCol'),
      render: (row) => (
        <div>
          <p className="font-semibold text-charcoal">{row.businessProfile.businessName}</p>
          <p className="text-xs text-charcoal-400">
            {row.fullName} &middot;{' '}
            <span className="ltr-isolate" dir="ltr">
              {row.email}
            </span>
          </p>
        </div>
      ),
    },
    {
      key: 'location',
      header: t('admin:verifications.locationLicense'),
      render: (row) => (
        <div>
          <p className="text-xs font-medium text-charcoal">
            {row.businessProfile.city}
            {row.businessProfile.zoneCode ? ` (${row.businessProfile.zoneCode})` : ''}
          </p>
          <p className="text-xs text-charcoal-400 ltr-isolate" dir="ltr">
            {row.businessProfile.registrationNumber || t('admin:verifications.noLicense')}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: t('admin:verifications.verificationCol'),
      render: (row) => (
        <Badge
          tone={
            row.businessProfile.verificationStatus === 'verified'
              ? 'success'
              : row.businessProfile.verificationStatus === 'rejected'
                ? 'danger'
                : 'amber'
          }
        >
          {t(`common:status.${row.businessProfile.verificationStatus}`, {
            defaultValue: row.businessProfile.verificationStatus,
          })}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: t('admin:table.decision'),
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-2">
          {row.businessProfile.verificationStatus !== 'verified' && (
            <Button
              size="sm"
              variant="primary"
              leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
              disabled={verifyMutation.isPending}
              onClick={() => verifyMutation.mutate({ id: row.id, decision: 'verified' })}
            >
              {t('common:actions.approve')}
            </Button>
          )}
          {row.businessProfile.verificationStatus !== 'rejected' && (
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<XCircle className="h-3.5 w-3.5" />}
              disabled={verifyMutation.isPending}
              onClick={() => {
                setRejectingId(row.id);
                setRejectionReason('');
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
        title={t('admin:verifications.title')}
        description={t('admin:verifications.subtitle')}
        actions={
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            {t('common:workspace.refresh')}
          </Button>
        }
      />

      {error && <Alert tone="error">{translateApiError(error, t)}</Alert>}
      {actionError && <Alert tone="error">{actionError}</Alert>}
      {actionSuccess && <Alert tone="success">{actionSuccess}</Alert>}

      <div className="flex flex-wrap gap-2">
        {(['pending', 'verified', 'rejected', 'all'] as const).map((tab) => (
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
          <p className="text-sm font-semibold text-charcoal">
            {t('admin:verifications.rejectPrompt')}
          </p>
          <Input
            label={t('admin:verifications.rejectionReason')}
            required
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder={t('admin:verifications.rejectionPlaceholder')}
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="danger"
              isLoading={verifyMutation.isPending}
              onClick={() =>
                verifyMutation.mutate({
                  id: rejectingId,
                  decision: 'rejected',
                  rejectionReason: rejectionReason.trim(),
                })
              }
            >
              {t('admin:verifications.confirmReject')}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setRejectingId(null)}>
              {t('common:actions.cancel')}
            </Button>
          </div>
        </Card>
      )}

      <DataTable
        columns={columns}
        rows={wholesalers}
        rowKey={(row) => row.id}
        isLoading={isLoading}
        emptyTitle={t('admin:verifications.emptyTitle')}
        emptyDescription={t('admin:verifications.emptyDesc')}
      />
    </div>
  );
}
