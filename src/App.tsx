import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import Layout from "@/components/layout/Layout";
import Home from "@/pages/Home";
import NotFound from "@/pages/NotFound";

// Route code-splitting: Secondary public pages lazy-loaded on demand
const Product = lazy(() => import("@/pages/Product"));
const Selections = lazy(() => import("@/pages/Selections"));
const Connect = lazy(() => import("@/pages/Connect"));
const CategoriesPage = lazy(() => import("@/pages/CategoriesPage"));
const TrendingPage = lazy(() => import("@/pages/TrendingPage"));

// Admin System (Code-split with React.lazy so customer bundle stays tiny and loads instantly)
import { AdminAuthProvider } from "@/lib/admin-auth";
import ProtectedRoute from "@/components/admin/ProtectedRoute";
import AdminLayout from "@/components/admin/AdminLayout";

const AdminLogin = lazy(() => import("@/pages/admin/AdminLogin"));
const AdminOverview = lazy(() => import("@/pages/admin/AdminOverview"));
const AdminOrders = lazy(() => import("@/pages/admin/AdminOrders"));
const AdminProducts = lazy(() => import("@/pages/admin/AdminProducts"));
const AdminPacks = lazy(() => import("@/pages/admin/AdminPacks"));
const AdminSettings = lazy(() => import("@/pages/admin/AdminSettings"));
const AdminBulkUpload = lazy(() => import("@/pages/admin/AdminBulkUpload"));

export default function App() {
  return (
    <AdminAuthProvider>
      <Suspense fallback={<div className="min-h-screen bg-[#08080c] flex items-center justify-center text-white/50 text-sm">Loading...</div>}>
        <Routes>
          {/* Public Storefront Routes */}
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/shop" element={<Home />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/trending" element={<TrendingPage />} />
            <Route path="/product/:id" element={<Product />} />
            <Route path="/selections" element={<Selections />} />
            <Route path="/connect" element={<Connect />} />
          </Route>

          {/* Admin Authentication Route */}
          <Route path="/admin/login" element={<AdminLogin />} />

          {/* Protected Admin Routes */}
          <Route path="/admin" element={<ProtectedRoute />}>
            <Route element={<AdminLayout />}>
              <Route index element={<AdminOverview />} />
              <Route path="orders" element={<AdminOrders />} />
              <Route path="products" element={<AdminProducts />} />
              <Route path="packs" element={<AdminPacks />} />
              <Route path="bin" element={<AdminProducts defaultView="bin" />} />
              <Route path="archive" element={<AdminProducts defaultView="bin" />} />
              <Route path="products/import" element={<AdminBulkUpload />} />
              <Route path="bulk-upload" element={<AdminBulkUpload />} />
              <Route path="analytics" element={<Navigate to="/admin" replace />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>
          </Route>

          {/* Fallback 404 */}
          <Route element={<Layout />}>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
      <Toaster theme="dark" position="top-center" />
    </AdminAuthProvider>
  );
}
