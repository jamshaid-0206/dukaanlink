import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { ReceiptText } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatDate, formatPKR, translateApiError } from '../../lib/formatters';
import { wholesalerService } from '../../services/wholesaler.service';

export function WholesalerSubscriptionPage() {
  const { t, i18n } = useTranslation(['wholesaler', 'common', 'validation']);
  const locale = i18n.language === 'ur' ? 'ur' : 'en';

  const subQuery = useQuery({
    queryKey: ['wholesaler', 'subscription'],
    queryFn: wholesalerService.getSubscription,
  });

  const sub = subQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('wholesaler:subscription.title')}
        description={t('wholesaler:subscription.subtitle')}
      />

      {subQuery.error && <Alert tone="error">{translateApiError(subQuery.error, t)}</Alert>}

      {subQuery.isLoading ? (
        <Card padding="lg">
          <div className="h-6 w-48 animate-pulse rounded bg-warm-200" />
        </Card>
      ) : !sub ? (
        <Card padding="lg" className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-warm-100 text-forest">
            <ReceiptText className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-base font-bold text-charcoal">
            {t('wholesaler:subscription.noneTitle')}
          </h2>
          <p className="mx-auto max-w-md text-sm text-charcoal-400">
            {t('wholesaler:subscription.noneBody')}
          </p>
        </Card>
      ) : (
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-charcoal">{sub.planName}</h2>
              <p className="text-xs capitalize text-charcoal-400">
                {t('wholesaler:subscription.billingSuffix', { cycle: sub.billingCycle })}
              </p>
            </div>
            <Badge tone={sub.status === 'active' || sub.status === 'trial' ? 'success' : 'danger'}>
              {t(`common:status.${sub.status}`, { defaultValue: sub.status })}
            </Badge>
          </div>
          <dl className="grid gap-4 border-t border-warm-200 pt-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-charcoal-400">{t('wholesaler:subscription.planFee')}</dt>
              <dd className="mt-1 font-semibold tabular-nums ltr-isolate" dir="ltr">
                {formatPKR(sub.feeAmount, locale, sub.currency)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-charcoal-400">
                {t('wholesaler:subscription.commissionRate')}
              </dt>
              <dd className="mt-1 font-semibold tabular-nums ltr-isolate" dir="ltr">
                {sub.commissionRatePct}%
              </dd>
            </div>
            <div>
              <dt className="text-xs text-charcoal-400">
                {t('wholesaler:subscription.currentPeriod')}
              </dt>
              <dd className="mt-1 text-xs ltr-isolate" dir="ltr">
                {formatDate(sub.currentPeriodStart, locale)} &ndash;{' '}
                {formatDate(sub.currentPeriodEnd, locale)}
              </dd>
            </div>
          </dl>
        </Card>
      )}
    </div>
  );
}
