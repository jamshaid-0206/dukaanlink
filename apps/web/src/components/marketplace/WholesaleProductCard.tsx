import type { ProductCatalogueItem } from '../../services/marketplace.service';
import { ProductCard } from './ProductCard';

/** @deprecated Use ProductCard / ProductGrid. Kept as a thin alias for existing imports. */
export function WholesaleProductCard({
  product,
  detailBasePath,
}: {
  product: ProductCatalogueItem;
  detailBasePath: string;
}) {
  return <ProductCard product={product} detailBasePath={detailBasePath} />;
}
