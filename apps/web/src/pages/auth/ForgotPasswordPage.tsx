import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { AuthShell } from '../../components/layout/AuthShell';
import { Input } from '../../components/ui/Input';
import { translateApiError } from '../../lib/formatters';
import { authService } from '../../services/auth.service';

export function ForgotPasswordPage() {
  const { t } = useTranslation(['auth', 'validation']);
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFieldError(t('validation:emailInvalid'));
      return;
    }
    setFieldError(undefined);

    setIsSubmitting(true);
    try {
      const msg = await authService.forgotPassword(email.trim());
      setSuccessMessage(msg);
      setEmail('');
    } catch (err) {
      setServerError(translateApiError(err, t));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell title={t('auth:forgot.title')} subtitle={t('auth:forgot.subtitle')}>
      <div className="space-y-5">

        {serverError && <Alert tone="error">{serverError}</Alert>}
        {successMessage && (
          <Alert tone="success" title={t('auth:forgot.receivedTitle')}>
            {successMessage}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label={t('auth:forgot.email')}
            type="email"
            dir="ltr"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldError}
            placeholder="owner@store.com"
          />
          <Button type="submit" variant="primary" fullWidth isLoading={isSubmitting}>
            {t('auth:forgot.submit')}
          </Button>
        </form>

        <div className="flex items-center justify-between border-t border-line pt-5 text-[13px]">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-ink underline decoration-line underline-offset-[5px] hover:decoration-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
            {t('auth:forgot.backToLogin')}
          </Link>
          <Link to="/reset-password" className="text-ink-400 hover:text-ink">
            {t('auth:forgot.haveToken')}
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
