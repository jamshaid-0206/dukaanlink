import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, Mail, MapPin } from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { useMarketConfig } from '../../hooks/useMarketConfig';
import { ApiClientError } from '../../services/api';
import { contactService, type ContactInquiryPayload } from '../../services/contact.service';

const initialForm: ContactInquiryPayload = {
  fullName: '',
  businessName: '',
  email: '',
  phone: '',
  accountType: 'retailer',
  message: '',
};

export function ContactPage() {
  const { t, i18n } = useTranslation(['public', 'common']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const { data: market, isLoading: marketLoading } = useMarketConfig();

  const [form, setForm] = useState<ContactInquiryPayload>(initialForm);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateClient = (): boolean => {
    const errors: Record<string, string> = {};
    if (form.fullName.trim().length < 2) errors.fullName = 'Enter your full name.';
    if (form.businessName.trim().length < 2) errors.businessName = 'Enter your store or warehouse name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (form.phone.trim().length < 7) errors.phone = 'Enter a valid phone number.';
    if (form.message.trim().length < 10) errors.message = 'Please provide at least 10 characters.';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    if (!validateClient()) return;

    setIsSubmitting(true);
    try {
      const result = await contactService.submit(form);
      setSuccessMessage(result.message);
      setForm(initialForm);
      setFieldErrors({});
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
        if (err.details) {
          const mapped: Record<string, string> = {};
          for (const [key, messages] of Object.entries(err.details)) {
            if (messages[0]) mapped[key] = messages[0];
          }
          setFieldErrors(mapped);
        }
      } else {
        setServerError('Unable to submit your inquiry right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-forest">
              {t('public:contact.eyebrow')}
            </p>
            <h1 className="font-display text-3xl font-extrabold text-charcoal">
              {t('public:contact.title')}
            </h1>
            <p className="text-sm leading-relaxed text-charcoal-500">
              {t('public:contact.subtitle')}
            </p>
          </div>

          <Card padding="md" className="space-y-4">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-charcoal">{t('public:contact.deskMarket')}</p>
                <p className="text-sm text-charcoal-500">
                  {marketLoading
                    ? t('common:market.loadingConfig')
                    : market
                      ? resolveLocalizedText(market.name, locale)
                      : t('common:market.configPlaceholder')}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-charcoal">{t('public:contact.deskEmail')}</p>
                <p className="text-sm text-charcoal-500" dir="ltr">
                  {market?.supportContact.email || 'onboarding@dukaanlink.com'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-charcoal">{t('public:contact.deskHours')}</p>
                <p className="text-sm text-charcoal-500">
                  {market
                    ? resolveLocalizedText(market.supportContact.hours, locale)
                    : 'Mon - Sat, 9:00 AM - 6:00 PM'}
                </p>
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card padding="lg">
            <h2 className="font-display text-lg font-bold text-charcoal">
              {t('public:contact.formTitle')}
            </h2>
            <p className="mt-1 text-xs text-charcoal-400">{t('public:contact.formSub')}</p>

            {serverError && (
              <Alert tone="error" title={t('public:contact.errorTitle')} className="mt-4">
                {serverError}
              </Alert>
            )}
            {successMessage && (
              <Alert tone="success" title={t('public:contact.successTitle')} className="mt-4">
                {successMessage}
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label={t('public:contact.fields.fullName')}
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  error={fieldErrors.fullName}
                />
                <Input
                  label={t('public:contact.fields.businessName')}
                  required
                  value={form.businessName}
                  onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                  error={fieldErrors.businessName}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label={t('public:contact.fields.email')}
                  type="email"
                  dir="ltr"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  error={fieldErrors.email}
                />
                <Input
                  label={t('public:contact.fields.phone')}
                  type="tel"
                  dir="ltr"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  error={fieldErrors.phone}
                />
              </div>

              <Select
                label={t('public:contact.fields.accountType')}
                value={form.accountType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    accountType: e.target.value as ContactInquiryPayload['accountType'],
                  })
                }
                options={[
                  { value: 'retailer', label: t('public:contact.accountTypes.retailer') },
                  { value: 'wholesaler', label: t('public:contact.accountTypes.wholesaler') },
                  { value: 'other', label: t('public:contact.accountTypes.other') },
                ]}
              />

              <Textarea
                label={t('public:contact.fields.message')}
                required
                rows={4}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                error={fieldErrors.message}
              />

              <div className="pt-2">
                <Button type="submit" variant="primary" isLoading={isSubmitting}>
                  {t('public:contact.submit')}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
