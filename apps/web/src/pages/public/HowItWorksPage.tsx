import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

interface FlowStep {
  title: string;
  body: string;
}

export function HowItWorksPage() {
  const { t } = useTranslation(['public']);
  const retailerSteps = t('public:howItWorks.retailerSteps', { returnObjects: true }) as FlowStep[];
  const wholesalerSteps = t('public:howItWorks.wholesalerSteps', { returnObjects: true }) as FlowStep[];

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-forest">
          {t('public:howItWorks.eyebrow')}
        </p>
        <h1 className="font-display text-3xl font-extrabold text-charcoal sm:text-4xl">
          {t('public:howItWorks.title')}
        </h1>
        <p className="text-base leading-relaxed text-charcoal-500">
          {t('public:howItWorks.subtitle')}
        </p>
      </div>

      <div className="mt-12 grid gap-8 lg:grid-cols-2">
        <Card padding="lg" className="space-y-6">
          <div className="border-b border-warm-200 pb-4">
            <h2 className="font-display text-xl font-bold text-forest">
              {t('public:howItWorks.retailerHeading')}
            </h2>
            <p className="mt-1 text-sm text-charcoal-500">{t('public:howItWorks.retailerSub')}</p>
          </div>
          <ol className="space-y-5">
            {retailerSteps.map((step) => (
              <li key={step.title} className="space-y-1">
                <h3 className="font-display text-sm font-bold text-charcoal">{step.title}</h3>
                <p className="text-sm leading-relaxed text-charcoal-500">{step.body}</p>
              </li>
            ))}
          </ol>
          <Link to="/register" className="inline-block">
            <Button
              variant="primary"
              rightIcon={<ArrowRight className="h-4 w-4 rtl:rotate-180" />}
            >
              {t('public:home.ctaRetailer')}
            </Button>
          </Link>
        </Card>

        <Card padding="lg" className="space-y-6">
          <div className="border-b border-warm-200 pb-4">
            <h2 className="font-display text-xl font-bold text-forest">
              {t('public:howItWorks.wholesalerHeading')}
            </h2>
            <p className="mt-1 text-sm text-charcoal-500">{t('public:howItWorks.wholesalerSub')}</p>
          </div>
          <ol className="space-y-5">
            {wholesalerSteps.map((step) => (
              <li key={step.title} className="space-y-1">
                <h3 className="font-display text-sm font-bold text-charcoal">{step.title}</h3>
                <p className="text-sm leading-relaxed text-charcoal-500">{step.body}</p>
              </li>
            ))}
          </ol>
          <Link to="/supplier-registration" className="inline-block">
            <Button
              variant="secondary"
              rightIcon={<ArrowRight className="h-4 w-4 rtl:rotate-180" />}
            >
              {t('public:home.ctaSupplier')}
            </Button>
          </Link>
        </Card>
      </div>

      <Card padding="lg" className="mt-10 border-forest-200 bg-forest-50/70">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <ShieldCheck className="h-6 w-6 shrink-0 text-forest" aria-hidden="true" />
          <div className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              {t('public:howItWorks.governanceTitle')}
            </h2>
            <p className="text-sm leading-relaxed text-charcoal-600">
              {t('public:howItWorks.governanceBody')}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
