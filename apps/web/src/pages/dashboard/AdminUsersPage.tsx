import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { ConfirmDialog } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/Toast';
import { translateApiError } from '../../lib/formatters';
import { adminService } from '../../services/admin.service';
import type { User } from '../../types/auth';

interface AdminUsersPageProps {
  role: 'retailer' | 'wholesaler';
}

export function AdminUsersPage({ role }: AdminUsersPageProps) {
  const { t } = useTranslation(['admin', 'common', 'validation']);
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pendingAction, setPendingAction] = useState<{ user: User; nextActive: boolean } | null>(
    null
  );
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const section = role === 'retailer' ? 'retailers' : 'wholesalers';

  const usersQuery = useQuery({
    queryKey: ['admin', 'users', role, search, page],
    queryFn: () => adminService.listUsers({ role, search: search.trim() || undefined, page }),
  });

  const statusMutation = useMutation({
    mutationFn: (vars: { id: string; isActive: boolean; reason: string }) =>
      adminService.updateUserStatus(vars.id, vars.isActive, vars.reason),
    onSuccess: (res) => {
      setFeedback({ type: 'success', text: res.message });
      notify(res.message, 'success');
      setPendingAction(null);
      setReason('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (err) => {
      const msg = translateApiError(err, t);
      setFeedback({ type: 'error', text: msg });
      notify(msg, 'error');
    },
  });

  const columns: TableColumn<User>[] = [
    {
      key: 'business',
      header: t(`admin:${section}.storeCol`),
      render: (u) => (
        <div>
          <p className="font-semibold text-charcoal">{u.businessProfile.businessName}</p>
          <p className="text-xs text-charcoal-400">
            {u.fullName} &middot;{' '}
            <span className="ltr-isolate" dir="ltr">
              {u.email}
            </span>
          </p>
        </div>
      ),
    },
    {
      key: 'location',
      header: t('admin:table.location'),
      render: (u) => (
        <span className="text-xs text-charcoal-600">
          {u.businessProfile.city}
          {u.businessProfile.zoneCode ? ` (${u.businessProfile.zoneCode})` : ''}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('admin:table.accountStatus'),
      render: (u) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={u.isActive ? 'success' : 'danger'}>
            {u.isActive ? t('common:status.active') : t('common:status.suspended')}
          </Badge>
          {role === 'wholesaler' && (
            <Badge
              tone={
                u.businessProfile.verificationStatus === 'verified'
                  ? 'forest'
                  : u.businessProfile.verificationStatus === 'rejected'
                    ? 'danger'
                    : 'amber'
              }
            >
              {t(`common:status.${u.businessProfile.verificationStatus}`, {
                defaultValue: u.businessProfile.verificationStatus,
              })}
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: 'action',
      header: t('admin:table.control'),
      align: 'right',
      render: (u) => (
        <Button
          size="sm"
          variant={u.isActive ? 'secondary' : 'primary'}
          onClick={() => {
            setPendingAction({ user: u, nextActive: !u.isActive });
            setReason('');
          }}
        >
          {u.isActive ? t('admin:users.suspend') : t('admin:users.reactivate')}
        </Button>
      ),
    },
  ];

  const meta = usersQuery.data?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t(`admin:${section}.title`)}
        description={t(`admin:${section}.subtitle`)}
      />

      {feedback && <Alert tone={feedback.type}>{feedback.text}</Alert>}

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        onConfirm={() => {
          if (!pendingAction) return;
          statusMutation.mutate({
            id: pendingAction.user.id,
            isActive: pendingAction.nextActive,
            reason: reason.trim() || 'Super Admin action',
          });
        }}
        title={
          pendingAction
            ? pendingAction.nextActive
              ? t('admin:users.confirmReactivation', {
                  name: pendingAction.user.businessProfile.businessName,
                })
              : t('admin:users.confirmSuspension', {
                  name: pendingAction.user.businessProfile.businessName,
                })
            : ''
        }
        description={
          pendingAction?.nextActive
            ? t('admin:users.reactivateDesc')
            : t('admin:users.suspendDesc')
        }
        confirmLabel={t('admin:users.confirm')}
        cancelLabel={t('common:actions.cancel')}
        destructive={!pendingAction?.nextActive}
        isLoading={statusMutation.isPending}
      >
        <Input
          label={t('admin:users.auditReason')}
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t('admin:users.auditReasonPlaceholder')}
        />
      </ConfirmDialog>

      <div className="rounded-lg border border-warm-200 bg-white p-3 shadow-subtle">
        <div className="relative">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-300"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t(`admin:${section}.searchPlaceholder`)}
            className="w-full rounded-md border border-warm-200 bg-warm-50 py-2 pe-3 ps-9 text-sm text-charcoal placeholder:text-charcoal-300 focus:border-forest focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/15"
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={usersQuery.data?.items ?? []}
        rowKey={(u) => u.id}
        isLoading={usersQuery.isLoading}
        emptyTitle={t(`admin:${section}.emptyTitle`)}
        emptyDescription={t('admin:users.emptyDesc')}
      />

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-warm-200 pt-4 text-xs text-charcoal-500">
          <span>
            {t('admin:users.pageSummary', {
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
