import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  side?: 'start' | 'end';
  children: ReactNode;
  footer?: ReactNode;
  widthClass?: string;
}

export function Drawer({
  open,
  onClose,
  title,
  side = 'start',
  children,
  footer,
  widthClass = 'w-[22rem]',
}: DrawerProps) {
  const { t, i18n } = useTranslation(['common']);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  // Physical slide direction must respect RTL.
  const isRtl = i18n.dir() === 'rtl';
  const fromRight = (side === 'end') !== isRtl;

  return (
    <div
      className={`fixed inset-0 z-50 flex ${side === 'end' ? 'justify-end' : 'justify-start'}`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0 animate-fade-in bg-ink-900/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={panelRef}
        tabIndex={-1}
        className={`relative z-10 flex h-full max-w-[90vw] flex-col bg-white shadow-lift focus:outline-none ${widthClass} ${
          fromRight ? 'animate-slide-in-end' : 'animate-slide-in-start'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
          <span className="font-display text-[15px] font-medium tracking-[-0.01em] text-ink">{title}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common:actions.closeMenu')}
            className="-me-2 inline-flex h-10 w-10 items-center justify-center rounded text-ink-400 transition-colors hover:bg-canvas hover:text-ink"
          >
            <X className="h-5 w-5" strokeWidth={1.5} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-5">{children}</div>
        {footer && <div className="shrink-0 border-t border-line bg-white p-4">{footer}</div>}
      </aside>
    </div>
  );
}
