import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ExternalLink, LogOut, Menu } from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { BrandMark } from '../ui/BrandMark';
import { Badge } from '../ui/Badge';
import { Drawer } from '../ui/Drawer';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { useAuth } from '../../context/AuthContext';
import { queryKeys } from '../../lib/queryKeys';
import { marketService } from '../../services/market.service';
import { ROLE_NAVIGATION } from '../../types/roleNavigation';

export function DashboardLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { user, logout } = useAuth();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const { data: market } = useQuery({
    queryKey: queryKeys.market,
    queryFn: marketService.getConfig,
    staleTime: 10 * 60 * 1000,
  });

  if (!user) return null;

  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const navConfig = ROLE_NAVIGATION[user.role];
  const primarySectionItems = navConfig.sections[0]?.items ?? [];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderRailContent = (onItemClick?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-4 py-4">
        <div className="flex items-center justify-between gap-2">
          <span className="dl-eyebrow">
            {t(navConfig.entityLabelKey)}
          </span>
          <Link
            to="/"
            title="View public storefront"
            className="rounded p-1 text-ink-400 transition-colors hover:text-ink"
            aria-label="Open public storefront"
          >
            <ExternalLink className="h-3.5 w-3.5 rtl:rotate-180" />
          </Link>
        </div>
        <p className="mt-2 truncate font-display text-[17px] font-light tracking-[-0.02em] text-ink">
          {user.businessProfile.businessName}
        </p>
        <p className="truncate text-xs text-ink-400">
          {user.businessProfile.city} &middot; {t(`roles.${user.role}`)}
        </p>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label={navConfig.workspaceLabel}>
        {navConfig.sections.map((section) => (
          <div key={section.title}>
            <p className="dl-eyebrow px-3 pb-2">
              {t(section.titleKey)}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === navConfig.basePath}
                    onClick={onItemClick}
                    className={({ isActive }) =>
                      `group relative flex items-center gap-2.5 rounded px-3 py-2 text-[13px] transition-colors duration-250 ${
                        isActive
                          ? 'bg-white text-ink shadow-subtle before:absolute before:inset-y-2 before:start-0 before:w-0.5 before:rounded-full before:bg-brass'
                          : 'text-ink-500 hover:bg-white/70 hover:text-ink'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-brass-600' : 'text-ink-300 group-hover:text-ink'
                          }`}
                          strokeWidth={1.5}
                        />
                        <span className="truncate">{t(item.labelKey)}</span>
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-3">
        <div className="flex items-center justify-between gap-2 rounded border border-line bg-white px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-ink">{user.fullName}</p>
            <p className="truncate text-[11px] text-ink-400 ltr-isolate" dir="ltr">
              {user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title={t('workspace.signOut')}
            aria-label={t('workspace.signOut')}
            className="shrink-0 rounded p-1.5 text-ink-400 transition-colors hover:bg-danger-bg hover:text-danger"
          >
            <LogOut className="h-3.5 w-3.5 rtl:rotate-180" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-white text-ink">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-line bg-white/95 px-4 backdrop-blur-sm sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-line text-ink lg:hidden"
            aria-label={t('actions.openMenu')}
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link to={navConfig.basePath} className="shrink-0">
            <BrandMark />
          </Link>

          <nav className="hidden h-16 items-stretch gap-6 ps-4 xl:flex" aria-label="Primary workspace tabs">
            {primarySectionItems.slice(0, 4).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === navConfig.basePath}
                className={({ isActive }) =>
                  `relative inline-flex items-center text-[13px] transition-colors duration-250 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:transition-transform after:duration-350 ${
                    isActive
                      ? 'text-ink after:scale-x-100 after:bg-brass'
                      : 'text-ink-400 after:scale-x-0 after:bg-ink hover:text-ink hover:after:scale-x-100'
                  }`
                }
              >
                {t(item.labelKey)}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {market && (
            <span className="hidden truncate text-xs text-ink-400 md:inline">
              {resolveLocalizedText(market.name, locale)}
            </span>
          )}

          {user.role === 'wholesaler' && (
            <span className="hidden sm:inline-flex">
              <Badge
                tone={
                  user.businessProfile.verificationStatus === 'verified'
                    ? 'success'
                    : user.businessProfile.verificationStatus === 'rejected'
                      ? 'danger'
                      : 'amber'
                }
              >
                {t(`status.${user.businessProfile.verificationStatus}`)}
              </Badge>
            </span>
          )}

          <LanguageSwitcher />
        </div>
      </header>

      <div className="flex min-w-0 flex-1">
        <aside className="hidden w-60 shrink-0 border-e border-line bg-canvas lg:block">
          <div className="sticky top-16 h-[calc(100vh-4rem)]">{renderRailContent()}</div>
        </aside>

        <Drawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          title={t(`workspace.${user.role}`)}
          side="start"
        >
          {renderRailContent(() => setDrawerOpen(false))}
        </Drawer>

        <main className="min-w-0 flex-1 bg-white px-4 py-6 sm:px-6 lg:px-12 lg:py-10">
          <div className="mx-auto max-w-6xl animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
