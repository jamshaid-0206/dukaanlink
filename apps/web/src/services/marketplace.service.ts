import type {
  CreateCategoryInput,
  CreateOfferInput,
  CreateProductInput,
  LocalizedText,
  ModerationStatus,
  UpdateOfferInput,
} from '@dukaanlink/shared';
import { apiRequest } from './api';

export interface CategoryItem {
  id: string;
  name: LocalizedText;
  slug: string;
  description: LocalizedText;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductCatalogueItem {
  id: string;
  canonicalSku: string;
  brand: string;
  name: LocalizedText;
  description: LocalizedText;
  variantLabel: string;
  packSize: string;
  unitType: string;
  unitLabel: LocalizedText;
  imageUrl: string | null;
  category: { id: string; name: LocalizedText; slug: string } | null;
  offerSummary: {
    offerCount: number;
    lowestPrice: number | null;
    highestPrice: number | null;
    minMoq: number | null;
    totalAvailableQty: number;
    /** Distinct verified suppliers with a live approved offer (added in API v0.3; optional for older servers). */
    supplierCount?: number;
    /** Lowest-price live offer with its (verified) supplier. */
    bestOffer?: {
      offerId: string;
      wholesalePrice: number;
      moq: number;
      availableQty: number;
      supplier: {
        id: string;
        businessName: string;
        city: string;
        verificationStatus: 'verified';
      };
    } | null;
  };
  createdAt: string;
}

export interface ComparableOffer {
  id: string;
  wholesalerSku: string;
  supplier: {
    id: string;
    businessName: string;
    city: string;
    zoneCode: string | null;
    verificationStatus: 'pending' | 'verified' | 'rejected';
  };
  variantLabel: string;
  packSize: string;
  unitType: string;
  unitLabel: LocalizedText;
  wholesalePrice: number;
  moq: number;
  stockQty: number;
  reservedQty: number;
  availableQty: number;
  eligibleForOrder: boolean;
  updatedAt: string;
}

export interface ProductDetailResponse {
  product: Omit<ProductCatalogueItem, 'offerSummary' | 'createdAt'>;
  comparableOffers: ComparableOffer[];
}

export interface MarketplaceFiltersResponse {
  categories: Array<{ id: string; name: LocalizedText; slug: string }>;
  brands: string[];
  suppliers: Array<{ id: string; businessName: string; city: string; zoneCode?: string }>;
}

export interface SupplierProfileResponse {
  supplier: {
    id: string;
    businessName: string;
    contactName: string;
    city: string;
    zoneCode: string | null;
    address: string;
    verificationStatus: 'pending' | 'verified' | 'rejected';
    verifiedAt: string | null;
    memberSince: string;
  };
  offers: Array<{
    id: string;
    productId: string;
    canonicalSku: string;
    brand: string;
    productName: LocalizedText;
    variantLabel: string;
    packSize: string;
    unitLabel: LocalizedText;
    wholesalePrice: number;
    moq: number;
    availableQty: number;
    eligibleForOrder: boolean;
    updatedAt: string;
  }>;
}

export interface WholesalerOfferRow {
  id: string;
  wholesalerSku: string;
  product: {
    id: string;
    canonicalSku: string;
    brand: string;
    name: LocalizedText;
    variantLabel: string;
    packSize: string;
    unitType: string;
    unitLabel: LocalizedText;
  } | null;
  wholesalePrice: number;
  moq: number;
  stockQty: number;
  reservedQty: number;
  availableQty: number;
  moderationStatus: ModerationStatus;
  moderationNote: string | null;
  isActive: boolean;
  updatedAt: string;
}

export interface HydratedCart {
  items: Array<{
    offerId: string;
    productId: string;
    productName: LocalizedText;
    brand: string;
    variantLabel: string;
    packSize: string;
    unitLabel: LocalizedText;
    supplierId: string;
    supplierName: string;
    wholesalePrice: number;
    moq: number;
    availableQty: number;
    quantity: number;
    lineTotal: number;
    eligible: boolean;
    ineligibleReason: string | null;
  }>;
  subtotal: number;
  itemCount: number;
  allEligible: boolean;
}

export interface AdminOfferModerationRow {
  id: string;
  wholesalerSku: string;
  product: {
    id: string;
    canonicalSku: string;
    brand: string;
    name: LocalizedText;
    variantLabel: string;
    packSize: string;
    unitLabel: LocalizedText;
  } | null;
  supplier: {
    id: string;
    businessName: string;
    city: string;
  } | null;
  wholesalePrice: number;
  moq: number;
  stockQty: number;
  moderationStatus: ModerationStatus;
  moderationNote: string | null;
  isActive: boolean;
  createdAt: string;
}

export const marketplaceService = {
  async getCategories(): Promise<CategoryItem[]> {
    const res = await apiRequest<CategoryItem[]>('/categories');
    return res.data ?? [];
  },

  async createCategory(payload: CreateCategoryInput): Promise<CategoryItem> {
    const res = await apiRequest<CategoryItem>('/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data!;
  },

  async getFilters(): Promise<MarketplaceFiltersResponse> {
    const res = await apiRequest<MarketplaceFiltersResponse>('/products/filters');
    return res.data!;
  },

  async listProducts(params: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: string;
    brand?: string;
    supplierId?: string;
    sort?: string;
    includeWithoutOffers?: boolean;
  }) {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.search) qs.set('search', params.search);
    if (params.categoryId) qs.set('categoryId', params.categoryId);
    if (params.brand) qs.set('brand', params.brand);
    if (params.supplierId) qs.set('supplierId', params.supplierId);
    if (params.sort) qs.set('sort', params.sort);
    if (params.includeWithoutOffers) qs.set('includeWithoutOffers', 'true');

    const res = await apiRequest<ProductCatalogueItem[]>(`/products?${qs.toString()}`);
    return {
      items: res.data ?? [],
      meta: res.meta as { page: number; limit: number; total: number; totalPages: number },
    };
  },

