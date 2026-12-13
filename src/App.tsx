import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import {
  BarChart3,
  Bell,
  Building2,
  ClipboardCheck,
  Compass,
  CreditCard,
  Flag,
  Heart,
  Layers,
  LayoutDashboard,
  MessageSquare,
  Package,
  PlusCircle,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
  Users,
  Utensils,
} from 'lucide-react';
import { AuthProvider } from '@/contexts/AuthContext';
import { CartProvider } from '@/contexts/CartContext';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { DashboardLayout, type SidebarItem } from '@/components/layout/DashboardLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { PublicLayout } from '@/components/layout/PublicLayout';

// Public pages
import { HomePage } from '@/pages/public/HomePage';
import { ExploreFoodPage } from '@/pages/public/ExploreFoodPage';
import { FoodDetailsPage } from '@/pages/public/FoodDetailsPage';
import { BusinessProfilePage } from '@/pages/public/BusinessProfilePage';
import { CartPage } from '@/pages/public/CartPage';
import { CheckoutPage } from '@/pages/public/CheckoutPage';
import { OrderConfirmationPage } from '@/pages/public/OrderConfirmationPage';
import {
  AboutPage,
  ContactPage,
  ForBusinessesPage,
  HowItWorksPage,
  PrivacyPolicyPage,
  TermsPage,
} from '@/pages/public/StaticPages';

// Auth pages
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';

// Shared
import { NotificationsPage } from '@/pages/shared/NotificationsPage';

// Customer pages
import { CustomerOverviewPage } from '@/pages/customer/CustomerOverviewPage';
import { CustomerOrdersPage } from '@/pages/customer/CustomerOrdersPage';
import { CustomerFavoritesPage } from '@/pages/customer/CustomerFavoritesPage';
import { CustomerReviewsPage } from '@/pages/customer/CustomerReviewsPage';
import { CustomerProfilePage } from '@/pages/customer/CustomerProfilePage';

// Seller pages
import { SellerOverviewPage } from '@/pages/seller/SellerOverviewPage';
import { SellerListingsPage } from '@/pages/seller/SellerListingsPage';
import { SellerFoodFormPage } from '@/pages/seller/SellerFoodFormPage';
import { SellerOrdersPage } from '@/pages/seller/SellerOrdersPage';
import { SellerInventoryPage } from '@/pages/seller/SellerInventoryPage';
import { SellerEarningsPage } from '@/pages/seller/SellerEarningsPage';
import { SellerBusinessProfilePage } from '@/pages/seller/SellerBusinessProfilePage';
import { SellerReviewsPage, SellerSettingsPage } from '@/pages/seller/SellerReviewsPage';

// Admin pages
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage';
import { AdminApprovalsPage } from '@/pages/admin/AdminApprovalsPage';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { AdminListingsPage } from '@/pages/admin/AdminListingsPage';
import { AdminOrdersPage, AdminPaymentsPage } from '@/pages/admin/AdminOrdersPaymentsPage';
import { AdminCategoriesPage } from '@/pages/admin/AdminCategoriesPage';
import { AdminComplaintsPage, AdminReviewsPage } from '@/pages/admin/AdminReviewsComplaintsPage';
import { AdminAnalyticsPage, AdminSettingsPage } from '@/pages/admin/AdminAnalyticsSettingsPage';

const CUSTOMER_SIDEBAR: SidebarItem[] = [
  { label: 'Overview', to: '/customer', icon: LayoutDashboard, end: true },
  { label: 'Explore Food', to: '/explore', icon: Compass },
  { label: 'My Orders', to: '/customer/orders', icon: ShoppingBag },
  { label: 'Favorites', to: '/customer/favorites', icon: Heart },
  { label: 'Notifications', to: '/customer/notifications', icon: Bell },
  { label: 'My Reviews', to: '/customer/reviews', icon: MessageSquare },
  { label: 'Profile Settings', to: '/customer/profile', icon: User },
];

const SELLER_SIDEBAR: SidebarItem[] = [
  { label: 'Overview', to: '/seller', icon: LayoutDashboard, end: true },
  { label: 'My Food Listings', to: '/seller/listings', icon: Utensils },
  { label: 'Add New Food', to: '/seller/add-food', icon: PlusCircle },
  { label: 'Manage Orders', to: '/seller/orders', icon: ClipboardCheck },
  { label: 'Inventory', to: '/seller/inventory', icon: Package },
  { label: 'Sales & Earnings', to: '/seller/earnings', icon: CreditCard },
  { label: 'Reviews', to: '/seller/reviews', icon: MessageSquare },
  { label: 'Business Profile', to: '/seller/business-profile', icon: Store },
  { label: 'Notifications', to: '/seller/notifications', icon: Bell },
  { label: 'Settings', to: '/seller/settings', icon: Settings },
];

