import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { AuthShell } from '../../components/layout/AuthShell';
import { Input } from '../../components/ui/Input';
import { translateApiError } from '../../lib/formatters';
import { authService } from '../../services/auth.service';

export function ResetPasswordPage() {
  const { t } = useTranslation(['auth', 'validation']);
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    const errors: Record<string, string> = {};
    if (token.trim().length < 16) errors.token = t('validation:tokenInvalid');
    if (newPassword.length < 8) errors.newPassword = t('validation:passwordMin');
    if (newPassword !== confirmPassword) errors.confirmPassword = t('validation:passwordsMismatch');
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      const msg = await authService.resetPassword(token.trim(), newPassword);
      setSuccessMessage(msg);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setServerError(translateApiError(err, t));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell title={t('auth:reset.title')} subtitle={t('auth:reset.subtitle')}>
      <div className="space-y-5">

        {serverError && <Alert tone="error">{serverError}</Alert>}
        {successMessage && (
          <Alert tone="success" title={t('auth:reset.updatedTitle')}>
            {successMessage}{' '}
            <Link to="/login" className="font-semibold underline">
              {t('auth:reset.signInNow')}
            </Link>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label={t('auth:reset.token')}
            dir="ltr"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            error={fieldErrors.token}
            placeholder={t('auth:reset.tokenPlaceholder')}
          />
          <Input
            label={t('auth:reset.newPassword')}
            type="password"
            dir="ltr"
            required
            hint={t('auth:reset.passwordHint')}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            error={fieldErrors.newPassword}
          />
          <Input
            label={t('auth:reset.confirmPassword')}
            type="password"
            dir="ltr"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={fieldErrors.confirmPassword}
          />
          <Button type="submit" variant="primary" fullWidth isLoading={isSubmitting}>
            {t('auth:reset.submit')}
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}
