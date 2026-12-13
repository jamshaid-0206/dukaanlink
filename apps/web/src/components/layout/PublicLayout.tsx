import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { BrandMark } from '../ui/BrandMark';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';
import { DropdownMenu } from '../ui/DropdownMenu';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { Accordion } from '../ui/NavigationPrimitives';
import { getDashboardPathForRole, useAuth } from '../../context/AuthContext';
import { useMarketConfig } from '../../hooks/useMarketConfig';
import { queryKeys } from '../../lib/queryKeys';
import { marketplaceService } from '../../services/marketplace.service';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `relative py-2 text-[13px] transition-colors duration-250 after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:bg-brass after:transition-transform after:duration-350 after:ease-editorial rtl:after:origin-right ${
    isActive ? 'text-ink after:scale-x-100' : 'text-ink-500 hover:text-ink after:scale-x-0 hover:after:scale-x-100'
  }`;

export function PublicLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');
  const { user, isAuthenticated, logout } = useAuth();
  const { t, i18n } = useTranslation(['common', 'public', 'storefront']);
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const navigate = useNavigate();
  const location = useLocation();
  const headerRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const { data: market } = useMarketConfig();
  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories,
    queryFn: marketplaceService.getCategories,
    staleTime: 5 * 60 * 1000,
  });

  const isRetailer = isAuthenticated && user?.role === 'retailer';
  const cartQuery = useQuery({
    queryKey: queryKeys.cart,
    queryFn: marketplaceService.getCart,
    enabled: isRetailer,
    staleTime: 30 * 1000,
  });

  const liveCategories = (categoriesQuery.data ?? []).filter((c) => c.isActive !== false);
  const cartItemCount = cartQuery.data?.items.length ?? 0;
  const catalogueBase = isRetailer ? '/retailer/catalogue' : '/marketplace';

  // Close transient panels on navigation.
  useEffect(() => {
    setMegaOpen(false);
    setSearchOpen(false);
    setDrawerOpen(false);
  }, [location.pathname, location.search]);

  // Panels: close on outside click / Escape.
  useEffect(() => {
    if (!megaOpen && !searchOpen) return;
    const onDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMegaOpen(false);
        setSearchOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMegaOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [megaOpen, searchOpen]);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = headerSearch.trim();
    navigate(q ? `${catalogueBase}?search=${encodeURIComponent(q)}` : catalogueBase);
    setSearchOpen(false);
    setDrawerOpen(false);
  };

  const handleSignOut = async () => {
    await logout();
    setDrawerOpen(false);
    navigate('/login');
  };

  const iconBtn =
    'inline-flex h-10 w-10 items-center justify-center rounded text-ink transition-colors duration-250 hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20';

  const accountMenu = isAuthenticated && user && (
    <DropdownMenu
      align="end"
      panelClassName="w-64 p-1.5"
      ariaLabel={user.fullName}
      trigger={({ isOpen, toggle }) => (
        <button
          type="button"
          aria-expanded={isOpen}
          aria-label={t('storefront:nav.account')}
          onClick={toggle}
          className="inline-flex h-10 items-center gap-2 rounded px-2 text-[13px] text-ink transition-colors hover:bg-canvas"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-canvas text-[11px] font-medium">
            {user.fullName.charAt(0).toUpperCase()}
          </span>
          <span className="hidden max-w-[110px] truncate xl:inline">{user.fullName}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-ink-400 transition-transform duration-250 ${isOpen ? 'rotate-180' : ''}`}
            strokeWidth={1.5}
          />
        </button>
      )}
    >
      {({ close }) => (
        <div>
          <div className="border-b border-line px-3 py-2.5">
            <p className="truncate text-[13px] font-medium text-ink">{user.businessProfile.businessName}</p>
            <p className="truncate text-[11px] text-ink-400 ltr-isolate" dir="ltr">
              {user.email}
            </p>
          </div>
          <div className="py-1">
            <Link
              role="menuitem"
              to={getDashboardPathForRole(user.role)}
              onClick={close}
              className="flex items-center gap-2.5 rounded px-3 py-2 text-[13px] text-ink hover:bg-canvas"
            >
              <LayoutDashboard className="h-4 w-4 text-ink-400" strokeWidth={1.5} />
              <span>{t('common:nav.openConsole')}</span>
            </Link>
            {user.role !== 'super_admin' && (
              <Link
                role="menuitem"
                to={`/${user.role}/profile`}
                onClick={close}
                className="flex items-center gap-2.5 rounded px-3 py-2 text-[13px] text-ink hover:bg-canvas"
              >
                <UserIcon className="h-4 w-4 text-ink-400" strokeWidth={1.5} />
                <span>{t('common:sidebar.items.businessProfile')}</span>
              </Link>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                void handleSignOut();
              }}
              className="flex w-full items-center gap-2.5 rounded px-3 py-2 text-start text-[13px] text-danger hover:bg-danger-bg"
            >
              <LogOut className="h-4 w-4 rtl:rotate-180" strokeWidth={1.5} />
              <span>{t('common:workspace.signOut')}</span>
            </button>
          </div>
        </div>
      )}
    </DropdownMenu>
  );

  const arrowCue = (
    <ArrowRight
      className="h-4 w-4 -translate-x-1 text-ink-300 opacity-0 transition-all duration-350 group-hover:translate-x-0 group-hover:opacity-100 rtl:rotate-180"
      strokeWidth={1.5}
    />
  );

  return (
    <div className="flex min-h-screen flex-col bg-white text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[70] focus:rounded focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        {t('common:nav.skipToContent')}
      </a>

      {/* Utility strip */}
      <div className="hidden border-b border-line bg-canvas md:block">
        <div className="dl-container flex h-9 items-center justify-between gap-6 text-[12px] text-ink-400">
          <p className="truncate">
            {market ? resolveLocalizedText(market.name, locale) : t('common:brand.tagline')}
          </p>
          <div className="flex shrink-0 items-center gap-5">
            <Link to="/supplier-registration" className="transition-colors hover:text-ink">
              {t('public:marketplace.sellLink')}
            </Link>
            <Link to="/contact" className="transition-colors hover:text-ink">
              {t('common:nav.contact')}
            </Link>
          </div>
        </div>
      </div>

      <header
        ref={headerRef}
        className="sticky top-0 z-40 bg-white/95 shadow-[0_1px_0_#E5E5E2] backdrop-blur supports-[backdrop-filter]:bg-white/85"
      >
        <div className="dl-container grid h-[72px] grid-cols-[1fr_auto_1fr] items-center gap-4">
          {/* Start: desktop nav / mobile menu */}
          <div className="flex min-w-0 items-center">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={t('common:actions.openMenu')}
              className={`${iconBtn} -ms-2 lg:hidden`}
            >
              <Menu className="h-5 w-5" strokeWidth={1.5} />
            </button>
            <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary navigation">
              <NavLink to="/marketplace" className={navLinkClass} end>
                {t('public:marketplace.allProducts')}
              </NavLink>
              <button
                type="button"
                aria-expanded={megaOpen}
                aria-controls="departments-panel"
                onClick={() => {
                  setMegaOpen((v) => !v);
                  setSearchOpen(false);
                }}
                className={`inline-flex items-center gap-1 py-2 text-[13px] transition-colors duration-250 ${
                  megaOpen ? 'text-ink' : 'text-ink-500 hover:text-ink'
                }`}
              >
                {t('storefront:nav.departments')}
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-250 ${megaOpen ? 'rotate-180' : ''}`}
                  strokeWidth={1.5}
                />
              </button>
              <NavLink to="/how-it-works" className={navLinkClass}>
                {t('common:nav.howItWorks')}
              </NavLink>
              <NavLink
                to="/about"
                className={(state) => `${navLinkClass(state)} hidden xl:inline`}
              >
                {t('common:nav.about')}
              </NavLink>
            </nav>
          </div>

          {/* Centre: wordmark */}
          <Link
            to="/"
            aria-label="DukaanLink home"
            className="justify-self-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20"
          >
            <span className="sm:hidden">
              <BrandMark compact />
            </span>
            <span className="hidden sm:inline">
              <BrandMark />
            </span>
          </Link>

          {/* End: utilities */}
          <div className="flex items-center justify-end gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={() => {
                setSearchOpen((v) => !v);
                setMegaOpen(false);
              }}
              aria-expanded={searchOpen}
              aria-label={t('storefront:nav.search')}
              className={iconBtn}
            >
              {searchOpen ? (
                <X className="h-[18px] w-[18px]" strokeWidth={1.5} />
              ) : (
                <Search className="h-[18px] w-[18px]" strokeWidth={1.5} />
              )}
            </button>

            <div className="hidden lg:block">
              <LanguageSwitcher />
            </div>

            {isRetailer && (
              <Link
                to="/retailer/cart"
                aria-label={`${t('storefront:nav.cart')} (${cartItemCount})`}
                className={`${iconBtn} relative`}
              >
                <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.5} />
                {cartItemCount > 0 && (
                  <span className="absolute end-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brass px-1 text-[10px] font-medium tabular-nums text-white">
                    {cartItemCount}
                  </span>
                )}
              </Link>
            )}

            {isAuthenticated && user ? (
              <div className="hidden lg:block">{accountMenu}</div>
            ) : (
              <div className="hidden items-center gap-2 ps-2 lg:flex">
                <Link to="/login" className="px-2 text-[13px] text-ink-500 transition-colors hover:text-ink">
                  {t('common:nav.signIn')}
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm">
                    {t('common:nav.openAccount')}
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Search panel */}
        {searchOpen && (
          <div className="animate-fade-in border-t border-line bg-white">
            <form onSubmit={handleSearchSubmit} className="dl-container py-6 sm:py-8" role="search">
              <label htmlFor="header-search" className="dl-eyebrow">
                {t('storefront:nav.search')}
              </label>
              <div className="mt-3 flex items-center gap-3 border-b border-ink pb-3">
                <Search className="h-5 w-5 shrink-0 text-ink-400" strokeWidth={1.5} />
                <input
                  id="header-search"
                  ref={searchInputRef}
                  type="search"
                  value={headerSearch}
                  onChange={(e) => setHeaderSearch(e.target.value)}
                  placeholder={t('storefront:nav.searchHint')}
                  className="min-w-0 flex-1 bg-transparent font-display text-xl font-light tracking-[-0.02em] text-ink placeholder:text-ink-300 focus:outline-none sm:text-2xl"
                />
                <button
                  type="submit"
                  aria-label={t('storefront:nav.search')}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brass text-white transition-colors hover:bg-brass-600"
                >
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" strokeWidth={1.5} />
                </button>
              </div>
              {liveCategories.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-400">
                  {liveCategories.slice(0, 6).map((cat) => (
                    <Link
                      key={cat.id}
                      to={`${catalogueBase}?category=${encodeURIComponent(cat.id)}`}
                      className="transition-colors hover:text-ink"
                    >
                      {resolveLocalizedText(cat.name, locale)}
                    </Link>
                  ))}
                </div>
              )}
            </form>
          </div>
        )}

        {/* Departments mega menu */}
        {megaOpen && (
          <div id="departments-panel" className="hidden animate-fade-in border-t border-line bg-white lg:block">
            <div className="dl-container grid grid-cols-12 gap-10 py-10">
              <div className="col-span-8">
                <p className="dl-eyebrow">{t('storefront:nav.departments')}</p>
                <ul className="mt-5 grid grid-cols-2 gap-x-10 xl:grid-cols-3">
                  <li>
                    <Link
                      to={catalogueBase}
                      className="group flex items-center justify-between border-b border-line py-3 text-[15px] text-ink"
                    >
                      {t('storefront:nav.allDepartments')}
                      {arrowCue}
                    </Link>
                  </li>
                  {liveCategories.map((cat) => (
                    <li key={cat.id}>
                      <Link
                        to={`${catalogueBase}?category=${encodeURIComponent(cat.id)}`}
                        className="group flex items-center justify-between border-b border-line py-3 text-[15px] text-ink-600 transition-colors hover:text-ink"
                      >
                        {resolveLocalizedText(cat.name, locale)}
                        {arrowCue}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <Link to={catalogueBase} className="group relative col-span-4 block overflow-hidden rounded-md bg-canvas">
                <img
                  src="/images/staples-assortment.jpg"
                  alt=""
                  loading="lazy"
                  className="aspect-[4/3] h-full w-full object-cover transition-transform duration-700 ease-editorial group-hover:scale-[1.03]"
                />
                <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-ink/70 to-transparent p-5 text-[13px] font-medium text-white">
                  {t('public:marketplace.browseMarketplace')}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" strokeWidth={1.5} />
                </span>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Mobile drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={t('storefront:nav.menu')}
        side="start"
        footer={
          isAuthenticated && user ? (
            <div className="space-y-2">
              <Link to={getDashboardPathForRole(user.role)} className="block">
                <Button variant="primary" fullWidth>
                  {t('common:nav.openConsole')}
                </Button>
              </Link>
              <Button variant="ghost" fullWidth onClick={() => void handleSignOut()}>
                {t('common:workspace.signOut')}
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link to="/login" className="block">
                <Button variant="secondary" fullWidth>
                  {t('common:nav.signIn')}
                </Button>
              </Link>
              <Link to="/register" className="block">
                <Button variant="primary" fullWidth>
                  {t('common:nav.openAccount')}
                </Button>
              </Link>
            </div>
          )
        }
      >
        <div className="space-y-6">
          <form onSubmit={handleSearchSubmit} role="search">
            <div className="flex items-center gap-2 border-b border-ink pb-2">
              <Search className="h-4 w-4 shrink-0 text-ink-400" strokeWidth={1.5} />
              <input
                type="search"
                value={headerSearch}
                onChange={(e) => setHeaderSearch(e.target.value)}
                placeholder={t('storefront:nav.searchHint')}
                aria-label={t('storefront:nav.search')}
                className="h-10 min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-ink-300 focus:outline-none"
              />
            </div>
          </form>

          {isAuthenticated && user && (
            <div className="rounded bg-canvas px-4 py-3">
              <p className="truncate text-[13px] font-medium text-ink">{user.businessProfile.businessName}</p>
              <p className="truncate text-[11px] text-ink-400 ltr-isolate" dir="ltr">
                {user.email}
              </p>
            </div>
          )}

          <nav className="flex flex-col" aria-label="Mobile navigation">
            {[
              { to: '/marketplace', label: t('public:marketplace.allProducts') },
              { to: '/how-it-works', label: t('common:nav.howItWorks') },
              { to: '/about', label: t('common:nav.about') },
              { to: '/contact', label: t('common:nav.contact') },
              { to: '/supplier-registration', label: t('public:marketplace.sellLink') },
              ...(isRetailer
                ? [{ to: '/retailer/cart', label: `${t('storefront:nav.cart')} (${cartItemCount})` }]
                : []),
            ].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `border-b border-line py-3.5 font-display text-lg font-light tracking-[-0.02em] ${
                    isActive ? 'text-ink' : 'text-ink-600'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {liveCategories.length > 0 && (
            <Accordion title={t('storefront:nav.departments')}>
              <div className="flex flex-col">
                {liveCategories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`${catalogueBase}?category=${encodeURIComponent(cat.id)}`}
                    className="py-2 text-[14px] text-ink-600 hover:text-ink"
                  >
                    {resolveLocalizedText(cat.name, locale)}
                  </Link>
                ))}
              </div>
            </Accordion>
          )}

          <div className="flex items-center justify-between">
            <span className="text-[13px] text-ink-400">EN / اردو</span>
            <LanguageSwitcher />
          </div>
        </div>
      </Drawer>

      <main id="main-content" className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-line bg-canvas">
        <div className="dl-container py-14 lg:py-20">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-4">
              <BrandMark />
              <p className="max-w-xs text-[14px] leading-relaxed text-ink-400">{t('storefront:footer.lede')}</p>
            </div>
            <div className="grid grid-cols-2 gap-10 sm:grid-cols-4 lg:col-span-8">
              <FooterColumn
                title={t('storefront:footer.marketplace')}
                links={[
                  { to: '/marketplace', label: t('public:marketplace.allProducts') },
                  ...liveCategories.slice(0, 4).map((c) => ({
                    to: `/marketplace?category=${encodeURIComponent(c.id)}`,
                    label: resolveLocalizedText(c.name, locale),
                  })),
                ]}
              />
              <FooterColumn
                title={t('storefront:footer.company')}
                links={[
                  { to: '/about', label: t('common:nav.about') },
                  { to: '/how-it-works', label: t('common:nav.howItWorks') },
                  { to: '/contact', label: t('common:nav.contact') },
                ]}
              />
              <FooterColumn
                title={t('storefront:footer.account')}
                links={
                  isAuthenticated && user
                    ? [{ to: getDashboardPathForRole(user.role), label: t('common:nav.openConsole') }]
                    : [
                        { to: '/login', label: t('common:nav.signIn') },
                        { to: '/register', label: t('common:nav.openAccount') },
                        { to: '/supplier-registration', label: t('public:marketplace.sellLink') },
                      ]
                }
              />
              <div>
                <p className="dl-eyebrow">{t('storefront:footer.support')}</p>
                <ul className="mt-4 space-y-2.5 text-[13px] text-ink-600">
                  <li className="break-all ltr-isolate" dir="ltr">
                    <a
                      href={`mailto:${market?.supportContact.email || 'onboarding@dukaanlink.com'}`}
                      className="hover:text-ink"
                    >
                      {market?.supportContact.email || 'onboarding@dukaanlink.com'}
                    </a>
                  </li>
                  {market && (
                    <li className="text-ink-400">{resolveLocalizedText(market.supportContact.hours, locale)}</li>
                  )}
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-14 flex flex-col gap-3 border-t border-line pt-6 text-[12px] text-ink-400 sm:flex-row sm:items-center sm:justify-between">
            <p>
              &copy; {new Date().getFullYear()} DukaanLink. {t('common:footer.rights')}
            </p>
            {market && <p>{resolveLocalizedText(market.city, locale)}</p>}
          </div>
        </div>
      </footer>
    </div>
  );
}

function FooterColumn({ title, links }: { title: string; links: Array<{ to: string; label: string }> }) {
  return (
    <div>
      <p className="dl-eyebrow">{title}</p>
      <ul className="mt-4 space-y-2.5 text-[13px] text-ink-600">
        {links.map((l) => (
          <li key={`${l.to}-${l.label}`}>
            <Link to={l.to} className="transition-colors duration-250 hover:text-ink">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
