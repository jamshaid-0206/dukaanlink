import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { AuthShell, authLinkClass } from '../../components/layout/AuthShell';
import { Select } from '../../components/ui/Select';
import { getDashboardPathForRole, useAuth } from '../../context/AuthContext';
import { useMarketConfig } from '../../hooks/useMarketConfig';
import { translateApiError } from '../../lib/formatters';
import { ApiClientError } from '../../services/api';
import type { RegisterPayload } from '../../types/auth';

export function SupplierRegistrationPage() {
  const { t, i18n } = useTranslation(['auth', 'common', 'validation']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const { data: market } = useMarketConfig();
  const { register } = useAuth();
  const navigate = useNavigate();

  const checklist = t('auth:supplier.checklist', { returnObjects: true }) as string[];

  const [form, setForm] = useState<RegisterPayload>({
    fullName: '',
    email: '',
    password: '',
    role: 'wholesaler',
    businessName: '',
    zoneCode: '',
    city: '',
    address: '',
    phone: '',
    registrationNumber: '',
    preferredLocale: locale,
  });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const zoneOptions = (market?.serviceZones ?? []).map((z) => ({
    value: z.code,
    label: resolveLocalizedText(z.name, locale),
  }));

  const validateClient = (): boolean => {
    const errors: Record<string, string> = {};
    if (form.fullName.trim().length < 2) errors.fullName = t('validation:fullNameRequired');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errors.email = t('validation:emailInvalid');
    }
    if (form.password.length < 8) errors.password = t('validation:passwordMin');
    if (form.password !== confirmPassword) errors.confirmPassword = t('validation:passwordsMismatch');
    if (form.businessName.trim().length < 2) errors.businessName = t('validation:firmNameRequired');
    if (form.city.trim().length < 2) errors.city = t('validation:cityRequired');
    if (form.phone.trim().length < 7) errors.phone = t('validation:phoneInvalid');
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    if (!validateClient()) return;

    setIsSubmitting(true);
    try {
      const { user } = await register({
        ...form,
        role: 'wholesaler',
        zoneCode: form.zoneCode || market?.serviceZones[0]?.code,
        preferredLocale: locale,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        businessName: form.businessName.trim(),
        city: form.city.trim(),
        address: form.address?.trim() || '',
        phone: form.phone.trim(),
        registrationNumber: form.registrationNumber?.trim() || undefined,
      });
      navigate(getDashboardPathForRole(user.role), { replace: true });
    } catch (err) {
      setServerError(translateApiError(err, t));
      if (err instanceof ApiClientError && err.details) {
        const mapped: Record<string, string> = {};
        for (const [key, messages] of Object.entries(err.details)) {
          if (messages[0]) mapped[key] = messages[0];
        }
        setFieldErrors(mapped);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const checklistItems = checklist.map((item, idx) => (
    <li key={item} className="flex items-baseline gap-3 border-b border-line py-2.5 text-[13px] text-ink">
      <span className="text-[11px] tabular-nums text-brass-600" dir="ltr">
        {String(idx + 1).padStart(2, '0')}
      </span>
      <span>{item}</span>
    </li>
  ));

  return (
    <AuthShell
      wide
      title={t('auth:supplier.title')}
      subtitle={t('auth:supplier.subtitle')}
      asideTitle={t('auth:supplier.asideTitle')}
      asideFooter={
        <div>
          <p className="dl-eyebrow mb-3">{t('auth:supplier.checklistTitle')}</p>
          <ol className="border-t border-line">{checklistItems}</ol>
        </div>
      }
      footer={
        <div className="space-y-6">
          <ol className="border-y border-line lg:hidden">{checklistItems}</ol>
          <Link to="/register" className={authLinkClass}>
            {t('auth:supplier.retailerSwitchLink')}
          </Link>
        </div>
      }
    >
      {serverError && (
        <div className="mb-6">
          <Alert tone="error" title={t('auth:supplier.failedTitle')}>
            {serverError}
          </Alert>
        </div>
      )}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label={t('auth:supplier.fields.fullName')}
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  error={fieldErrors.fullName}
                />
                <Input
                  label={t('auth:supplier.fields.email')}
                  type="email"
                  dir="ltr"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  error={fieldErrors.email}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label={t('auth:supplier.fields.firmName')}
                  required
                  value={form.businessName}
                  onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                  error={fieldErrors.businessName}
                />
                <Input
                  label={t('auth:supplier.fields.phone')}
                  type="tel"
                  dir="ltr"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  error={fieldErrors.phone}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label={t('auth:supplier.fields.city')}
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  error={fieldErrors.city}
                />
                <Input
                  label={t('auth:supplier.fields.licenseNumber')}
                  dir="ltr"
                  value={form.registrationNumber || ''}
                  onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                />
              </div>

              {zoneOptions.length > 0 && (
                <Select
                  label={t('auth:supplier.fields.zone')}
                  value={form.zoneCode || zoneOptions[0].value}
                  onChange={(e) => setForm({ ...form, zoneCode: e.target.value })}
                  options={zoneOptions}
                />
              )}

              <Input
                label={t('auth:supplier.fields.address')}
                value={form.address || ''}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label={t('auth:supplier.fields.password')}
                  type="password"
                  dir="ltr"
                  required
                  hint={t('auth:supplier.fields.passwordHint')}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  error={fieldErrors.password}
                />
                <Input
                  label={t('auth:supplier.fields.confirmPassword')}
                  type="password"
                  dir="ltr"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  error={fieldErrors.confirmPassword}
                />
              </div>

              <div className="pt-2">
                <Button type="submit" variant="primary" size="lg" fullWidth isLoading={isSubmitting}>
                  {t('auth:supplier.submit')}
                </Button>
              </div>
            </form>
    </AuthShell>
  );
}