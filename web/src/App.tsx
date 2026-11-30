import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { CompareBasketProvider } from './context/CompareBasketContext';
import { FavoritesProvider } from './context/FavoritesContext';
import { Layout } from './components/Layout';
import { MerchantLayout } from './components/merchant/MerchantLayout';
import { AdminLayout } from './components/admin/AdminLayout';
import { HomePage } from './pages/HomePage';

const ProductPage = lazy(() => import('./pages/ProductPage').then((m) => ({ default: m.ProductPage })));
const NearbyPage = lazy(() => import('./pages/NearbyPage').then((m) => ({ default: m.NearbyPage })));
const BranchPage = lazy(() => import('./pages/BranchPage').then((m) => ({ default: m.BranchPage })));
const ChatPage = lazy(() => import('./pages/ChatPage').then((m) => ({ default: m.ChatPage })));
const MerchantPage = lazy(() => import('./pages/MerchantPage').then((m) => ({ default: m.MerchantPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const AccountPage = lazy(() => import('./pages/AccountPage').then((m) => ({ default: m.AccountPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const ComparePage = lazy(() => import('./pages/ComparePage').then((m) => ({ default: m.ComparePage })));
const SavedPage = lazy(() => import('./pages/SavedPage').then((m) => ({ default: m.SavedPage })));
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 2 * 60_000, gcTime: 10 * 60_000, retry: 1, refetchOnWindowFocus: false },
  },
});

function PageFallback() {
  return <div className="h-64 rounded-xl bg-[var(--bg-raised)]" />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <CompareBasketProvider>
          <FavoritesProvider>
            <AuthProvider>
              <BrowserRouter>
                <Suspense fallback={<PageFallback />}>
                  <Routes>
                    <Route element={<Layout />}>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/products/:idOrSlug" element={<ProductPage />} />
                      <Route path="/compare" element={<ComparePage />} />
                      <Route path="/saved" element={<SavedPage />} />
                      <Route path="/nearby" element={<NearbyPage />} />
                      <Route path="/branches/:idOrSlug" element={<BranchPage />} />
                      <Route path="/chat" element={<ChatPage />} />
                      <Route path="/account" element={<AccountPage />} />
                      <Route path="/settings" element={<SettingsPage />} />
                      <Route path="/auth" element={<AuthPage />} />
                      <Route
                        path="*"
                        element={
                          <div className="mx-auto max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-center">
                            <div className="tabular text-3xl font-medium text-[var(--text-primary)]">404</div>
                            <p className="mt-2 text-sm text-[var(--text-muted)]">This page could not be found</p>
                            <Link
                              to="/"
                              className="mt-5 inline-flex h-9 items-center rounded-lg bg-[#1A73E8] px-5 text-xs font-medium text-white hover:bg-[#1558D6]"
                            >
                              Back to home
                            </Link>
                          </div>
                        }
                      />
                    </Route>

                    <Route path="/merchant" element={<MerchantLayout />}>
                      <Route index element={<MerchantPage />} />
                      <Route path=":section" element={<MerchantPage />} />
                    </Route>

                    <Route path="/admin" element={<AdminLayout />}>
                      <Route index element={<AdminPage />} />
                      <Route path=":section" element={<AdminPage />} />
                    </Route>
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </AuthProvider>
          </FavoritesProvider>
        </CompareBasketProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  );
}
