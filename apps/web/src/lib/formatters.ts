import type { Locale } from '@dukaanlink/shared';
import type { TFunction } from 'i18next';
import { ApiClientError } from '../services/api';

export function formatPKR(
  amount: number | null | undefined,
  locale: Locale = 'en',
  currency = 'PKR'
): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  const formatted = new Intl.NumberFormat(locale === 'ur' ? 'en-PK' : 'en-PK', {
    maximumFractionDigits: 0,
  }).format(amount);
  return `${currency} ${formatted}`;
}

export function formatDate(iso: string | Date, locale: Locale = 'en'): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'ur' ? 'ur-PK' : 'en-PK', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatDateTime(iso: string | Date, locale: Locale = 'en'): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'ur' ? 'ur-PK' : 'en-PK', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function translateApiError(err: unknown, t: TFunction): string {
  if (err instanceof ApiClientError) {
    const key = `validation:apiErrors.${err.code}`;
    const translated = t(key, { defaultValue: '' });
    if (translated && translated !== key) {
      return translated;
    }
    return err.message;
  }
  return t('validation:apiErrors.UNKNOWN_ERROR');
}