const ADMIN_SIDEBAR: SidebarItem[] = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Customers', to: '/admin/customers', icon: Users },
  { label: 'Businesses', to: '/admin/businesses', icon: Building2 },
  { label: 'Business Approvals', to: '/admin/approvals', icon: ShieldCheck },
  { label: 'Food Listings', to: '/admin/listings', icon: Utensils },
  { label: 'Orders', to: '/admin/orders', icon: ShoppingBag },
  { label: 'Payments', to: '/admin/payments', icon: CreditCard },
  { label: 'Categories', to: '/admin/categories', icon: Layers },
  { label: 'Reviews', to: '/admin/reviews', icon: MessageSquare },
  { label: 'Complaints', to: '/admin/complaints', icon: Flag },
  { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
];

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter>
            <Toaster position="top-right" richColors closeButton />
            <Routes>
              {/* Public Website */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/explore" element={<ExploreFoodPage />} />
                <Route path="/food/:id" element={<FoodDetailsPage />} />
                <Route path="/businesses/:slug" element={<BusinessProfilePage />} />
                <Route path="/how-it-works" element={<HowItWorksPage />} />
                <Route path="/for-businesses" element={<ForBusinessesPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/order-confirmation" element={<OrderConfirmationPage />} />

                {/* Auth */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
              </Route>

              {/* Customer Dashboard */}
              <Route
                path="/customer"
                element={
                  <ProtectedRoute allowedRoles={['customer']}>
                    <DashboardLayout
                      portalTitle="Customer Portal"
                      items={CUSTOMER_SIDEBAR}
                      notificationsPath="/customer/notifications"
                    />
                  </ProtectedRoute>
                }
              >
                <Route index element={<CustomerOverviewPage />} />
                <Route path="orders" element={<CustomerOrdersPage />} />
                <Route path="favorites" element={<CustomerFavoritesPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="reviews" element={<CustomerReviewsPage />} />
                <Route path="profile" element={<CustomerProfilePage />} />
              </Route>

              {/* Seller Dashboard */}
              <Route
                path="/seller"
                element={
                  <ProtectedRoute allowedRoles={['seller']}>
                    <DashboardLayout
                      portalTitle="Seller Partner Portal"
                      items={SELLER_SIDEBAR}
                      notificationsPath="/seller/notifications"
                    />
                  </ProtectedRoute>
                }
              >
                <Route index element={<SellerOverviewPage />} />
                <Route path="listings" element={<SellerListingsPage />} />
                <Route path="add-food" element={<SellerFoodFormPage />} />
                <Route path="listings/:id/edit" element={<SellerFoodFormPage />} />
                <Route path="orders" element={<SellerOrdersPage />} />
                <Route path="inventory" element={<SellerInventoryPage />} />
                <Route path="earnings" element={<SellerEarningsPage />} />
                <Route path="reviews" element={<SellerReviewsPage />} />
                <Route path="business-profile" element={<SellerBusinessProfilePage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="settings" element={<SellerSettingsPage />} />
              </Route>

              {/* Admin Dashboard */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <DashboardLayout
                      portalTitle="Administrator Panel"
                      items={ADMIN_SIDEBAR}
                      notificationsPath="/admin/notifications"
                    />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminOverviewPage />} />
                <Route path="customers" element={<AdminUsersPage mode="customers" />} />
                <Route path="businesses" element={<AdminUsersPage mode="sellers" />} />
                <Route path="approvals" element={<AdminApprovalsPage />} />
                <Route path="listings" element={<AdminListingsPage />} />
                <Route path="orders" element={<AdminOrdersPage />} />
                <Route path="payments" element={<AdminPaymentsPage />} />
                <Route path="categories" element={<AdminCategoriesPage />} />
                <Route path="reviews" element={<AdminReviewsPage />} />
                <Route path="complaints" element={<AdminComplaintsPage />} />
                <Route path="analytics" element={<AdminAnalyticsPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
              </Route>

              {/* Catch-all */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
