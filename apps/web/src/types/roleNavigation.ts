import {
  LayoutDashboard,
  Package,
  Scale,
  ShoppingCart,
  ClipboardList,
  History,
  Store,
  Bookmark,
  Bell,
  Boxes,
  Inbox,
  TrendingUp,
  Building2,
  Users,
  ShieldCheck,
  PackageCheck,
  Activity,
  FolderTree,
  MessageSquareWarning,
  ReceiptText,
} from 'lucide-react';
import type { UserRole } from './auth';
import type { RoleNavigationConfig } from './navigation';

export const ROLE_NAVIGATION: Record<UserRole, RoleNavigationConfig> = {
  retailer: {
    role: 'retailer',
    workspaceLabel: 'Retailer Procurement',
    entityLabel: 'STORE',
    entityLabelKey: 'common:entities.store',
    basePath: '/retailer',
    sections: [
      {
        title: 'OPERATIONS',
        titleKey: 'common:sidebar.sections.operations',
        items: [
          { label: 'Dashboard', labelKey: 'common:sidebar.items.dashboard', to: '/retailer', icon: LayoutDashboard },
          { label: 'Product Catalogue', labelKey: 'common:sidebar.items.catalogue', to: '/retailer/catalogue', icon: Package },
          { label: 'Compare Offers', labelKey: 'common:sidebar.items.compare', to: '/retailer/compare', icon: Scale },
          { label: 'Shopping Cart', labelKey: 'common:sidebar.items.cart', to: '/retailer/cart', icon: ShoppingCart },
        ],
      },
      {
        title: 'ORDERS',
        titleKey: 'common:sidebar.sections.orders',
        items: [
          { label: 'Active Orders', labelKey: 'common:sidebar.items.activeOrders', to: '/retailer/orders', icon: ClipboardList },
          { label: 'Purchase History', labelKey: 'common:sidebar.items.purchaseHistory', to: '/retailer/history', icon: History },
        ],
      },
      {
        title: 'ACCOUNT',
        titleKey: 'common:sidebar.sections.account',
        items: [
          { label: 'Saved Suppliers', labelKey: 'common:sidebar.items.savedSuppliers', to: '/retailer/suppliers', icon: Bookmark },
          { label: 'Notifications', labelKey: 'common:sidebar.items.notifications', to: '/retailer/notifications', icon: Bell },
          { label: 'Store Profile', labelKey: 'common:sidebar.items.storeProfile', to: '/retailer/profile', icon: Store },
        ],
      },
    ],
  },
  wholesaler: {
    role: 'wholesaler',
    workspaceLabel: 'Wholesaler Operations',
    entityLabel: 'WAREHOUSE',
    entityLabelKey: 'common:entities.warehouse',
    basePath: '/wholesaler',
    sections: [
      {
        title: 'OPERATIONS',
        titleKey: 'common:sidebar.sections.operations',
        items: [
          { label: 'Dashboard', labelKey: 'common:sidebar.items.dashboard', to: '/wholesaler', icon: LayoutDashboard },
          { label: 'Incoming Orders', labelKey: 'common:sidebar.items.incomingOrders', to: '/wholesaler/orders', icon: Inbox },
          { label: 'Products & Offers', labelKey: 'common:sidebar.items.products', to: '/wholesaler/products', icon: Package },
          { label: 'Inventory & MOQs', labelKey: 'common:sidebar.items.inventory', to: '/wholesaler/inventory', icon: Boxes },
        ],
      },
      {
        title: 'COMMERCIAL',
        titleKey: 'common:sidebar.sections.commercial',
        items: [
          { label: 'Sales History', labelKey: 'common:sidebar.items.salesHistory', to: '/wholesaler/sales', icon: TrendingUp },
        ],
      },
      {
        title: 'SYSTEM',
        titleKey: 'common:sidebar.sections.system',
        items: [
          { label: 'Business Profile', labelKey: 'common:sidebar.items.businessProfile', to: '/wholesaler/profile', icon: Building2 },
          { label: 'Verification Status', labelKey: 'common:sidebar.items.verificationStatus', to: '/wholesaler/verification', icon: ShieldCheck },
          { label: 'Subscription', labelKey: 'common:sidebar.items.subscription', to: '/wholesaler/subscription', icon: ReceiptText },
        ],
      },
    ],
  },
  super_admin: {
    role: 'super_admin',
    workspaceLabel: 'Platform Administration',
    entityLabel: 'PLATFORM',
    entityLabelKey: 'common:entities.platform',
    basePath: '/admin',
    sections: [
      {
        title: 'OPERATIONS',
        titleKey: 'common:sidebar.sections.operations',
        items: [
          { label: 'Overview', labelKey: 'common:sidebar.items.overview', to: '/admin', icon: LayoutDashboard },
          { label: 'Order Monitoring', labelKey: 'common:sidebar.items.orderMonitoring', to: '/admin/orders', icon: Activity },
          { label: 'Offer Moderation', labelKey: 'common:sidebar.items.offerModeration', to: '/admin/moderation', icon: PackageCheck },
          { label: 'Categories', labelKey: 'common:sidebar.items.categories', to: '/admin/categories', icon: FolderTree },
        ],
      },
      {
        title: 'ACCOUNTS',
        titleKey: 'common:sidebar.sections.accounts',
        items: [
          { label: 'Retailers', labelKey: 'common:sidebar.items.retailers', to: '/admin/retailers', icon: Users },
          { label: 'Wholesalers', labelKey: 'common:sidebar.items.wholesalers', to: '/admin/wholesalers', icon: Building2 },
          { label: 'Supplier Verification', labelKey: 'common:sidebar.items.supplierVerification', to: '/admin/verifications', icon: ShieldCheck },
        ],
      },
      {
        title: 'FINANCE & DISPUTES',
        titleKey: 'common:sidebar.sections.financeDisputes',
        items: [
          { label: 'Payments', labelKey: 'common:sidebar.items.payments', to: '/admin/payments', icon: ReceiptText },
          { label: 'Refunds', labelKey: 'common:sidebar.items.refunds', to: '/admin/refunds', icon: History },
          { label: 'Complaints', labelKey: 'common:sidebar.items.complaints', to: '/admin/complaints', icon: MessageSquareWarning },
          { label: 'Subscriptions', labelKey: 'common:sidebar.items.subscriptions', to: '/admin/subscriptions', icon: ClipboardList },
          { label: 'Commissions', labelKey: 'common:sidebar.items.commissions', to: '/admin/commissions', icon: TrendingUp },
        ],
      },
      {
        title: 'SYSTEM',
        titleKey: 'common:sidebar.sections.system',
        items: [
          { label: 'Market Config', labelKey: 'common:sidebar.items.marketConfig', to: '/admin/market', icon: Store },
          { label: 'Audit Logs', labelKey: 'common:sidebar.items.auditLogs', to: '/admin/audit-logs', icon: ShieldCheck },
        ],
      },
    ],
  },
};
