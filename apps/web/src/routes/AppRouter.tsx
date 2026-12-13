import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QuickAddProvider } from '../components/marketplace/QuickAddProvider';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { PublicLayout } from '../components/layout/PublicLayout';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';
import { SupplierRegistrationPage } from '../pages/auth/SupplierRegistrationPage';
import { AdminAuditLogsPage } from '../pages/dashboard/AdminAuditLogsPage';
import { AdminBillingPage } from '../pages/dashboard/AdminBillingPage';
import { AdminCategoriesPage } from '../pages/dashboard/AdminCategoriesPage';
import { AdminComplaintsPage } from '../pages/dashboard/AdminComplaintsPage';
import { AdminDashboard } from '../pages/dashboard/AdminDashboard';
import { AdminMarketConfigPage } from '../pages/dashboard/AdminMarketConfigPage';
import { AdminModerationPage } from '../pages/dashboard/AdminModerationPage';
import { AdminOrdersPage } from '../pages/dashboard/AdminOrdersPage';
import { AdminPaymentsPage } from '../pages/dashboard/AdminPaymentsPage';
import { AdminUsersPage } from '../pages/dashboard/AdminUsersPage';
import { BusinessProfilePage } from '../pages/dashboard/BusinessProfilePage';
import { OrderDetailPage } from '../pages/dashboard/OrderDetailPage';
import { OrderInvoicePage } from '../pages/dashboard/OrderInvoicePage';
import { OrdersListPage } from '../pages/dashboard/OrdersListPage';
import { ProductDetailComparePage } from '../pages/dashboard/ProductDetailComparePage';
import { RetailerCartPage } from '../pages/dashboard/RetailerCartPage';
import { RetailerCataloguePage } from '../pages/dashboard/RetailerCataloguePage';
import { RetailerCheckoutPage } from '../pages/dashboard/RetailerCheckoutPage';
import { RetailerDashboard } from '../pages/dashboard/RetailerDashboard';
import { RetailerNotificationsPage } from '../pages/dashboard/RetailerNotificationsPage';
import { RetailerPaymentResultPage } from '../pages/dashboard/RetailerPaymentResultPage';
import { RetailerSavedSuppliersPage } from '../pages/dashboard/RetailerSavedSuppliersPage';
import { SupplierProfileViewPage } from '../pages/dashboard/SupplierProfileViewPage';
import { WholesalerDashboard } from '../pages/dashboard/WholesalerDashboard';
import { WholesalerInventoryPage } from '../pages/dashboard/WholesalerInventoryPage';
import { WholesalerOfferFormPage } from '../pages/dashboard/WholesalerOfferFormPage';
import { WholesalerOffersPage } from '../pages/dashboard/WholesalerOffersPage';
import { WholesalerSalesHistoryPage } from '../pages/dashboard/WholesalerSalesHistoryPage';
import { WholesalerSubscriptionPage } from '../pages/dashboard/WholesalerSubscriptionPage';
import { WholesalerVerificationPage } from '../pages/dashboard/WholesalerVerificationPage';
import { WholesalerVerificationStatusPage } from '../pages/dashboard/WholesalerVerificationStatusPage';
import { AboutPage } from '../pages/public/AboutPage';
import { ContactPage } from '../pages/public/ContactPage';
import { HomePage } from '../pages/public/HomePage';
import { HowItWorksPage } from '../pages/public/HowItWorksPage';
import { ProtectedRoute } from './ProtectedRoute';

/** Reset scroll on path change (not on query-string changes such as filters). */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <QuickAddProvider>
      <Routes>
        {/* Public Storefront & Auth */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/marketplace" element={<RetailerCataloguePage mode="public" />} />
          <Route path="/marketplace/products/:id" element={<ProductDetailComparePage mode="public" />} />
          <Route path="/marketplace/suppliers/:id" element={<SupplierProfileViewPage mode="public" />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/supplier-registration" element={<SupplierRegistrationPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>

        {/* Retailer Console */}
        <Route
          path="/retailer"
          element={
            <ProtectedRoute allowedRoles={['retailer']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<RetailerDashboard />} />
          <Route path="catalogue" element={<RetailerCataloguePage />} />
          <Route path="compare" element={<RetailerCataloguePage />} />
          <Route path="products/:id" element={<ProductDetailComparePage />} />
          <Route path="suppliers" element={<RetailerSavedSuppliersPage />} />
          <Route path="suppliers/:id" element={<SupplierProfileViewPage />} />
          <Route path="cart" element={<RetailerCartPage />} />
          <Route path="checkout/:supplierId" element={<RetailerCheckoutPage />} />
          <Route path="payment-result/:gatewaySessionId" element={<RetailerPaymentResultPage />} />
          <Route path="orders" element={<OrdersListPage scope="retailer" mode="active" />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="orders/:id/invoice" element={<OrderInvoicePage />} />
          <Route path="history" element={<OrdersListPage scope="retailer" mode="history" />} />
          <Route path="notifications" element={<RetailerNotificationsPage />} />
          <Route path="profile" element={<BusinessProfilePage />} />
        </Route>

        {/* Wholesaler Console */}
        <Route
          path="/wholesaler"
          element={
            <ProtectedRoute allowedRoles={['wholesaler']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<WholesalerDashboard />} />
          <Route path="products" element={<WholesalerOffersPage />} />
          <Route path="products/new" element={<WholesalerOfferFormPage />} />
          <Route path="products/:id/edit" element={<WholesalerOfferFormPage />} />
          <Route path="inventory" element={<WholesalerInventoryPage />} />
          <Route path="orders" element={<OrdersListPage scope="wholesaler" mode="active" />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="orders/:id/invoice" element={<OrderInvoicePage />} />
          <Route path="sales" element={<WholesalerSalesHistoryPage />} />
          <Route path="profile" element={<BusinessProfilePage />} />
          <Route path="verification" element={<WholesalerVerificationStatusPage />} />
          <Route path="subscription" element={<WholesalerSubscriptionPage />} />
        </Route>

        {/* Super Admin Console */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['super_admin']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="retailers" element={<AdminUsersPage role="retailer" />} />
          <Route path="wholesalers" element={<AdminUsersPage role="wholesaler" />} />
          <Route path="verifications" element={<WholesalerVerificationPage />} />
          <Route path="moderation" element={<AdminModerationPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="orders/:id/invoice" element={<OrderInvoicePage />} />
          <Route path="payments" element={<AdminPaymentsPage />} />
          <Route path="refunds" element={<AdminPaymentsPage defaultStatus="refund_pending" />} />
          <Route path="complaints" element={<AdminComplaintsPage />} />
          <Route path="subscriptions" element={<AdminBillingPage section="subscriptions" />} />
          <Route path="commissions" element={<AdminBillingPage section="commissions" />} />
          <Route path="market" element={<AdminMarketConfigPage />} />
          <Route path="audit-logs" element={<AdminAuditLogsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </QuickAddProvider>
    </BrowserRouter>
  );
}
