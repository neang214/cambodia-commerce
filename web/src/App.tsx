import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ProductPage } from './pages/ProductPage';
import { NearbyPage } from './pages/NearbyPage';
import { BranchPage } from './pages/BranchPage';
import { ChatPage } from './pages/ChatPage';
import { MerchantPage } from './pages/MerchantPage';
import { SettingsPage } from './pages/SettingsPage';
import { AccountPage } from './pages/AccountPage';
import { AuthPage } from './pages/AuthPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/products/:idOrSlug" element={<ProductPage />} />
                <Route path="/nearby" element={<NearbyPage />} />
                <Route path="/branches/:idOrSlug" element={<BranchPage />} />
                <Route path="/chat" element={<ChatPage />} />
                <Route path="/merchant" element={<MerchantPage />} />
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
          </BrowserRouter>
        </AuthProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  );
}
