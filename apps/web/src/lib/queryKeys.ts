export const queryKeys = {
  market: ['market', 'config'] as const,
  auth: { me: ['auth', 'me'] as const },
  dashboard: (role: 'retailer' | 'wholesaler' | 'super_admin') => ['dashboard', role] as const,
  categories: ['categories'] as const,
  products: (filters: Record<string, unknown>) => ['products', filters] as const,
  productDetail: (id: string) => ['products', id] as const,
  wholesalerOffers: (filters: Record<string, unknown>) => ['wholesaler', 'offers', filters] as const,
  cart: ['cart'] as const,
  orders: (scope: 'retailer' | 'wholesaler' | 'admin', filters?: Record<string, unknown>) =>
    ['orders', scope, filters ?? {}] as const,
};
