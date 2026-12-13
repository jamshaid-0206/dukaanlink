import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import type { ProductCatalogueItem } from '../../services/marketplace.service';
import { Button } from '../ui/Button';
import { PriceDisplay } from './CommercePrimitives';

/** Packshots used only to fill the arch when the live catalogue has few photographed products. */
const STUDIO_FILL = [
  '/images/pack-rice.jpg',
  '/images/pack-oil.jpg',
  '/images/pack-carton.jpg',
  '/images/pack-tea.jpg',
  '/images/pack-spices.jpg',
  '/images/pack-flour.jpg',
];

interface Tile {
  key: string;
  src: string;
  href: string;
  name?: string;
  price?: number | null;
}

/**
 * Column recipe for the arch (desktop): number of tiles + vertical offset.
 * Outer columns are taller and start lower, centre columns are single tiles near the top,
 * so the headline sits inside the "dip" — a gentle arch of products.
 */
// Offsets are % of the column width, so the arch keeps its shape at every desktop width.
// Outer columns span both grid rows; the headline fills row 2 under the centre columns.
const COLUMNS: Array<{ count: 1 | 2; offset: string }> = [
  { count: 2, offset: 'col-start-1 row-span-2 mt-[100%]' },
  { count: 2, offset: 'col-start-2 row-span-2 mt-[42%]' },
  { count: 1, offset: 'col-start-3 mt-[12%]' },
  { count: 1, offset: 'col-start-4 mt-0' },
  { count: 1, offset: 'col-start-5 mt-[8%]' },
  { count: 1, offset: 'col-start-6 mt-0' },
  { count: 1, offset: 'col-start-7 mt-[12%]' },
  { count: 2, offset: 'col-start-8 row-span-2 mt-[42%]' },
  { count: 2, offset: 'col-start-9 row-span-2 mt-[100%]' },
];

function ArchTile({ tile, delay, locale }: { tile: Tile; delay: number; locale: Locale }) {
  void locale;
  return (
    <Link
      to={tile.href}
      aria-label={tile.name}
      tabIndex={tile.name ? 0 : -1}
      className="group/tile relative block aspect-[4/5] animate-fade-up rounded-lg bg-canvas p-3 shadow-[inset_0_0_0_1px_rgba(36,36,36,0.04)] transition-[transform,box-shadow,background-color] duration-450 ease-editorial hover:-translate-y-1.5 hover:bg-[#F1F1EE] hover:shadow-lift focus-visible:-translate-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/25 motion-reduce:hover:translate-y-0"
      style={{ animationDelay: `${delay}ms`, animationDuration: '800ms' }}
    >
      <span className="block h-full w-full overflow-hidden rounded-md">
        <img
          src={tile.src}
          alt=""
          loading="eager"
          decoding="async"
          className="h-full w-full object-cover mix-blend-multiply transition-transform duration-700 ease-editorial group-hover/tile:scale-[1.07] motion-reduce:group-hover/tile:scale-100"
        />
      </span>
      {tile.name && (
        <span className="pointer-events-none absolute inset-x-2 bottom-2 hidden translate-y-1 rounded bg-white/95 px-2.5 py-2 opacity-0 shadow-subtle backdrop-blur transition-[opacity,transform] duration-350 ease-editorial group-hover/tile:translate-y-0 group-hover/tile:opacity-100 group-focus-visible/tile:translate-y-0 group-focus-visible/tile:opacity-100 [@media(hover:hover)]:block">
          <span className="block truncate text-[11.5px] leading-tight text-ink">{tile.name}</span>
          {tile.price != null && <PriceDisplay amount={tile.price} size="sm" className="mt-0.5" />}
        </span>
      )}
    </Link>
  );
}

