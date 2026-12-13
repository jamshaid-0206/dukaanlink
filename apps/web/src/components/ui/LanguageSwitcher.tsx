import { useTranslation } from 'react-i18next';
import type { Locale } from '@dukaanlink/shared';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/api';

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const { isAuthenticated } = useAuth();
  const current: Locale = i18n.language === 'ur' ? 'ur' : 'en';

  const handleChange = async (locale: Locale) => {
    if (locale === current) return;
    await i18n.changeLanguage(locale);
    if (isAuthenticated) {
      try {
        await apiRequest('/users/me/preferences', {
          method: 'PATCH',
          body: JSON.stringify({ preferredLocale: locale }),
        });
      } catch {
        // Non-blocking preference sync
      }
    }
  };

  return (
    <div
      className="inline-flex h-10 items-center text-[12px] font-medium"
      role="group"
      aria-label="Language selector"
    >
      <button
        type="button"
        onClick={() => void handleChange('en')}
        aria-pressed={current === 'en'}
        className={`h-10 px-1.5 transition-colors duration-250 ${
          current === 'en' ? 'text-ink underline decoration-brass decoration-[1.5px] underline-offset-[6px]' : 'text-ink-400 hover:text-ink'
        }`}
      >
        EN
      </button>
      <span className="text-ink-300" aria-hidden="true">
        /
      </span>
      <button
        type="button"
        onClick={() => void handleChange('ur')}
        aria-pressed={current === 'ur'}
        className={`h-10 px-1.5 transition-colors duration-250 ${
          current === 'ur' ? 'text-ink underline decoration-brass decoration-[1.5px] underline-offset-[6px]' : 'text-ink-400 hover:text-ink'
        }`}
      >
        اردو
      </button>
    </div>
  );
}