  async getProductDetail(id: string): Promise<ProductDetailResponse> {
    const res = await apiRequest<ProductDetailResponse>(`/products/${id}`);
    return res.data!;
  },

  async createCanonicalProduct(payload: CreateProductInput) {
    const res = await apiRequest<{ id: string }>('/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data!;
  },

  async getSupplierProfile(id: string): Promise<SupplierProfileResponse> {
    const res = await apiRequest<SupplierProfileResponse>(`/suppliers/${id}`);
    return res.data!;
  },

  async listWholesalerOffers(status?: string) {
    const query = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    const res = await apiRequest<WholesalerOfferRow[]>(`/wholesaler/offers${query}`);
    return res.data ?? [];
  },

  async createWholesalerOffer(payload: CreateOfferInput) {
    const res = await apiRequest('/wholesaler/offers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res;
  },

  async updateWholesalerOffer(id: string, payload: UpdateOfferInput) {
    const res = await apiRequest(`/wholesaler/offers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res;
  },

  async updateWholesalerStock(id: string, stockQty: number) {
    const res = await apiRequest(`/wholesaler/offers/${id}/stock`, {
      method: 'PATCH',
      body: JSON.stringify({ stockQty }),
    });
    return res;
  },

  async getCart(): Promise<HydratedCart> {
    const res = await apiRequest<HydratedCart>('/cart');
    return res.data!;
  },

  async upsertCartItem(offerId: string, quantity: number): Promise<HydratedCart> {
    const res = await apiRequest<HydratedCart>('/cart/items', {
      method: 'PUT',
      body: JSON.stringify({ offerId, quantity }),
    });
    return res.data!;
  },

  async removeCartItem(offerId: string): Promise<HydratedCart> {
    const res = await apiRequest<HydratedCart>(`/cart/items/${offerId}`, {
      method: 'DELETE',
    });
    return res.data!;
  },

  async listAdminOffers(status?: string): Promise<AdminOfferModerationRow[]> {
    const query = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    const res = await apiRequest<AdminOfferModerationRow[]>(`/admin/offers${query}`);
    return res.data ?? [];
  },

  async moderateOffer(
    id: string,
    payload: { decision: 'approved' | 'rejected'; moderationNote?: string }
  ) {
    return apiRequest(`/admin/offers/${id}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};
