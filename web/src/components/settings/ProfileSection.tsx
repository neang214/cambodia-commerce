import { Check, LogOut, User as UserIcon } from 'lucide-react';
import { ImagePicker } from '../ImagePicker';
import type { AvatarRef } from '../../hooks/useSettingsData';
import type { User } from '../../types/api';

interface ProfileSectionProps {
  user: User;
  onLogout: () => void;
  displayName: string;
  onDisplayNameChange: (value: string) => void;
  avatar: AvatarRef | null;
  onAvatarChange: (avatar: AvatarRef | null) => void;
  isSaving: boolean;
  onSave: () => void;
  profileMsg: string;
}

export function ProfileSection({
  user,
  onLogout,
  displayName,
  onDisplayNameChange,
  avatar,
  onAvatarChange,
  isSaving,
  onSave,
  profileMsg,
}: ProfileSectionProps) {
  return (
    <section className="space-y-4 rounded-md border border-[#E4DDD0] bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-[#6B6258]">
          <UserIcon className="h-4 w-4 text-[#B84A27]" />
          Account Profile
        </h2>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4DDD0] px-3 py-1.5 text-xs font-medium text-[#3D3730] hover:bg-[#FAF8F4]"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label className="block text-xs font-medium text-[#3D3730]">Display name</label>
          <input
            value={displayName}
            onChange={(e) => onDisplayNameChange(e.target.value)}
            className="w-full rounded-md border border-[#E4DDD0] px-3 py-2 text-sm focus:border-[#B84A27] focus:outline-none"
          />
          <div className="text-xs text-[#6B6258]">
            Phone: <span className="font-medium text-[#3D3730]">{user.phone ?? '—'}</span> · Role:{' '}
            <span className="font-medium text-[#3D3730]">{user.role}</span>
          </div>
        </div>
        <ImagePicker value={avatar} onChange={onAvatarChange} label="Avatar (upload or paste link)" />
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={isSaving}
          onClick={onSave}
          className="rounded-md bg-[#181614] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {isSaving ? 'Saving…' : 'Save profile'}
        </button>
        {profileMsg && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B84A27]">
            <Check className="h-3.5 w-3.5" />
            {profileMsg}
          </span>
        )}
      </div>
    </section>
  );
}
