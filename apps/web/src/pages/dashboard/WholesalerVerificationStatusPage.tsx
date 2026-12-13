import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Clock, ShieldCheck, XCircle } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';

export function WholesalerVerificationStatusPage() {
  const { t } = useTranslation(['wholesaler', 'common']);
  const { user } = useAuth();
  if (!user) return null;

  const status = user.businessProfile.verificationStatus;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('wholesaler:verification.title')}
        description={t('wholesaler:verification.subtitle')}
        badge={
          <Badge
            tone={
              status === 'verified' ? 'success' : status === 'rejected' ? 'danger' : 'amber'
            }
          >
            {t(`common:status.${status}`, { defaultValue: status })}
          </Badge>
        }
      />

      {status === 'pending' && (
        <Alert tone="warning" title={t('wholesaler:verification.pendingTitle')}>
          {t('wholesaler:verification.pendingBody')}
        </Alert>
      )}
      {status === 'rejected' && (
        <Alert tone="error" title={t('wholesaler:verification.rejectedTitle')}>
          {user.businessProfile.rejectionReason || t('wholesaler:verification.rejectedFallback')}
        </Alert>
      )}
      {status === 'verified' && (
        <Alert tone="success" title={t('wholesaler:verification.verifiedTitle')}>
          {t('wholesaler:verification.verifiedBody')}
        </Alert>
      )}

      <Card padding="lg" className="space-y-4">
        <h2 className="font-display text-base font-bold text-charcoal">
          {t('wholesaler:verification.checklistTitle')}
        </h2>
        <ul className="space-y-3 text-sm">
          <li className="flex items-center justify-between border-b border-warm-200 pb-3">
            <span className="flex items-center gap-2.5">
              {user.businessProfile.isComplete ? (
                <CheckCircle2 className="h-4 w-4 text-forest" />
              ) : (
                <Clock className="h-4 w-4 text-amber-600" />
              )}
              {t('wholesaler:verification.profileItem')}
            </span>
            <Badge tone={user.businessProfile.isComplete ? 'success' : 'amber'}>
              {user.businessProfile.isComplete
                ? t('common:status.complete')
                : t('common:status.incomplete')}
            </Badge>
          </li>
          <li className="flex items-center justify-between border-b border-warm-200 pb-3">
            <span className="flex items-center gap-2.5">
              {status === 'verified' ? (
                <ShieldCheck className="h-4 w-4 text-forest" />
              ) : status === 'rejected' ? (
                <XCircle className="h-4 w-4 text-danger" />
              ) : (
                <Clock className="h-4 w-4 text-amber-600" />
              )}
              {t('wholesaler:verification.adminApprovalItem')}
            </span>
            <Badge
              tone={status === 'verified' ? 'success' : status === 'rejected' ? 'danger' : 'amber'}
            >
              {t(`common:status.${status}`, { defaultValue: status })}
            </Badge>
          </li>
        </ul>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/wholesaler/profile">
            <Button variant="secondary" size="sm">
              {t('wholesaler:verification.updateProfile')}
            </Button>
          </Link>
          {status === 'verified' && (
            <Link to="/wholesaler/products/new">
              <Button variant="primary" size="sm">
                {t('wholesaler:overview.addProduct')}
              </Button>
            </Link>
          )}
        </div>
      </Card>
    </div>
  );
}
