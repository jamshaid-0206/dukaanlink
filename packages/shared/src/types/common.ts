export type Locale = 'en' | 'ur';

export interface LocalizedText {
  en: string;
  ur: string;
}

export interface PaginationMeta {
  page?: number;
  limit?: number;
  total?: number;
  marketCode?: string;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  code?: string;
  details?: Record<string, string[]>;
  data?: T;
  meta?: PaginationMeta;
}

export function resolveLocalizedText(text: LocalizedText | string, locale: Locale): string {
  if (typeof text === 'string') return text;
  if (locale === 'ur' && text.ur && text.ur.trim().length > 0) {
    return text.ur;
  }
  return text.en;
}
