import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { Select } from '../../components/ui/Select';
import { translateApiError } from '../../lib/formatters';
import { adminService, type AdminComplaintRow } from '../../services/admin.service';

export function AdminComplaintsPage() {
  const { t } = useTranslation(['admin', 'common', 'validation']);
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<AdminComplaintRow | null>(null);
  const [nextStatus, setNextStatus] = useState<'under_review' | 'resolved' | 'dismissed'>('resolved');
  const [resolutionNote, setResolutionNote] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const complaintsQuery = useQuery({
    queryKey: ['admin', 'complaints', statusFilter],
    queryFn: () => adminService.listComplaints(statusFilter),
  });

  const resolveMutation = useMutation({
    mutationFn: (vars: {
      id: string;
      status: 'under_review' | 'resolved' | 'dismissed';
      resolutionNote: string;
    }) => adminService.updateComplaint(vars.id, { status: vars.status, resolutionNote: vars.resolutionNote }),
    onSuccess: (res) => {
      setFeedback({ type: 'success', text: res.message || t('common:status.resolved') });
      setSelected(null);
      setResolutionNote('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'complaints'] });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: translateApiError(err, t) });
    },
  });

  const columns: TableColumn<AdminComplaintRow>[] = [
    {
      key: 'order',
      header: t('admin:table.orderParties'),
      render: (r) => (
        <div className="text-xs">
          <p className="font-semibold text-charcoal ltr-isolate" dir="ltr">
            {r.orderNumber}
          </p>
          <p className="text-charcoal-400">
            {r.raisedBy} / {r.against}
          </p>
        </div>
      ),
    },
    {
      key: 'category',
      header: t('admin:table.issue'),
      render: (r) => (
        <div className="max-w-xs">
          <Badge tone="neutral">{r.category.replace(/_/g, ' ')}</Badge>
          <p className="mt-1 truncate text-xs text-charcoal-600">{r.description}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: t('admin:table.status'),
      render: (r) => (
        <Badge
          tone={
            r.status === 'resolved'
              ? 'success'
              : r.status === 'dismissed'
                ? 'neutral'
                : 'amber'
          }
        >
          {t(`common:status.${r.status}`, { defaultValue: r.status.replace(/_/g, ' ') })}
        </Badge>
      ),
    },
    {
      key: 'action',
      header: t('admin:table.review'),
      align: 'right',
      render: (r) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setSelected(r);
            setResolutionNote(r.resolutionNote || '');
          }}
        >
          {t('admin:table.review')}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin:complaints.title')}
        description={t('admin:complaints.subtitle')}
      />

      {feedback && <Alert tone={feedback.type}>{feedback.text}</Alert>}

      <div className="flex flex-wrap gap-2">
        {['all', 'open', 'under_review', 'resolved', 'dismissed'].map((tab) => (
          <Button
            key={tab}
            size="sm"
            variant={statusFilter === tab ? 'primary' : 'secondary'}
            onClick={() => setStatusFilter(tab)}
          >
            {t(`common:status.${tab}`, { defaultValue: tab.replace(/_/g, ' ') })}
          </Button>
        ))}
      </div>

      {selected && (
        <Card padding="md" className="space-y-3 border-forest-200 bg-forest-50/40">
          <p className="text-sm font-semibold text-charcoal">
            {t('admin:complaints.disputeHeading', {
              order: selected.orderNumber,
              desc: selected.description,
            })}
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Select
              label={t('admin:table.decision')}
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as 'under_review' | 'resolved' | 'dismissed')}
              options={[
                { value: 'under_review', label: t('common:status.under_review') },
                { value: 'resolved', label: t('common:status.resolved') },
                { value: 'dismissed', label: t('common:status.dismissed') },
              ]}
            />
            <div className="sm:col-span-2">
              <Input
                label={t('admin:complaints.resolutionNote')}
                required
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                placeholder={t('admin:complaints.resolutionPlaceholder')}
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="primary"
              isLoading={resolveMutation.isPending}
              onClick={() =>
                resolveMutation.mutate({
                  id: selected.id,
                  status: nextStatus,
                  resolutionNote: resolutionNote.trim(),
                })
              }
            >
              {t('admin:complaints.saveDecision')}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setSelected(null)}>
              {t('common:actions.cancel')}
            </Button>
          </div>
        </Card>
      )}

      <DataTable
        columns={columns}
        rows={complaintsQuery.data ?? []}
        rowKey={(r) => r.id}
        isLoading={complaintsQuery.isLoading}
        emptyTitle={t('admin:complaints.emptyTitle')}
        emptyDescription={t('admin:complaints.emptyDesc')}
      />
    </div>
  );
}
