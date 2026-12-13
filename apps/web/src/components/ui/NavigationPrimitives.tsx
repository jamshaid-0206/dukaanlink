import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 flex-wrap items-center gap-2 text-[12px] text-ink-400">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <span key={`${item.label}-${idx}`} className="inline-flex min-w-0 items-center gap-2">
            {idx > 0 && (
              <span className="text-ink-300" aria-hidden="true">
                /
              </span>
            )}
            {item.to && !isLast ? (
              <Link to={item.to} className="transition-colors duration-250 hover:text-ink">
                {item.label}
              </Link>
            ) : (
              <span className={`truncate ${isLast ? 'text-ink' : ''}`} aria-current={isLast ? 'page' : undefined}>
                {item.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

export function Tabs({
  tabs,
  activeId,
  onChange,
}: {
  tabs: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="dl-scrollbar-none -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div role="tablist" className="flex min-w-max gap-6 border-b border-line">
        {tabs.map((tab) => {
          const active = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.id)}
              className={`relative -mb-px inline-flex items-center gap-2 border-b py-3 text-[13px] transition-colors duration-250 ${
                active
                  ? 'border-ink font-medium text-ink'
                  : 'border-transparent text-ink-400 hover:text-ink'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count != null && (
                <span
                  className={`text-[11px] tabular-nums ${active ? 'text-brass-600' : 'text-ink-300'}`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Accordion({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-line">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between py-3.5 text-start text-sm font-medium text-ink"
      >
        <span>{title}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-ink-400 transition-transform duration-250 ${
            open ? 'rotate-180' : ''
          }`}
          strokeWidth={1.5}
          aria-hidden="true"
        />
      </button>
      <div
        className={`grid transition-[grid-template-rows] duration-350 ease-editorial ${
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        }`}
      >
        <div className="overflow-hidden">
          <div className="pb-4">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  summary,
  prevLabel,
  nextLabel,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  summary: string;
  prevLabel: string;
  nextLabel: string;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;

  const pages: number[] = [];
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  for (let p = start; p <= Math.min(totalPages, start + 4); p += 1) pages.push(p);

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col items-center justify-between gap-4 border-t border-line pt-6 text-[13px] text-ink-400 sm:flex-row"
    >
      <span>{summary}</span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label={prevLabel}
          className="inline-flex h-10 items-center gap-1 rounded px-3 text-ink transition-colors hover:bg-canvas disabled:pointer-events-none disabled:opacity-35"
        >
          <ChevronLeft className="h-4 w-4 rtl:rotate-180" strokeWidth={1.5} />
          <span className="hidden sm:inline">{prevLabel}</span>
        </button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            aria-current={p === page ? 'page' : undefined}
            className={`h-10 min-w-10 rounded px-2 tabular-nums transition-colors ${
              p === page ? 'bg-brass text-white' : 'text-ink hover:bg-brass-50'
            }`}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label={nextLabel}
          className="inline-flex h-10 items-center gap-1 rounded px-3 text-ink transition-colors hover:bg-canvas disabled:pointer-events-none disabled:opacity-35"
        >
          <span className="hidden sm:inline">{nextLabel}</span>
          <ChevronRight className="h-4 w-4 rtl:rotate-180" strokeWidth={1.5} />
        </button>
      </div>
    </nav>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-md border border-line bg-canvas px-6 py-14 text-center sm:py-16">
      {icon ? (
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-line bg-white text-ink-400">
          {icon}
        </div>
      ) : (
        <div className="mx-auto mb-5 h-px w-10 bg-brass" aria-hidden="true" />
      )}
      <h2 className="font-display text-lg font-normal tracking-[-0.02em] text-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-400">{description}</p>
      {action && <div className="mt-6 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div className={`dl-skeleton rounded-sm ${className}`} aria-hidden="true" />;
}

export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  return (
    <span className="group relative inline-flex items-center">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full start-1/2 z-40 mb-2 -translate-x-1/2 whitespace-nowrap rounded-sm bg-ink px-2 py-1 text-[11px] font-medium text-white opacity-0 transition-opacity duration-250 group-hover:opacity-100 group-focus-within:opacity-100 rtl:translate-x-1/2"
      >
        {text}
      </span>
    </span>
  );
}
