import type { UserRole } from '../constants/states.js';

export type Permission =
  | 'dashboard:retailer'
  | 'dashboard:wholesaler'
  | 'dashboard:admin'
  | 'catalog:browse'
  | 'cart:manage'
  | 'checkout:initiate'
  | 'offers:manage_own'
  | 'orders:view_own'
  | 'orders:fulfill_own'
  | 'orders:monitor_all'
  | 'users:manage_all'
  | 'wholesalers:verify'
  | 'offers:moderate'
  | 'categories:manage'
  | 'complaints:create'
  | 'complaints:resolve'
  | 'billing:manage';

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  retailer: [
    'dashboard:retailer',
    'catalog:browse',
    'cart:manage',
    'checkout:initiate',
    'orders:view_own',
    'complaints:create',
  ],
  wholesaler: [
    'dashboard:wholesaler',
    'offers:manage_own',
    'orders:view_own',
    'orders:fulfill_own',
  ],
  super_admin: [
    'dashboard:admin',
    'catalog:browse',
    'orders:monitor_all',
    'users:manage_all',
    'wholesalers:verify',
    'offers:moderate',
    'categories:manage',
    'complaints:resolve',
    'billing:manage',
  ],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
