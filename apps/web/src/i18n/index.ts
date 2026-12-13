import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { Locale } from '@dukaanlink/shared';
import enCommon from './locales/en/common.json';
import urCommon from './locales/ur/common.json';
import enPublic from './locales/en/public.json';
import urPublic from './locales/ur/public.json';
import enAuth from './locales/en/auth.json';
import urAuth from './locales/ur/auth.json';
import enRetailer from './locales/en/retailer.json';
import urRetailer from './locales/ur/retailer.json';
import enWholesaler from './locales/en/wholesaler.json';
import urWholesaler from './locales/ur/wholesaler.json';
import enAdmin from './locales/en/admin.json';
import urAdmin from './locales/ur/admin.json';
import enValidation from './locales/en/validation.json';
import urValidation from './locales/ur/validation.json';
import enStorefront from './locales/en/storefront.json';
import urStorefront from './locales/ur/storefront.json';

const LOCALE_STORAGE_KEY = 'dukaanlink_locale';

export const getSavedLocale = (): Locale => {
  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'ur' || saved === 'en') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'en';
};

export const applyDocumentDirection = (locale: Locale): void => {
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === 'ur' ? 'rtl' : 'ltr';
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage errors
  }
};

const initialLocale = getSavedLocale();
applyDocumentDirection(initialLocale);

void i18n.use(initReactI18next).init({
  resources: {
    en: {
      common: enCommon,
      public: enPublic,
      auth: enAuth,
      retailer: enRetailer,
      wholesaler: enWholesaler,
      admin: enAdmin,
      validation: enValidation,
      storefront: enStorefront,
    },
    ur: {
      common: urCommon,
      public: urPublic,
      auth: urAuth,
      retailer: urRetailer,
      wholesaler: urWholesaler,
      admin: urAdmin,
      validation: urValidation,
      storefront: urStorefront,
    },
  },
  lng: initialLocale,
  fallbackLng: 'en',
  defaultNS: 'common',
  ns: ['common', 'public', 'auth', 'retailer', 'wholesaler', 'admin', 'validation', 'storefront'],
  interpolation: {
    escapeValue: false,
  },
});

i18n.on('languageChanged', (lng) => {
  applyDocumentDirection(lng === 'ur' ? 'ur' : 'en');
});

export default i18n;
