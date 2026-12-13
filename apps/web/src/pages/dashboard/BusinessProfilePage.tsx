import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Mail, Phone } from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { Select } from '../../components/ui/Select';
import { useAuth } from '../../context/AuthContext';
import { useMarketConfig } from '../../hooks/useMarketConfig';
import { translateApiError } from '../../lib/formatters';
import { authService } from '../../services/auth.service';

export function BusinessProfilePage() {
  const { user, refreshUser } = useAuth();
  const { t, i18n } = useTranslation(['retailer', 'wholesaler', 'common', 'validation']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const { data: market } = useMarketConfig();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [businessName, setBusinessName] = useState(user?.businessProfile.businessName || '');
  const [zoneCode, setZoneCode] = useState(
    user?.businessProfile.zoneCode || market?.serviceZones[0]?.code || ''
  );
  const [city, setCity] = useState(user?.businessProfile.city || '');
  const [address, setAddress] = useState(user?.businessProfile.address || '');
  const [phone, setPhone] = useState(user?.businessProfile.phone || '');
  const [registrationNumber, setRegistrationNumber] = useState(
    user?.businessProfile.registrationNumber || ''
  );

  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const [verifyChannel, setVerifyChannel] = useState<'email' | 'phone' | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [verifyErr, setVerifyErr] = useState<string | null>(null);
  const [verifyLoading, setVerifyLoading] = useState(false);

  if (!user) return null;

  const zoneOptions = (market?.serviceZones ?? []).map((z) => ({
    value: z.code,
    label: resolveLocalizedText(z.name, locale),
  }));

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);
    setSaving(true);
    try {
      const res = await authService.updateBusinessProfile({
        fullName: fullName.trim(),
        businessName: businessName.trim(),
        zoneCode: zoneCode || market?.serviceZones[0]?.code || 'ZONE_CENTRAL',
        city: city.trim(),
        address: address.trim(),
        phone: phone.trim(),
        registrationNumber: registrationNumber.trim() || undefined,
      });
      await refreshUser();
      setProfileSuccess(res.message);
    } catch (err) {
      setProfileError(translateApiError(err, t));
    } finally {
      setSaving(false);
    }
  };

  const handleRequestCode = async (channel: 'email' | 'phone') => {
    setVerifyErr(null);
    setVerifyMsg(null);
    setVerifyLoading(true);
    try {
      const msg = await authService.requestContactVerification(channel);
      setVerifyChannel(channel);
      setVerifyMsg(msg);
    } catch (err) {
      setVerifyErr(translateApiError(err, t));
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleConfirmCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!verifyChannel) return;
    setVerifyErr(null);
    setVerifyMsg(null);
    setVerifyLoading(true);
    try {
      const res = await authService.confirmContactVerification(verifyChannel, verifyCode.trim());
      await refreshUser();
      setVerifyMsg(res.message);
      setVerifyChannel(null);
      setVerifyCode('');
    } catch (err) {
      setVerifyErr(translateApiError(err, t));
    } finally {
      setVerifyLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('retailer:profile.title')}
        description={t('retailer:profile.subtitle')}
        badge={
          <Badge tone={user.businessProfile.isComplete ? 'success' : 'amber'}>
            {user.businessProfile.isComplete
              ? t('retailer:profile.complete')
              : t('retailer:profile.incomplete')}
          </Badge>
        }
      />

      {user.role === 'retailer' && !user.businessProfile.isComplete && (
        <Alert tone="warning" title={t('retailer:profile.retailerIncompleteTitle')}>
          {t('retailer:profile.retailerIncompleteDesc')}
        </Alert>
      )}

      {user.role === 'wholesaler' && user.businessProfile.verificationStatus === 'rejected' && (
        <Alert tone="error" title={t('wholesaler:verification.rejectedTitle')}>
          {user.businessProfile.rejectionReason || t('wholesaler:verification.rejectedFallback')}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card padding="lg" className="lg:col-span-7">
          <h2 className="font-display text-base font-bold text-charcoal">
            {t('retailer:profile.detailsHeading')}
          </h2>
          <p className="mt-1 text-xs text-charcoal-400">
            {t('retailer:profile.roleNote', {
              role: t(`common:roles.${user.role}`, { defaultValue: user.role }),
            })}
          </p>

          {profileError && (
            <Alert tone="error" className="mt-4">
              {profileError}
            </Alert>
          )}
          {profileSuccess && (
            <Alert tone="success" className="mt-4">
              {profileSuccess}
            </Alert>
          )}

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t('retailer:profile.contactName')}
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <Input
                label={
                  user.role === 'wholesaler'
                    ? t('retailer:profile.firmName')
                    : t('retailer:profile.storeName')
                }
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t('retailer:profile.phone')}
                type="tel"
                dir="ltr"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Input
                label={t('retailer:profile.city')}
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {zoneOptions.length > 0 && (
                <Select
                  label={t('retailer:profile.zone')}
                  value={zoneCode || zoneOptions[0].value}
                  onChange={(e) => setZoneCode(e.target.value)}
                  options={zoneOptions}
                />
              )}
              <Input
                label={
                  user.role === 'wholesaler'
                    ? t('retailer:profile.licenseLabel')
                    : t('retailer:profile.shopRegLabel')
                }
                dir="ltr"
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
              />
            </div>

            <Input
              label={
                user.role === 'wholesaler'
                  ? t('retailer:profile.warehouseAddress')
                  : t('retailer:profile.storeAddress')
              }
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t('retailer:profile.addressPlaceholder')}
            />

            <div className="pt-2">
              <Button type="submit" variant="primary" isLoading={saving}>
                {t('retailer:profile.saveBtn')}
              </Button>
            </div>
          </form>
        </Card>

        <Card padding="lg" className="space-y-5 lg:col-span-5">
          <div>
            <h2 className="font-display text-base font-bold text-charcoal">
              {t('retailer:profile.contactHeading')}
            </h2>
            <p className="mt-1 text-xs text-charcoal-400">
              {t('retailer:profile.contactSubtitle')}
            </p>
          </div>

          {verifyErr && <Alert tone="error">{verifyErr}</Alert>}
          {verifyMsg && <Alert tone="success">{verifyMsg}</Alert>}

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-md border border-warm-200 bg-warm-50 p-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-charcoal ltr-isolate" dir="ltr">
                    {user.email}
                  </p>
                  <p className="text-[11px] text-charcoal-400">
                    {t('retailer:profile.businessEmail')}
                  </p>
                </div>
              </div>
              {user.contactVerification?.emailVerified ? (
                <Badge tone="success">
                  <CheckCircle2 className="me-1 h-3 w-3" aria-hidden="true" />
                  {t('common:status.verified')}
                </Badge>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={verifyLoading}
                  onClick={() => void handleRequestCode('email')}
                >
                  {t('retailer:profile.verifyBtn')}
                </Button>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-md border border-warm-200 bg-warm-50 p-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-charcoal ltr-isolate" dir="ltr">
                    {user.businessProfile.phone}
                  </p>
                  <p className="text-[11px] text-charcoal-400">
                    {t('retailer:profile.businessPhone')}
                  </p>
                </div>
              </div>
              {user.contactVerification?.phoneVerified ? (
                <Badge tone="success">
                  <CheckCircle2 className="me-1 h-3 w-3" aria-hidden="true" />
                  {t('common:status.verified')}
                </Badge>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={verifyLoading}
                  onClick={() => void handleRequestCode('phone')}
                >
                  {t('retailer:profile.verifyBtn')}
                </Button>
              )}
            </div>
          </div>

          {verifyChannel && (
            <form
              onSubmit={handleConfirmCode}
              className="space-y-3 border-t border-warm-200 pt-4"
            >
              <Input
                label={t('retailer:profile.codeLabel')}
                dir="ltr"
                required
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                placeholder="123456"
              />
              <Button type="submit" variant="primary" size="sm" isLoading={verifyLoading}>
                {t('retailer:profile.confirmCode')}
              </Button>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
