import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ChevronDown, LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { ProductGrid, ProductGridSkeleton } from '../../components/marketplace/ProductGrid';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Drawer } from '../../components/ui/Drawer';
import { RangeFilter } from '../../components/ui/FormControls';
import { Breadcrumb, EmptyState, Pagination } from '../../components/ui/NavigationPrimitives';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { useAuth } from '../../context/AuthContext';
import { translateApiError } from '../../lib/formatters';
import { queryKeys } from '../../lib/queryKeys';
import { marketplaceService } from '../../services/marketplace.service';

interface RetailerCataloguePageProps {
  mode?: 'retailer' | 'public';
}

const VIEW_KEY = 'dukaanlink_catalogue_view';

export function RetailerCataloguePage({ mode = 'retailer' }: RetailerCataloguePageProps) {
  const { t, i18n } = useTranslation(['retailer', 'public', 'common', 'validation', 'storefront']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const { isAuthenticated, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [categoryId, setCategoryId] = useState(searchParams.get('category') || '');
  const [brand, setBrand] = useState(searchParams.get('brand') || '');
  const [supplierId, setSupplierId] = useState(searchParams.get('supplier') || '');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState(searchParams.get('sort') || 'price_asc');
  const [page, setPage] = useState(1);
  const [view, setView] = useState<'grid' | 'list'>(() => {
    try {
      return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });

  // URL is the source of truth when it changes (header search, department links, back/forward).
  useEffect(() => {
    setSearch(searchParams.get('search') || '');
    setCategoryId(searchParams.get('category') || '');
    setBrand(searchParams.get('brand') || '');
    setSupplierId(searchParams.get('supplier') || '');
    if (searchParams.get('sort')) setSort(searchParams.get('sort') as string);
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch {
      // ignore storage errors
    }
  }, [view]);

  const filtersQuery = useQuery({
    queryKey: ['products', 'filters'],
    queryFn: marketplaceService.getFilters,
  });

  const params = {
    page,
    limit: 12,
    search: search.trim() || undefined,
    categoryId: categoryId || undefined,
    brand: brand || undefined,
    supplierId: supplierId || undefined,
    sort,
  };

  const productsQuery = useQuery({
    queryKey: queryKeys.products(params),
    queryFn: () => marketplaceService.listProducts(params),
    placeholderData: (prev) => prev,
  });

  const items = useMemo(() => {
    const raw = productsQuery.data?.items ?? [];
    const min = minPrice ? Number(minPrice) : null;
    const max = maxPrice ? Number(maxPrice) : null;
    if (min == null && max == null) return raw;
    return raw.filter((item) => {
      const price = item.offerSummary.lowestPrice;
      if (price == null) return false;
      if (min != null && price < min) return false;
      if (max != null && price > max) return false;
      return true;
    });
  }, [productsQuery.data?.items, minPrice, maxPrice]);

  const meta = productsQuery.data?.meta;
  const detailBasePath =
    mode === 'retailer' || (isAuthenticated && user?.role === 'retailer')
      ? '/retailer/products'
      : '/marketplace/products';

  const categories = filtersQuery.data?.categories ?? [];
  const activeCategory = categories.find((c) => c.id === categoryId);
  const activeSupplier = filtersQuery.data?.suppliers.find((s) => s.id === supplierId);
  const hasActiveFilters = Boolean(search || categoryId || brand || supplierId || minPrice || maxPrice);

  const resetFilters = () => {
    setSearch('');
    setCategoryId('');
    setBrand('');
    setSupplierId('');
    setMinPrice('');
    setMaxPrice('');
    setSort('price_asc');
    setPage(1);
    setSearchParams({});
  };

  const brandOptions = [
    { value: '', label: t('retailer:catalogue.allBrands') },
    ...(filtersQuery.data?.brands ?? []).map((b) => ({ value: b, label: b })),
  ];

  const supplierOptions = [
    { value: '', label: t('retailer:catalogue.allSuppliers') },
    ...(filtersQuery.data?.suppliers ?? []).map((s) => ({
      value: s.id,
      label: s.businessName,
      description: s.city,
    })),
  ];

  const sortOptions = [
    { value: 'price_asc', label: t('retailer:catalogue.sortPriceAsc') },
    { value: 'price_desc', label: t('retailer:catalogue.sortPriceDesc') },
    { value: 'name_asc', label: t('retailer:catalogue.sortNameAsc') },
    { value: 'newest', label: t('retailer:catalogue.sortNewest') },
  ];

  const title = activeCategory
    ? resolveLocalizedText(activeCategory.name, locale)
    : t('storefront:catalogue.title');

  const departmentButton = (id: string, label: string) => {
    const active = categoryId === id;
    return (
      <button
        key={id || 'all'}
        type="button"
        aria-pressed={active}
        onClick={() => {
          setCategoryId(id);
          setPage(1);
        }}
        className={`group flex w-full items-center justify-between py-2 text-start text-[14px] transition-colors duration-250 ${
          active ? 'text-ink' : 'text-ink-400 hover:text-ink'
        }`}
      >
        <span className={active ? 'underline decoration-brass decoration-[1.5px] underline-offset-[6px]' : ''}>
          {label}
        </span>
      </button>
    );
  };

  const renderFilterControls = () => (
    <div className="space-y-8">
      <section>
        <p className="dl-eyebrow mb-3">{t('storefront:catalogue.department')}</p>
        <div className="flex flex-col">
          {departmentButton('', t('storefront:catalogue.allDepartments'))}
          {categories.map((c) => departmentButton(c.id, resolveLocalizedText(c.name, locale)))}
        </div>
      </section>

      <section className="space-y-5 border-t border-line pt-6">
        <SearchableSelect
          label={t('retailer:catalogue.brand')}
          options={brandOptions}
          value={brand}
          onChange={(v) => {
            setBrand(String(v));
            setPage(1);
          }}
          placeholder={t('retailer:catalogue.allBrands')}
        />

        <SearchableSelect
          label={t('retailer:catalogue.supplier')}
          options={supplierOptions}
          value={supplierId}
          onChange={(v) => {
            setSupplierId(String(v));
            setPage(1);
          }}
          placeholder={t('retailer:catalogue.allSuppliers')}
        />
      </section>

      <section className="border-t border-line pt-6">
        <RangeFilter
          label={t('storefront:catalogue.priceRange')}
          minLabel={locale === 'ur' ? 'کم از کم' : 'Min'}
          maxLabel={locale === 'ur' ? 'زیادہ سے زیادہ' : 'Max'}
          minValue={minPrice}
          maxValue={maxPrice}
          onMinChange={setMinPrice}
          onMaxChange={setMaxPrice}
        />
      </section>
    </div>
  );

  const chips: Array<{ key: string; label: string; clear: () => void }> = [
    ...(search ? [{ key: 'search', label: `“${search}”`, clear: () => setSearch('') }] : []),
    ...(activeCategory
      ? [{ key: 'cat', label: resolveLocalizedText(activeCategory.name, locale), clear: () => setCategoryId('') }]
      : []),
    ...(brand ? [{ key: 'brand', label: brand, clear: () => setBrand('') }] : []),
    ...(activeSupplier ? [{ key: 'sup', label: activeSupplier.businessName, clear: () => setSupplierId('') }] : []),
    ...(minPrice || maxPrice
      ? [
          {
            key: 'price',
            label: `PKR ${minPrice || '0'} – ${maxPrice || '∞'}`,
            clear: () => {
              setMinPrice('');
              setMaxPrice('');
            },
          },
        ]
      : []),
  ];

  const resultCount = minPrice || maxPrice ? items.length : (meta?.total ?? items.length);
  const isPublic = mode === 'public';

  return (
    <div className={isPublic ? 'dl-container py-8 lg:py-12' : ''}>
      <Breadcrumb
        items={[
          {
            label: isPublic ? t('common:nav.home') : t('common:sidebar.items.dashboard'),
            to: isPublic ? '/' : '/retailer',
          },
          { label: t('storefront:catalogue.title'), to: activeCategory ? (isPublic ? '/marketplace' : '/retailer/catalogue') : undefined },
          ...(activeCategory ? [{ label: resolveLocalizedText(activeCategory.name, locale) }] : []),
        ]}
      />

      {/* Editorial heading */}
      <header className="mt-6 grid gap-6 border-b border-line pb-8 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <p className="dl-eyebrow">{t('storefront:catalogue.eyebrow')}</p>
          <h1 className="dl-display mt-3 text-[36px] leading-[1.05] sm:text-5xl">{title}</h1>
          <p className="mt-3 text-[14px] text-ink-400">
            {search
              ? t('storefront:catalogue.searchResultsFor', { query: search })
              : t('retailer:catalogue.subtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:col-span-5 lg:justify-end">
          {mode === 'retailer' ? (
            <Link to="/retailer/cart">
              <Button variant="secondary" size="sm">
                {t('retailer:catalogue.viewCart')}
              </Button>
            </Link>
          ) : !isAuthenticated ? (
            <Link to="/register">
              <Button variant="secondary" size="sm">
                {t('common:nav.openAccount')}
              </Button>
            </Link>
          ) : null}
        </div>
      </header>

      {/* Toolbar */}
      <div
        className={`sticky z-20 -mx-4 border-b border-line bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:px-0 ${
          isPublic ? 'top-[72px]' : 'top-16'
        }`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 flex-1 basis-full sm:basis-auto">
            <Search
              className="pointer-events-none absolute start-0 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t('retailer:catalogue.searchPlaceholder')}
              aria-label={t('retailer:catalogue.searchPlaceholder')}
              className="h-10 w-full bg-transparent pe-3 ps-7 text-[14px] text-ink placeholder:text-ink-300 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded border border-line px-3.5 text-[13px] text-ink transition-colors hover:border-ink lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} />
            {t('storefront:catalogue.filters')}
            {chips.length > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brass px-1 text-[10px] text-white">
                {chips.length}
              </span>
            )}
          </button>

          <label className="relative inline-flex h-10 items-center gap-2 rounded border border-line ps-3.5 text-[13px] text-ink transition-colors focus-within:border-ink hover:border-ink">
            <span className="text-ink-400">{t('storefront:catalogue.sort')}</span>
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="h-full cursor-pointer appearance-none bg-transparent pe-9 text-[13px] text-ink focus:outline-none"
            >
              {sortOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute end-3 h-3.5 w-3.5 text-ink-400" strokeWidth={1.5} />
          </label>

          <div className="hidden items-center rounded border border-line sm:inline-flex" role="group" aria-label="View">
            <button
              type="button"
              aria-pressed={view === 'grid'}
              aria-label={t('storefront:catalogue.gridView')}
              onClick={() => setView('grid')}
              className={`inline-flex h-10 w-10 items-center justify-center transition-colors ${
                view === 'grid' ? 'bg-brass text-white' : 'text-ink-400 hover:text-ink'
              }`}
            >
              <LayoutGrid className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              aria-pressed={view === 'list'}
              aria-label={t('storefront:catalogue.listView')}
              onClick={() => setView('list')}
              className={`inline-flex h-10 w-10 items-center justify-center transition-colors ${
                view === 'list' ? 'bg-brass text-white' : 'text-ink-400 hover:text-ink'
              }`}
            >
              <List className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[220px_1fr] xl:grid-cols-[240px_1fr] xl:gap-14">
        {/* Desktop filter rail */}
        <aside className="hidden lg:block" aria-label={t('storefront:catalogue.filters')}>
          <div className={`sticky ${isPublic ? 'top-40' : 'top-36'} max-h-[calc(100vh-11rem)] overflow-y-auto pb-6 pe-1`}>
            {renderFilterControls()}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-8 text-[13px] text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
              >
                {t('storefront:catalogue.clearAll')}
              </button>
            )}
          </div>
        </aside>

        {/* Mobile filter drawer */}
        <Drawer
          open={mobileFiltersOpen}
          onClose={() => setMobileFiltersOpen(false)}
          title={t('storefront:catalogue.filters')}
          side="end"
          footer={
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={resetFilters} disabled={!hasActiveFilters}>
                {t('storefront:catalogue.clearAll')}
              </Button>
              <Button onClick={() => setMobileFiltersOpen(false)}>
                {t('storefront:catalogue.showResults')}
              </Button>
            </div>
          }
        >
          {renderFilterControls()}
        </Drawer>

        {/* Results */}
        <div className="min-w-0">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-ink-400" aria-live="polite">
              {productsQuery.isLoading ? '—' : t('storefront:catalogue.results', { count: resultCount })}
            </p>
            {chips.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {chips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => {
                      chip.clear();
                      setPage(1);
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-line bg-canvas px-2.5 text-[12px] text-ink transition-colors hover:border-ink"
                  >
                    <span className="max-w-[180px] truncate">{chip.label}</span>
                    <X className="h-3 w-3 text-ink-400" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {productsQuery.error && (
            <Alert tone="error" className="mb-6">
              {translateApiError(productsQuery.error, t)}
            </Alert>
          )}

          {productsQuery.isLoading ? (
            <ProductGridSkeleton count={6} columns="catalogue" />
          ) : items.length === 0 ? (
            <EmptyState
              title={t('retailer:catalogue.emptyTitle')}
              description={t('retailer:catalogue.emptyDesc')}
              action={
                hasActiveFilters ? (
                  <Button variant="secondary" size="sm" onClick={resetFilters}>
                    {t('common:actions.clearFilters')}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className={`transition-opacity duration-250 ${productsQuery.isFetching ? 'opacity-60' : 'opacity-100'}`}>
              <ProductGrid
                key={`${view}-${page}-${categoryId}-${brand}-${supplierId}-${sort}`}
                products={items}
                detailBasePath={detailBasePath}
                columns="catalogue"
                variant={view === 'list' ? 'row' : 'default'}
                eagerCount={3}
              />

              {meta && (
                <div className="mt-14">
                  <Pagination
                    page={meta.page}
                    totalPages={meta.totalPages}
                    summary={t('retailer:catalogue.pageSummary', {
                      page: meta.page,
                      totalPages: meta.totalPages,
                      total: meta.total,
                    })}
                    prevLabel={t('common:actions.previous')}
                    nextLabel={t('common:actions.next')}
                    onPageChange={(next) => {
                      setPage(next);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