export function ProductArchHero({
  products,
  catalogueBase,
  detailBasePath,
  showRegister,
}: {
  products: ProductCatalogueItem[];
  catalogueBase: string;
  detailBasePath: string;
  showRegister: boolean;
}) {
  const { t, i18n } = useTranslation(['storefront', 'common']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';

  // Live photographed products first, then studio packshots to complete the arch.
  const live: Tile[] = products
    .filter((p) => p.imageUrl)
    .map((p) => ({
      key: p.id,
      src: p.imageUrl as string,
      href: `${detailBasePath}/${p.id}`,
      name: resolveLocalizedText(p.name, locale),
      price: p.offerSummary.lowestPrice,
    }));
  const needed = COLUMNS.reduce((s, c) => s + c.count, 0);
  const tiles: Tile[] = [...live];
  for (let i = 0; tiles.length < needed; i += 1) {
    tiles.push({ key: `fill-${i}`, src: STUDIO_FILL[i % STUDIO_FILL.length], href: catalogueBase });
  }

  // Distribute tiles into columns.
  let cursor = 0;
  const columns = COLUMNS.map((col) => {
    const slice = tiles.slice(cursor, cursor + col.count);
    cursor += col.count;
    return { ...col, tiles: slice };
  });

  // Mobile: a compact two-row arch of 8 tiles.
  const mobileTiles = tiles.slice(0, 8);

  const copy = (
    <>
      <h1
        className="animate-fade-up font-display text-[38px] font-medium leading-[1.06] tracking-[-0.04em] text-ink sm:text-[52px] lg:text-[46px] xl:text-[58px] 2xl:text-[64px]"
        style={{ animationDelay: '380ms' }}
      >
        {t('storefront:home.heroLineA')}
        <br />
        <span className="text-brass">{t('storefront:home.heroAccent')}</span> {t('storefront:home.heroLineB')}
      </h1>
      <p
        className="mx-auto mt-4 max-w-md animate-fade-up text-[15px] text-ink-400 sm:text-base"
        style={{ animationDelay: '480ms' }}
      >
        {t('storefront:home.heroSub')}
      </p>
      <div
        className="mt-7 flex animate-fade-up flex-wrap items-center justify-center gap-3"
        style={{ animationDelay: '560ms' }}
      >
        <Link to={catalogueBase}>
          <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4 rtl:rotate-180" strokeWidth={1.5} />}>
            {t('storefront:home.ctaBrowse')}
          </Button>
        </Link>
        {showRegister && (
          <Link to="/register">
            <Button size="lg" variant="secondary">
              {t('storefront:home.ctaOpen')}
            </Button>
          </Link>
        )}
      </div>
    </>
  );

  return (
    <section className="relative overflow-hidden">
      <div className="dl-container pb-16 pt-8 sm:pt-12 lg:pb-20 lg:pt-12">
        {/* Desktop arch: outer columns span both rows, headline fills row 2 under the centre */}
        <div className="hidden grid-cols-9 grid-rows-[auto_1fr] items-start gap-x-4 lg:grid xl:gap-x-5">
          {columns.map((col, ci) => (
            <div key={ci} className={`row-start-1 flex flex-col gap-4 xl:gap-5 ${col.offset}`}>
              {col.tiles.map((tile, ti) => (
                <ArchTile
                  key={tile.key}
                  tile={tile}
                  locale={locale}
                  // Ripple outward from the centre column.
                  delay={Math.abs(ci - 4) * 90 + ti * 120 + 80}
                />
              ))}
            </div>
          ))}
          <div className="col-span-5 col-start-3 row-start-2 self-start pt-10 text-center xl:pt-12">{copy}</div>
        </div>

        {/* Mobile / tablet arch */}
        <div className="grid grid-cols-4 items-start gap-2.5 sm:gap-4 lg:hidden">
          {mobileTiles.map((tile, i) => (
            <div key={tile.key} className={i % 4 === 0 || i % 4 === 3 ? 'mt-8 sm:mt-12' : ''}>
              <ArchTile tile={tile} locale={locale} delay={i * 70 + 60} />
            </div>
          ))}
        </div>
        <div className="mx-auto mt-10 max-w-2xl text-center lg:hidden">{copy}</div>
      </div>
    </section>
  );
}