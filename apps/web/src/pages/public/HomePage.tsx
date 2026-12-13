import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { ProductArchHero } from '../../components/marketplace/ProductArchHero';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { ProductGrid, ProductGridSkeleton } from '../../components/marketplace/ProductGrid';
import { VerifiedMark } from '../../components/marketplace/CommercePrimitives';
import { Reveal, staggerDelay } from '../../components/motion/Reveal';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { queryKeys } from '../../lib/queryKeys';
import { marketplaceService } from '../../services/marketplace.service';

export function SectionHeading({
  eyebrow,
  title,
  sub,
  linkTo,
  linkLabel,
}: {
  eyebrow?: string;
  title: string;
  sub?: string;
  linkTo?: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-xl">
        {eyebrow && <p className="dl-eyebrow mb-3">{eyebrow}</p>}
        <h2 className="dl-section-title">{title}</h2>
        {sub && <p className="mt-2 text-[14px] leading-relaxed text-ink-400">{sub}</p>}
      </div>
      {linkTo && linkLabel && (
        <Link
          to={linkTo}
          className="group inline-flex shrink-0 items-center gap-1.5 text-[13px] text-ink underline decoration-line underline-offset-[6px] transition-colors hover:decoration-ink"
        >
          {linkLabel}
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform duration-350 ease-editorial group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
            strokeWidth={1.5}
          />
        </Link>
      )}
    </div>
  );
}

