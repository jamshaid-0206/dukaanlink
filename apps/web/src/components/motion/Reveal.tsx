import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from 'react';

/**
 * Observe an element once; returns true after it first enters the viewport.
 * The observer is disconnected on first intersection and on unmount.
 */
export function useInView<T extends Element>(options?: { rootMargin?: string; threshold?: number }) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  const rootMargin = options?.rootMargin ?? '0px 0px -8% 0px';
  const threshold = options?.threshold ?? 0.12;

  useEffect(() => {
    const node = ref.current;
    if (!node || inView) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [inView, rootMargin, threshold]);

  return { ref, inView };
}

interface RevealProps {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  /** Delay in ms, used for staggering siblings. */
  delay?: number;
  style?: CSSProperties;
}

/** Fades + rises content into place the first time it scrolls into view. */
export function Reveal({ children, as: Tag = 'div', className = '', delay = 0, style }: RevealProps) {
  const { ref, inView } = useInView<HTMLElement>();
  return (
    <Tag
      ref={ref}
      className={`dl-reveal ${inView ? 'is-visible' : ''} ${className}`}
      style={{ ...style, ['--dl-delay' as string]: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}

/** Stagger helper: delay for item `index`, capped so long grids don't lag. */
export function staggerDelay(index: number, step = 70, max = 420) {
  return Math.min(index * step, max);
}
