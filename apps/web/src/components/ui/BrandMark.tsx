import { useTranslation } from 'react-i18next';

interface BrandMarkProps {
  /** 'light' renders the logo in solid white for dark backgrounds. */
  variant?: 'default' | 'light';
  showTagline?: boolean;
  /** Icon only (the shopping-bag "D"), for tight spaces such as phone headers. */
  compact?: boolean;
  className?: string;
}

/** The official DukaanLink logo (files in /public/brand). */
export function BrandMark({ variant = 'default', showTagline = false, compact = false, className = '' }: BrandMarkProps) {
  const { t } = useTranslation();
  const isLight = variant === 'light';
  const tone = isLight ? 'brightness-0 invert' : '';

  return (
    <span className={`inline-flex select-none flex-col ${className}`} dir="ltr">
      {compact ? (
        <img
          src="/brand/dukaanlink-mark@2x.png"
          alt="DukaanLink"
          width={40}
          height={32}
          className={`h-8 w-auto ${tone}`}
          draggable={false}
        />
      ) : (
        <img
          src="/brand/dukaanlink-logo@2x.png"
          alt="DukaanLink"
          width={142}
          height={32}
          className={`h-7 w-auto sm:h-8 ${tone}`}
          draggable={false}
        />
      )}
      {showTagline && !compact && (
        <span className={`mt-1.5 text-[11px] ${isLight ? 'text-white/60' : 'text-ink-400'}`}>
          {t('brand.tagline')}
        </span>
      )}
    </span>
  );
}
