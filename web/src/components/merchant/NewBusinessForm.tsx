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
    <form onSubmit={onSubmit} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs md:grid-cols-2">
      <div className="min-w-0 space-y-2">
        <label className="block text-xs font-medium text-slate-700">Business name</label>
        <input
          required
          value={businessName}
          onChange={(e) => onBusinessNameChange(e.target.value)}
          placeholder="e.g. Phnom Penh Organic"
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {isPending ? 'Creating…' : 'Create business'}
        </button>
      </div>
      <ImagePicker value={logo} onChange={onLogoChange} label="Business logo (optional)" />
    </form>
  );
}
