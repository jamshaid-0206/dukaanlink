import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Bell, CheckCheck } from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { retailerService } from '../../services/retailer.service';
import { ApiClientError } from '../../services/api';

export function RetailerNotificationsPage() {
  const { t, i18n } = useTranslation(['retailer']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const queryClient = useQueryClient();

  const notifQuery = useQuery({
    queryKey: ['retailer', 'notifications'],
    queryFn: retailerService.getNotifications,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => retailerService.markNotificationRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['retailer', 'notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['retailer', 'overview'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: retailerService.markAllNotificationsRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['retailer', 'notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['retailer', 'overview'] });
    },
  });

  const items = notifQuery.data?.items ?? [];
  const unreadCount = notifQuery.data?.unreadCount ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('retailer:notifications.title')}
        description={t('retailer:notifications.subtitle')}
        badge={unreadCount > 0 ? <Badge tone="amber">{unreadCount} unread</Badge> : undefined}
        actions={
          unreadCount > 0 ? (
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
              isLoading={markAllMutation.isPending}
              onClick={() => markAllMutation.mutate()}
            >
              {t('retailer:notifications.markAllRead')}
            </Button>
          ) : undefined
        }
      />

      {notifQuery.error && (
        <Alert tone="error">
          {notifQuery.error instanceof ApiClientError
            ? notifQuery.error.message
            : 'Unable to load notifications.'}
        </Alert>
      )}

      {notifQuery.isLoading ? (
        <Card padding="lg">
          <div className="h-6 w-48 animate-pulse rounded bg-warm-200" />
        </Card>
      ) : items.length === 0 ? (
        <Card padding="lg" className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-warm-100 text-forest">
            <Bell className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-base font-bold text-charcoal">
            {t('retailer:notifications.emptyTitle')}
          </h2>
          <p className="mx-auto max-w-md text-sm text-charcoal-400">
            {t('retailer:notifications.emptyDesc')}
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card
              key={n.id}
              padding="md"
              className={n.isRead ? 'bg-white' : 'border-forest-200 bg-forest-50/40'}
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-sm text-charcoal">
                      {resolveLocalizedText(n.title, locale)}
                    </p>
                    {!n.isRead && <Badge tone="amber">New</Badge>}
                  </div>
                  <p className="text-xs leading-relaxed text-charcoal-500">
                    {resolveLocalizedText(n.body, locale)}
                  </p>
                  <p className="text-[11px] text-charcoal-400" dir="ltr">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {n.entityType === 'order' && n.entityId && (
                    <Link to={`/retailer/orders/${n.entityId}`}>
                      <Button size="sm" variant="secondary">
                        View Order
                      </Button>
                    </Link>
                  )}
                  {!n.isRead && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={markReadMutation.isPending}
                      onClick={() => markReadMutation.mutate(n.id)}
                    >
                      {t('retailer:notifications.markRead')}
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
