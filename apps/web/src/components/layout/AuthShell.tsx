import type { ReactNode } from 'react';

// Note: the aside is decorative (studio packshots), so images carry empty alt text.

const DEFAULT_TILES = [
  '/images/pack-rice.jpg',
  '/images/pack-oil.jpg',
  '/images/pack-carton.jpg',
  '/images/pack-tea.jpg',
  '/images/pack-spices.jpg',
  '/images/pack-flour.jpg',
];

/**
 * Shared frame for every sign-in / sign-up page so they read as one family with the
 * storefront hero: form on one side, a small arch of product tiles on the other.
 */
export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
  asideTitle,
  asideFooter,
  wide = false,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  asideTitle?: string;
  asideFooter?: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="bg-white">
      <div className="dl-container grid min-h-[calc(100vh-7rem)] items-stretch gap-10 py-10 sm:py-14 lg:grid-cols-12 lg:gap-14">
        <div className={`flex flex-col justify-center ${wide ? 'lg:col-span-7' : 'lg:col-span-6'}`}>
          <div className={`mx-auto w-full ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
            <div className="animate-fade-up">
              {eyebrow && <p className="dl-eyebrow mb-4">{eyebrow}</p>}
              <h1 className="font-display text-[32px] font-light leading-[1.08] tracking-[-0.035em] text-ink sm:text-[40px]">
                {title}
              </h1>
              {subtitle && <p className="mt-3 text-[15px] text-ink-400">{subtitle}</p>}
            </div>
            <div className="mt-8 animate-fade-up" style={{ animationDelay: '120ms' }}>
              {children}
            </div>
            {footer && (
              <div
                className="mt-8 animate-fade-up border-t border-line pt-6 text-[13px] text-ink-400"
                style={{ animationDelay: '200ms' }}
              >
                {footer}
              </div>
            )}
          </div>
        </div>

        <aside
          className={`relative hidden overflow-hidden rounded-lg bg-canvas p-10 lg:flex lg:flex-col lg:justify-between xl:p-12 ${
            wide ? 'lg:col-span-5' : 'lg:col-span-6'
          }`}
        >
          <div className="grid grid-cols-3 items-start gap-4">
            {DEFAULT_TILES.map((src, i) => (
              <div
                key={src}
                className={`group aspect-[4/5] animate-fade-up rounded-md bg-white p-2.5 shadow-subtle transition-[transform,box-shadow] duration-450 ease-editorial hover:-translate-y-1.5 hover:shadow-lift ${
                  i % 3 === 1 ? '' : 'mt-[18%]'
                }`}
                style={{ animationDelay: `${150 + i * 80}ms` }}
              >
                <div className="h-full w-full overflow-hidden rounded">
                  <img
                    src={src}
                    alt=""
                    className="h-full w-full object-cover mix-blend-multiply transition-transform duration-700 ease-editorial group-hover:scale-[1.07]"
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-10">
            {asideTitle && (
              <p className="max-w-sm font-display text-[26px] font-light leading-[1.15] tracking-[-0.03em] text-ink">
                {asideTitle}
              </p>
            )}
            {asideFooter && <div className="mt-6 border-t border-line pt-5 text-[13px] text-ink-400">{asideFooter}</div>}
          </div>
        </aside>
      </div>
    </div>
  );
}

/** Underlined text link used in auth footers. */
export const authLinkClass =
  'font-medium text-ink underline decoration-line underline-offset-[5px] transition-colors hover:decoration-ink';
