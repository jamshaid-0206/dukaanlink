import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { translateApiError } from '../../lib/formatters';
import { adminService } from '../../services/admin.service';

export function AdminMarketConfigPage() {
  const { t } = useTranslation(['admin', 'common', 'validation']);

  const configQuery = useQuery({
    queryKey: ['admin', 'market-config'],
    queryFn: adminService.getMarketConfig,
  });

  const market = configQuery.data?.market;
  const gateway = configQuery.data?.gatewayReadiness;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin:market.title')}
        description={t('admin:market.subtitle')}
        badge={
          gateway && (
            <Badge tone={gateway.isLive ? 'success' : 'amber'}>
              <span className="ltr-isolate" dir="ltr">
                {gateway.integrationStatus}
              </span>
            </Badge>
          )
        }
      />

      {configQuery.error && <Alert tone="error">{translateApiError(configQuery.error, t)}</Alert>}

      {market && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card padding="lg" className="space-y-4">
            <h2 className="font-display text-base font-bold text-charcoal">
              {t('admin:market.identityHeading')}
            </h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between border-b border-warm-200 pb-2">
                <dt className="text-charcoal-400">{t('admin:market.marketCode')}</dt>
                <dd className="font-mono font-semibold text-forest ltr-isolate" dir="ltr">
                  {market.marketCode}
                </dd>
              </div>
              <div className="flex justify-between border-b border-warm-200 pb-2">
                <dt className="text-charcoal-400">{t('admin:market.nameEn')}</dt>
                <dd className="font-medium ltr-isolate" dir="ltr">
                  {market.name.en}
                </dd>
              </div>
              <div className="flex justify-between border-b border-warm-200 pb-2">
                <dt className="text-charcoal-400">{t('admin:market.nameUr')}</dt>
                <dd className="font-medium" dir="rtl">
                  {market.name.ur}
                </dd>
              </div>
              <div className="flex justify-between border-b border-warm-200 pb-2">
                <dt className="text-charcoal-400">{t('admin:market.currencyTz')}</dt>
                <dd className="ltr-isolate" dir="ltr">
                  {market.currency.code} &middot; {market.timezone}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-charcoal-400">{t('admin:market.supportedLocales')}</dt>
                <dd className="ltr-isolate" dir="ltr">
                  {market.supportedLocales.join(', ')}
                </dd>
              </div>
            </dl>
          </Card>

          <Card padding="lg" className="space-y-4">
            <h2 className="font-display text-base font-bold text-charcoal">
              {t('admin:market.zonesHeading', { count: market.serviceZones.length })}
            </h2>
            <ul className="space-y-2.5 text-sm">
              {market.serviceZones.map((z) => (
                <li
                  key={z.code}
                  className="flex items-center justify-between rounded-md border border-warm-200 bg-warm-50 px-3 py-2"
                >
                  <div>
                    <p className="font-medium text-charcoal">{z.name.en}</p>
                    <p className="text-xs text-charcoal-400" dir="rtl">
                      {z.name.ur}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-forest ltr-isolate" dir="ltr">
                    {z.code}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-charcoal-400">{t('admin:market.configHint')}</p>
          </Card>
        </div>
      )}
    </div>
  );
}
