import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

interface DropdownMenuProps {
  trigger: (props: { isOpen: boolean; toggle: () => void }) => ReactNode;
  children: (props: { close: () => void }) => ReactNode;
  align?: 'start' | 'end';
  panelClassName?: string;
  ariaLabel?: string;
}

/**
 * Enterprise accessible dropdown menu:
 * - Intentional click/keyboard open
 * - Escape & outside-click close
 * - Safe viewport positioning (RTL-aware start/end)
 * - No accidental closing while interacting inside the panel
 */
export function DropdownMenu({
  trigger,
  children,
  align = 'end',
  panelClassName = 'w-64',
  ariaLabel,
}: DropdownMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleContainerKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!isOpen) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const focusable = containerRef.current?.querySelectorAll<HTMLElement>(
        '[role="menuitem"], a[href], button:not([disabled])'
      );
      if (!focusable || focusable.length === 0) return;
      const list = Array.from(focusable);
      const currentIdx = list.indexOf(document.activeElement as HTMLElement);
      const nextIdx =
        e.key === 'ArrowDown'
          ? (currentIdx + 1) % list.length
          : (currentIdx - 1 + list.length) % list.length;
      e.preventDefault();
      list[nextIdx]?.focus();
    }
  };

  return (
    <div ref={containerRef} className="relative inline-block" onKeyDown={handleContainerKeyDown}>
      {trigger({ isOpen, toggle: () => setIsOpen((prev) => !prev) })}

      {isOpen && (
        <div
          role="menu"
          aria-label={ariaLabel}
          className={`absolute top-full z-50 mt-2 max-w-[calc(100vw-2rem)] animate-scale-in rounded-md border border-line bg-white shadow-card ${
            align === 'end' ? 'end-0' : 'start-0'
          } ${panelClassName}`}
        >
          {children({ close: () => setIsOpen(false) })}
        </div>
      )}
    </div>
  );
}
