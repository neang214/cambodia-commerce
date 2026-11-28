import { Link } from 'react-router-dom';
import { User as UserIcon } from 'lucide-react';
import { useSettingsData } from '../hooks/useSettingsData';
import { DisplaySettingsSection } from '../components/settings/DisplaySettingsSection';
import { ProfileSection } from '../components/settings/ProfileSection';
import { SavedPlacesSection } from '../components/settings/SavedPlacesSection';
import { AlertsSection } from '../components/settings/AlertsSection';
import { NotificationsSection } from '../components/settings/NotificationsSection';

export function SettingsPage() {
  const s = useSettingsData();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-zinc-200 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Settings &amp; Account</h1>
        <p className="mt-1 text-sm text-zinc-500">Control display preferences, currency, language, saved places, and price alerts.</p>
      </div>

      {/* Display & Regional Controls */}
      <DisplaySettingsSection />

      {s.loading ? (
        <div className="h-40 animate-pulse rounded-md bg-zinc-200/70" />
      ) : !s.user ? (
        <section className="rounded-xl border border-zinc-200/90 bg-white p-6 text-center">
          <UserIcon className="mx-auto h-8 w-8 text-zinc-300" />
          <p className="mt-2 text-sm text-zinc-500">Sign in to manage your profile, saved locations, price alerts, and notifications.</p>
          <Link
            to="/auth"
            className="mt-4 inline-block rounded-md bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Sign in or Register
          </Link>
        </section>
      ) : (
        <>
          {/* Profile */}
          <ProfileSection
            user={s.user}
            onLogout={() => void s.logout()}
            displayName={s.displayName}
            onDisplayNameChange={s.setDisplayName}
            avatar={s.avatar}
            onAvatarChange={s.setAvatar}
            isSaving={s.saveProfile.isPending}
            onSave={() => s.saveProfile.mutate()}
            profileMsg={s.profileMsg}
          />

          {/* Saved Locations */}
          <SavedPlacesSection
            locLabel={s.locLabel}
            onLocLabelChange={s.setLocLabel}
            onSubmit={s.saveCurrentLocation}
            isSaving={s.addLocation.isPending}
            locError={s.locError}
            locations={s.locations.data?.data}
            onDelete={(id) => s.deleteLocation.mutate(id)}
          />

          {/* Price & Restock Alerts */}
          <AlertsSection alerts={s.alerts.data?.data} onDelete={(id) => s.deleteAlert.mutate(id)} />

          {/* Notifications */}
          <NotificationsSection
            notifications={s.notifications.data?.data}
            unreadCount={s.notifications.data?.unreadCount ?? 0}
            onMarkAllRead={() => s.markAllRead.mutate()}
          />
        </>
      )}
    </div>
  );
}
