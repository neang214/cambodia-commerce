import { useState } from 'react';
import { Building2, Check, Flag, History, PackageCheck, ShieldAlert, ShieldCheck, Sliders, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ModerationProductsTab } from '../components/admin/ModerationProductsTab';
import { ModerationMerchantsTab } from '../components/admin/ModerationMerchantsTab';
import { ModerationVerificationsTab } from '../components/admin/ModerationVerificationsTab';
import { ModerationReportsTab } from '../components/admin/ModerationReportsTab';
import { AdminUsersTab } from '../components/admin/AdminUsersTab';
import { AdminCatalogFxTab } from '../components/admin/AdminCatalogFxTab';
import { AdminAuditTab } from '../components/admin/AdminAuditTab';

type AdminTab = 'products' | 'merchants' | 'verifications' | 'reports' | 'users' | 'catalog' | 'audit';

export function AdminPage() {
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<AdminTab>('products');
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  if (loading) return <div className="h-64 animate-pulse rounded-xl bg-zinc-200/70" />;

  const isAdmin = user?.role === 'ADMIN';
  const isMod = user?.role === 'MODERATOR' || isAdmin;

  if (!user || !isMod) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-zinc-200 bg-white p-10 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-zinc-300" />
        <h1 className="mt-3 text-lg font-bold text-zinc-900">Restricted area</h1>
        <p className="mt-1 text-sm text-zinc-500">Moderator or Admin permissions are required to access this console.</p>
      </div>
    );
  }

  const tabs: { key: AdminTab; label: string; icon: typeof PackageCheck; adminOnly?: boolean }[] = [
    { key: 'products', label: 'Pending Products', icon: PackageCheck },
    { key: 'merchants', label: 'Merchants', icon: Building2 },
    { key: 'verifications', label: 'Verifications', icon: ShieldCheck },
    { key: 'reports', label: 'Reports', icon: Flag },
    { key: 'users', label: 'Users', icon: Users, adminOnly: true },
    { key: 'catalog', label: 'Catalog & FX', icon: Sliders },
    { key: 'audit', label: 'Audit Logs', icon: History, adminOnly: true },
  ];

  return (
    <div className="space-y-5">
      <div className="border-b border-zinc-200 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Moderation &amp; Admin</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Review submissions, verify businesses, resolve reports, and manage live exchange rates.
        </p>
      </div>

      {toast && (
        <div className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white">
          <Check className="h-3.5 w-3.5 text-teal-400" />
          {toast}
        </div>
      )}

      <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-zinc-200 text-xs font-semibold">
        {tabs
          .filter((t) => !t.adminOnly || isAdmin)
          .map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-4 py-2.5 transition-colors ${
                tab === key ? 'border-teal-700 text-teal-700' : 'border-transparent text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
      </div>

      {tab === 'products' && <ModerationProductsTab onToast={showToast} />}
      {tab === 'merchants' && <ModerationMerchantsTab onToast={showToast} />}
      {tab === 'verifications' && <ModerationVerificationsTab onToast={showToast} />}
      {tab === 'reports' && <ModerationReportsTab onToast={showToast} />}
      {tab === 'users' && isAdmin && <AdminUsersTab currentUserId={user.id} onToast={showToast} />}
      {tab === 'catalog' && <AdminCatalogFxTab isAdmin={isAdmin} onToast={showToast} />}
      {tab === 'audit' && isAdmin && <AdminAuditTab />}
    </div>
  );
}
