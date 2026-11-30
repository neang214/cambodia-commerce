import type { FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { ImagePicker } from '../ImagePicker';
import type { MediaRef } from '../../hooks/useMerchantCenter';

interface NewBusinessFormProps {
  businessName: string;
  onBusinessNameChange: (value: string) => void;
  logo: MediaRef | null;
  onLogoChange: (logo: MediaRef | null) => void;
  isPending: boolean;
  onSubmit: (e: FormEvent) => void;
}

export function NewBusinessForm({ businessName, onBusinessNameChange, logo, onLogoChange, isPending, onSubmit }: NewBusinessFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="grid gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 md:grid-cols-2"
    >
      <div className="min-w-0 space-y-3">
        <label className="block text-xs font-medium text-[var(--text-secondary)]">Business name</label>
        <input
          required
          value={businessName}
          onChange={(e) => onBusinessNameChange(e.target.value)}
          placeholder="Phnom Penh Organic"
          className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 text-xs font-medium text-white hover:bg-[#0D5E57] disabled:opacity-50"
        >
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          {isPending ? 'Creating…' : 'Create business'}
        </button>
      </div>
      <ImagePicker value={logo} onChange={onLogoChange} label="Business logo (optional)" />
    </form>
  );
}
