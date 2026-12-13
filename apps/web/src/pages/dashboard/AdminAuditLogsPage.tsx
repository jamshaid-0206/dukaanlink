import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatDateTime, translateApiError } from '../../lib/formatters';
import { adminService, type AdminAuditLogRow } from '../../services/admin.service';

export function AdminAuditLogsPage() {
  const { t, i18n } = useTranslation(['admin', 'common', 'validation']);
  const locale = i18n.language === 'ur' ? 'ur' : 'en';
  const [entityType, setEntityType] = useState('all');
  const [page, setPage] = useState(1);

  const logsQuery = useQuery({
    queryKey: ['admin', 'audit-logs', entityType, page],
    queryFn: () => adminService.listAuditLogs({ entityType, page }),
  });

  const columns: TableColumn<AdminAuditLogRow>[] = [
    {
      key: 'action',
      header: t('admin:table.action'),
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-forest ltr-isolate" dir="ltr">
          {r.action}
        </span>
      ),
    },
    {
      key: 'actor',
      header: t('admin:table.actor'),
      render: (r) => (
        <div className="text-xs">
          <p className="font-semibold text-charcoal">{r.actorName}</p>
          <p className="text-charcoal-400">
            {t(`common:roles.${r.actorRole}`, { defaultValue: r.actorRole })}
          </p>
        </div>
      ),
    },
    {
      key: 'entity',
      header: t('admin:table.entity'),
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <Badge tone="neutral">{r.entityType}</Badge>
          <span className="font-mono text-[11px] text-charcoal-400 ltr-isolate" dir="ltr">
            {r.entityId.slice(-8)}
          </span>
        </div>
      ),
    },
    {
      key: 'note',
      header: t('admin:table.auditNote'),
      render: (r) => <span className="text-xs text-charcoal-600">{r.note || '—'}</span>,
    },
    {
      key: 'date',
      header: t('admin:table.timestamp'),
      align: 'right',
      render: (r) => (
        <span className="text-xs text-charcoal-400 ltr-isolate" dir="ltr">
          {formatDateTime(r.createdAt, locale)}
        </span>
      ),
    },
  ];

  const meta = logsQuery.data?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin:auditLogs.title')}
        description={t('admin:auditLogs.subtitle')}
        actions={
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void logsQuery.refetch()}
          >
            {t('common:workspace.refresh')}
          </Button>
        }
      />

      {logsQuery.error && <Alert tone="error">{translateApiError(logsQuery.error, t)}</Alert>}

      <div className="flex flex-wrap gap-2">
        {['all', 'user', 'offer', 'stock', 'order', 'payment'].map((tab) => (
          <Button
            key={tab}
            size="sm"
            variant={entityType === tab ? 'primary' : 'secondary'}
            onClick={() => {
              setEntityType(tab);
              setPage(1);
            }}
          >
            {t(`common:status.${tab}`, { defaultValue: tab })}
          </Button>
        ))}
      </div>

      <DataTable
        columns={columns}
        rows={logsQuery.data?.items ?? []}
        rowKey={(r) => r.id}
        isLoading={logsQuery.isLoading}
        emptyTitle={t('admin:auditLogs.emptyTitle')}
        emptyDescription={t('admin:auditLogs.emptyDesc')}
      />

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-warm-200 pt-4 text-xs text-charcoal-500">
          <span>
            {t('admin:auditLogs.pageSummary', {
              page: meta.page,
              totalPages: meta.totalPages,
              total: meta.total,
            })}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              {t('common:actions.previous')}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              {t('common:actions.next')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
