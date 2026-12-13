import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { AuthShell, authLinkClass } from '../../components/layout/AuthShell';
import { getDashboardPathForRole, useAuth } from '../../context/AuthContext';
import { translateApiError } from '../../lib/formatters';

export function LoginPage() {
  const { t } = useTranslation(['auth', 'common', 'validation']);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const errors: { email?: string; password?: string } = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = t('validation:emailInvalid');
    }
    if (password.length < 8) {
      errors.password = t('validation:passwordMin');
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      const user = await login({ email: email.trim(), password });
      const target = from && from.startsWith('/') ? from : getDashboardPathForRole(user.role);
      navigate(target, { replace: true });
    } catch (err) {
      setServerError(translateApiError(err, t));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      title={t('auth:login.title')}
      subtitle={t('auth:login.subtitle')}
      asideTitle={t('auth:login.asideTitle')}
      asideFooter={
        <span className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brass-600" strokeWidth={1.5} aria-hidden="true" />
          <span>{t('auth:login.securityTitle')}</span>
        </span>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{t('auth:login.newAccountPrompt')}</span>
          <span className="flex items-center gap-5">
            <Link to="/register" className={authLinkClass}>
              {t('auth:login.registerRetailer')}
            </Link>
            <Link to="/supplier-registration" className={authLinkClass}>
              {t('auth:login.applySupplier')}
            </Link>
          </span>
        </div>
      }
    >
      {serverError && (
        <div className="mb-6">
          <Alert tone="error" title={t('auth:login.failedTitle')}>
            {serverError}
          </Alert>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <Input
          label={t('auth:login.email')}
          type="email"
          dir="ltr"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          placeholder="owner@kiryana.com"
        />

        <div className="space-y-2">
          <Input
            label={t('auth:login.password')}
            type="password"
            dir="ltr"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
          />
          <div className="text-end">
            <Link to="/forgot-password" className="text-[12px] text-ink-400 transition-colors hover:text-ink">
              {t('auth:login.forgotPassword')}
            </Link>
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          isLoading={isSubmitting}
          rightIcon={<ArrowRight className="h-4 w-4 rtl:rotate-180" strokeWidth={1.5} />}
        >
          {t('auth:login.submit')}
        </Button>
      </form>
    </AuthShell>
  );
}