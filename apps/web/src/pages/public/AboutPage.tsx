import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useMarketConfig } from '../../hooks/useMarketConfig';

interface Principle {
  title: string;
  body: string;
}

export function AboutPage() {
  const { t, i18n } = useTranslation(['public', 'common']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const { data: market, isLoading, isError } = useMarketConfig();
  const principles = t('public:about.principles', { returnObjects: true }) as Principle[];

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <p className="text-xs font-semibold uppercase tracking-wider text-forest">
            {t('public:about.eyebrow')}
          </p>
          <h1 className="font-display text-3xl font-extrabold text-charcoal sm:text-4xl">
            {t('public:about.title')}
          </h1>
          <p className="text-base leading-relaxed text-charcoal-500">{t('public:about.p1')}</p>
          <p className="text-base leading-relaxed text-charcoal-500">{t('public:about.p2')}</p>
        </div>

        <div className="lg:col-span-5">
          <Card padding="lg" className="space-y-4 border-[#E5E5E2] bg-[#F6F6F4] text-[#242424]">
            <h2 className="font-display text-lg font-bold text-[#242424]">{t('public:about.marketCardTitle')}</h2>
            <p className="text-xs leading-relaxed text-[#777777]">
              {t('public:about.marketCardNote')}
            </p>

            {isError && (
              <Alert tone="warning">{t('common:market.configUnavailable')}</Alert>
            )}

            <dl className="space-y-3 border-t border-[#E5E5E2] pt-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-[#E5E5E2] pb-2">
                <dt className="text-[#777777]">{t('common:market.activeMarketLabel')}</dt>
                <dd className="font-semibold text-[#242424] text-end">
                  {isLoading
                    ? t('common:market.loadingConfig')
                    : market
                      ? resolveLocalizedText(market.name, locale)
                      : t('common:market.configPlaceholder')}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#E5E5E2] pb-2">
                <dt className="text-[#777777]">{t('common:market.currencyLabel')}</dt>
                <dd className="font-semibold text-[#242424]" dir="ltr">
                  {market ? market.currency.code : 'PKR'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#777777]">{t('common:market.zonesLabel')}</dt>
                <dd className="font-semibold text-[#242424] text-end">
                  {market
                    ? market.serviceZones.map((z) => resolveLocalizedText(z.name, locale)).join(' · ')
                    : t('common:market.configPlaceholder')}
                </dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>

      <div className="mt-14 grid gap-6 md:grid-cols-3">
        {principles.map((item) => (
          <Card key={item.title} padding="lg">
            <h3 className="font-display text-base font-bold text-charcoal">{item.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-charcoal-500">{item.body}</p>
          </Card>
        ))}
      </div>

      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-md border border-warm-300 bg-white p-6">
        <div>
          <h2 className="font-display text-lg font-bold text-charcoal">
            {t('public:about.ctaTitle')}
          </h2>
          <p className="mt-1 text-sm text-charcoal-500">{t('public:about.ctaBody')}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/register">
            <Button variant="primary">{t('public:home.ctaRetailer')}</Button>
          </Link>
          <Link to="/supplier-registration">
            <Button variant="secondary">{t('public:home.ctaSupplier')}</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
