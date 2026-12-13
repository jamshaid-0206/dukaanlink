import type { ProductCatalogueItem } from '../../services/marketplace.service';
import { Reveal, staggerDelay } from '../motion/Reveal';
import { ProductCard, type ProductCardVariant } from './ProductCard';

interface ProductGridProps {
  products: ProductCatalogueItem[];
  detailBasePath: string;
  variant?: ProductCardVariant;
  columns?: 'catalogue' | 'four' | 'three' | 'related';
  numbered?: boolean;
  eagerCount?: number;
}

const columnClasses = {
  // Two columns even on the smallest phones: product photography stays the focus.
  four: 'grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-14',
  three: 'grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 lg:grid-cols-3 lg:gap-x-6 lg:gap-y-14',
  catalogue: 'grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 lg:gap-x-6 lg:gap-y-14',
  related: 'grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-4 lg:gap-x-6',
};

/** Product grid with a staggered, once-only entrance. */
export function ProductGrid({
  products,
  detailBasePath,
  variant = 'default',
  columns = 'four',
  numbered = false,
  eagerCount = 0,
}: ProductGridProps) {
  if (variant === 'row') {
    return (
      <div className="border-t border-line">
        {products.map((product, idx) => (
          <Reveal key={product.id} delay={staggerDelay(idx, 50, 300)}>
            <ProductCard product={product} detailBasePath={detailBasePath} variant="row" />
          </Reveal>
        ))}
      </div>
    );
  }

  return (
    <div className={`grid ${columnClasses[columns]}`}>
      {products.map((product, idx) => (
        <Reveal key={product.id} delay={staggerDelay(idx % 8)} className="flex">
          <div className="flex w-full flex-col">
            <ProductCard
              product={product}
              detailBasePath={detailBasePath}
              variant={variant}
              index={numbered ? idx + 1 : undefined}
              eagerImage={idx < eagerCount}
            />
          </div>
        </Reveal>
      ))}
    </div>
  );
}

export function ProductGridSkeleton({ count = 8, columns = 'four' }: { count?: number; columns?: ProductGridProps['columns'] }) {
  return (
    <div className={`grid ${columnClasses[columns ?? 'four']}`} aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="space-y-3">
          <div className="dl-skeleton aspect-[4/5] w-full rounded-md" />
          <div className="dl-skeleton h-3 w-16 rounded-sm" />
          <div className="dl-skeleton h-4 w-4/5 rounded-sm" />
          <div className="dl-skeleton h-3 w-1/2 rounded-sm" />
          <div className="dl-skeleton h-5 w-24 rounded-sm" />
        </div>
      ))}
    </div>
  );
}
