import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { CompareBasketProvider } from './context/CompareBasketContext';
import { FavoritesProvider } from './context/FavoritesContext';
import { Layout } from './components/Layout';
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
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 2 * 60_000, gcTime: 10 * 60_000, retry: 1, refetchOnWindowFocus: false },
  },
});

function PageFallback() {
  return <div className="h-64 animate-pulse rounded-xl bg-zinc-200/70" />;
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
                      <Route path="/nearby" element={<NearbyPage />} />
                      <Route path="/branches/:idOrSlug" element={<BranchPage />} />
                      <Route path="/chat" element={<ChatPage />} />
                      <Route path="/merchant" element={<MerchantPage />} />
                      <Route path="/admin" element={<AdminPage />} />
                      <Route path="/account" element={<AccountPage />} />
                      <Route path="/settings" element={<SettingsPage />} />
                      <Route path="/auth" element={<AuthPage />} />
                      <Route
                        path="*"
                        element={
                          <div className="mx-auto max-w-md rounded-xl border border-zinc-200 bg-white p-10 text-center">
                            <div className="tabular text-3xl font-bold text-zinc-900">404</div>
                            <p className="mt-2 text-sm text-zinc-500">This page could not be found.</p>
                            <Link
                              to="/"
                              className="mt-5 inline-block rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
                            >
                              Back to home
                            </Link>
                          </div>
                        }
                      />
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