export function HomePage() {
  const { t, i18n } = useTranslation(['storefront', 'public', 'common']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const { isAuthenticated, user } = useAuth();

  const isRetailer = isAuthenticated && user?.role === 'retailer';
  const detailBasePath = isRetailer ? '/retailer/products' : '/marketplace/products';
  const supplierBasePath = isRetailer ? '/retailer/suppliers' : '/marketplace/suppliers';
  const catalogueBase = isRetailer ? '/retailer/catalogue' : '/marketplace';

  const newestParams = { page: 1, limit: 8, sort: 'newest' };
  const newestQuery = useQuery({
    queryKey: queryKeys.products(newestParams),
    queryFn: () => marketplaceService.listProducts(newestParams),
  });

  // Larger window used to derive "widely stocked" (most suppliers) from real offer data.
  const poolParams = { page: 1, limit: 48, sort: 'price_asc' };
  const poolQuery = useQuery({
    queryKey: queryKeys.products(poolParams),
    queryFn: () => marketplaceService.listProducts(poolParams),
  });

  const filtersQuery = useQuery({
    queryKey: ['products', 'filters'],
    queryFn: marketplaceService.getFilters,
  });

  const newest = newestQuery.data?.items ?? [];
  const pool = useMemo(() => poolQuery.data?.items ?? [], [poolQuery.data]);
  const supplierCountOf = (p: (typeof pool)[number]) => p.offerSummary.supplierCount ?? p.offerSummary.offerCount;
  const widelyStocked = useMemo(
    () =>
      [...pool]
        .filter((p) => supplierCountOf(p) > 1)
        .sort((a, b) => supplierCountOf(b) - supplierCountOf(a))
        .slice(0, 4),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pool]
  );
  const lowestRates = pool.slice(0, 4);

  const categories = filtersQuery.data?.categories ?? [];
  const suppliers = filtersQuery.data?.suppliers ?? [];
  // Hero arch: newest first, then the rest of the pool, de-duplicated.
  const heroProducts = useMemo(() => {
    const seen = new Set<string>();
    return [...newest, ...pool].filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
  }, [newest, pool]);

  const isEmpty = !newestQuery.isLoading && newest.length === 0;

  return (
    <div className="bg-white text-ink">
      {/* ===================== HERO: animated product arch ===================== */}
      <ProductArchHero
        products={heroProducts}
        catalogueBase={catalogueBase}
        detailBasePath={detailBasePath}
        showRegister={!isAuthenticated}
      />

      {/* ===================== DEPARTMENTS INDEX ===================== */}
      {categories.length > 0 && (
        <section className="border-t border-line bg-canvas py-16 lg:py-24">
          <div className="dl-container">
            <Reveal>
              <SectionHeading
                title={t('storefront:home.categoriesTitle')}
                linkTo={catalogueBase}
                linkLabel={t('storefront:home.viewAll')}
              />
            </Reveal>
            <ol className="grid sm:grid-cols-2 sm:gap-x-10 lg:grid-cols-3 lg:gap-x-14">
              {categories.map((cat, idx) => (
                <Reveal as="li" key={cat.id} delay={staggerDelay(idx, 50)}>
                  <Link
                    to={`${catalogueBase}?category=${encodeURIComponent(cat.id)}`}
                    className="group flex items-baseline gap-5 border-b border-line py-5"
                  >
                    <span className="w-8 shrink-0 text-[12px] tabular-nums text-brass-600">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="flex-1 font-display text-xl font-light tracking-[-0.02em] text-ink transition-transform duration-450 ease-editorial group-hover:translate-x-1 rtl:group-hover:-translate-x-1 sm:text-[22px]">
                      {resolveLocalizedText(cat.name, locale)}
                    </span>
                    <ArrowRight
                      className="h-4 w-4 self-center text-ink-300 opacity-0 transition-all duration-350 group-hover:text-ink group-hover:opacity-100 rtl:rotate-180"
                      strokeWidth={1.5}
                    />
                  </Link>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* ===================== NEW ARRIVALS ===================== */}
      <section className="py-16 lg:py-24">
        <div className="dl-container">
          <Reveal>
            <SectionHeading
              title={t('storefront:home.newArrivals')}
              linkTo={`${catalogueBase}?sort=newest`}
              linkLabel={t('storefront:home.viewAll')}
            />
          </Reveal>
          <div className="mt-10">
            {newestQuery.isLoading ? (
              <ProductGridSkeleton count={4} />
            ) : isEmpty ? (
              <div className="flex flex-col items-start gap-6 rounded-md bg-canvas p-8 sm:flex-row sm:items-center sm:justify-between sm:p-10">
                <div className="max-w-lg">
                  <h3 className="font-display text-xl font-light tracking-[-0.02em]">{t('storefront:home.emptyTitle')}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-ink-400">{t('storefront:home.emptyBody')}</p>
                </div>
                <Link to="/supplier-registration">
                  <Button variant="secondary">{t('storefront:home.ctaSell')}</Button>
                </Link>
              </div>
            ) : (
              <ProductGrid products={newest} detailBasePath={detailBasePath} variant="feature" numbered eagerCount={4} />
            )}
          </div>
        </div>
      </section>

      {/* ===================== EDITORIAL BAND ===================== */}
      <section className="border-y border-line bg-canvas">
        <div className="grid lg:grid-cols-2">
          <div className="relative min-h-[300px] overflow-hidden sm:min-h-[420px] lg:min-h-[580px]">
            <img
              src="/images/carton-warehouse.jpg"
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-col justify-center px-4 py-14 sm:px-6 lg:px-16 lg:py-20 xl:px-24">
            <Reveal>
              <p className="dl-eyebrow">{t('storefront:home.principlesTitle')}</p>
            </Reveal>
            <ol className="mt-8">
              {[1, 2, 3].map((n, idx) => (
                <Reveal
                  as="li"
                  key={n}
                  delay={staggerDelay(idx, 90)}
                  className="grid grid-cols-[2.5rem_1fr] gap-4 border-t border-line py-7 last:border-b"
                >
                  <span className="pt-1.5 font-display text-[13px] tabular-nums text-brass-600">
                    {String(n).padStart(2, '0')}
                  </span>
                  <div>
                    <h3 className="font-display text-xl font-light tracking-[-0.02em] text-ink sm:text-2xl">
                      {t(`storefront:home.principle${n}Title`)}
                    </h3>
                  </div>
                </Reveal>
              ))}
            </ol>
            <Reveal className="mt-8">
              <Link
                to="/how-it-works"
                className="inline-flex items-center gap-1.5 text-[13px] text-ink underline decoration-line underline-offset-[6px] hover:decoration-ink"
              >
                {t('common:nav.howItWorks')}
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" strokeWidth={1.5} />
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ===================== WIDELY STOCKED / LOWEST RATES ===================== */}
      {(widelyStocked.length > 0 || lowestRates.length > 0) && (
        <section className="py-16 lg:py-24">
          <div className="dl-container space-y-20">
            {widelyStocked.length > 0 && (
              <div>
                <Reveal>
                  <SectionHeading
                    title={t('storefront:home.popular')}
                    linkTo={catalogueBase}
                    linkLabel={t('storefront:home.viewAll')}
                  />
                </Reveal>
                <div className="mt-10">
                  <ProductGrid products={widelyStocked} detailBasePath={detailBasePath} />
                </div>
              </div>
            )}
            {lowestRates.length > 0 && (
              <div>
                <Reveal>
                  <SectionHeading
                    title={t('storefront:home.bestValue')}
                    linkTo={`${catalogueBase}?sort=price_asc`}
                    linkLabel={t('storefront:home.viewAll')}
                  />
                </Reveal>
                <div className="mt-10">
                  <ProductGrid products={lowestRates} detailBasePath={detailBasePath} />
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ===================== SUPPLIER REGISTER ===================== */}
      {suppliers.length > 0 && (
        <section className="border-t border-line py-16 lg:py-24">
          <div className="dl-container grid gap-10 lg:grid-cols-12">
            <Reveal className="lg:col-span-4">
              <h2 className="dl-section-title">{t('storefront:home.suppliersTitle')}</h2>
            </Reveal>
            <ul className="border-t border-line lg:col-span-8">
              {suppliers.slice(0, 8).map((sup, idx) => (
                <Reveal as="li" key={sup.id} delay={staggerDelay(idx, 50)}>
                  <Link
                    to={`${supplierBasePath}/${sup.id}`}
                    className="group grid grid-cols-[1fr_auto] items-center gap-4 border-b border-line py-5 sm:grid-cols-[1fr_10rem_auto]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-display text-lg font-light tracking-[-0.02em] text-ink">
                        {sup.businessName}
                      </span>
                      <VerifiedMark label={t('storefront:card.verifiedSupplier')} />
                    </span>
                    <span className="hidden text-[13px] text-ink-400 sm:block">{sup.city}</span>
                    <span className="inline-flex items-center gap-1 text-[13px] text-ink-400 transition-colors group-hover:text-ink">
                      <span className="hidden sm:inline">{t('storefront:home.viewSupplier')}</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-350 group-hover:translate-x-0.5 rtl:rotate-180"
                        strokeWidth={1.5}
                      />
                    </span>
                  </Link>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ===================== CLOSING ===================== */}
      {!isAuthenticated && (
        <section className="bg-ink text-white">
          <div className="dl-container grid gap-10 py-16 lg:grid-cols-12 lg:items-end lg:py-24">
            <Reveal className="lg:col-span-7">
              <h2 className="font-display text-[34px] font-light leading-[1.08] tracking-[-0.035em] text-white sm:text-5xl">
                {t('storefront:home.closingTitle')}
              </h2>
            </Reveal>
            <Reveal className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end" delay={120}>
              <Link to="/register">
                <Button size="lg">
                  {t('storefront:home.ctaOpen')}
                </Button>
              </Link>
              <Link to="/supplier-registration">
                <Button
                  size="lg"
                  variant="ghost"
                  className="!border-white/30 !text-white hover:!border-white hover:!bg-transparent"
                >
                  {t('storefront:home.ctaSell')}
                </Button>
              </Link>
            </Reveal>
          </div>
        </section>
      )}
    </div>
  );
}
