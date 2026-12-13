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

export function RegisterPage() {
  const { t, i18n } = useTranslation(['auth', 'common', 'validation']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const { data: market } = useMarketConfig();
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState<RegisterPayload>({
    fullName: '',
    email: '',
    password: '',
    role: 'retailer',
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
    if (form.businessName.trim().length < 2) errors.businessName = t('validation:storeNameRequired');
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
        role: 'retailer',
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

  return (
    <AuthShell
      wide
      title={t('auth:register.title')}
      subtitle={t('auth:register.subtitle')}
      asideTitle={t('auth:register.asideTitle')}

      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/login" className={authLinkClass}>
            {t('auth:register.signInLink')}
          </Link>
          <Link to="/supplier-registration" className={authLinkClass}>
            {t('auth:register.supplierSwitchLink')}
          </Link>
        </div>
      }
    >
      {serverError && (
        <div className="mb-6">
          <Alert tone="error" title={t('auth:register.failedTitle')}>
            {serverError}
          </Alert>
        </div>
      )}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label={t('auth:register.fields.fullName')}
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  error={fieldErrors.fullName}
                />
                <Input
                  label={t('auth:register.fields.email')}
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
                  label={t('auth:register.fields.storeName')}
                  required
                  value={form.businessName}
                  onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                  error={fieldErrors.businessName}
                />
                <Input
                  label={t('auth:register.fields.phone')}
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
                  label={t('auth:register.fields.city')}
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  error={fieldErrors.city}
                />
                {zoneOptions.length > 0 ? (
                  <Select
                    label={t('auth:register.fields.zone')}
                    value={form.zoneCode || zoneOptions[0].value}
                    onChange={(e) => setForm({ ...form, zoneCode: e.target.value })}
                    options={zoneOptions}
                  />
                ) : (
                  <Input
                    label={t('auth:register.fields.registrationNumber')}
                    value={form.registrationNumber || ''}
                    onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                  />
                )}
              </div>

              <Input
                label={t('auth:register.fields.address')}
                value={form.address || ''}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label={t('auth:register.fields.password')}
                  type="password"
                  dir="ltr"
                  required
                  hint={t('auth:register.fields.passwordHint')}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  error={fieldErrors.password}
                />
                <Input
                  label={t('auth:register.fields.confirmPassword')}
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
                  {t('auth:register.submit')}
                </Button>
              </div>
            </form>
    </AuthShell>
  );
}