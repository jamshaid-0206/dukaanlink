import { useState } from 'react';

interface ProductImageProps {
  src: string | null | undefined;
  alt: string;
  /** Text shown in the plate when no photograph exists (e.g. pack size). */
  fallbackTitle?: string;
  fallbackSubtitle?: string;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
  sizes?: string;
}

/**
 * Product photograph with reserved geometry (parent sets the aspect ratio),
 * native lazy loading and a soft settle-in once the bitmap has decoded.
 * When no image exists, renders a typographic "catalogue plate" instead of a stock icon.
 */
export function ProductImage({
  src,
  alt,
  fallbackTitle,
  fallbackSubtitle,
  className = '',
  imgClassName = '',
  eager = false,
  sizes,
}: ProductImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center bg-canvas px-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="mb-4 h-px w-8 bg-brass" aria-hidden="true" />
        {fallbackTitle && (
          <span className="font-display text-xl font-light tracking-[-0.02em] text-ink sm:text-2xl">
            {fallbackTitle}
          </span>
        )}
        {fallbackSubtitle && (
          <span className="mt-1.5 text-[11px] uppercase tracking-[0.14em] text-ink-400">
            {fallbackSubtitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`h-full w-full overflow-hidden bg-canvas ${className}`}>
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        sizes={sizes}
        ref={(node) => {
          // Cached bitmaps can finish before React attaches onLoad.
          if (node && node.complete && node.naturalWidth > 0 && !loaded) setLoaded(true);
        }}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`dl-img-reveal h-full w-full object-cover ${loaded ? 'is-loaded' : ''} ${imgClassName}`}
      />
    </div>
  );
}
