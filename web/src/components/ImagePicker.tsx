import { useState, type ChangeEvent } from 'react';
import { Link2, Upload, X } from 'lucide-react';
import { ApiError, registerImageUrl, uploadMedia } from '../lib/api';

interface ImagePickerProps {
  value?: { id: string; url: string } | null;
  onChange: (media: { id: string; url: string } | null) => void;
  visibility?: 'PUBLIC' | 'PRIVATE';
  label?: string;
}

export function ImagePicker({ value, onChange, visibility = 'PUBLIC', label = 'Image' }: ImagePickerProps) {
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const [urlInput, setUrlInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const media = await uploadMedia(file, visibility);
      onChange({ id: media.id, url: media.url });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const onUseUrl = async () => {
    if (!urlInput.trim()) return;
    setError('');
    setBusy(true);
    try {
      const media = await registerImageUrl(urlInput.trim());
      onChange({ id: media.id, url: media.url });
      setUrlInput('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Invalid image link');
    } finally {
      setBusy(false);
    }
  };

  const allowExternalUrl = visibility === 'PUBLIC';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-700">{label}</span>
        {allowExternalUrl && (
          <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-medium">
            <button
              type="button"
              onClick={() => {
                setMode('upload');
                setError('');
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition ${
                mode === 'upload' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              <Upload className="h-3 w-3" />
              Upload
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('url');
                setError('');
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition ${
                mode === 'url' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              <Link2 className="h-3 w-3" />
              Paste link
            </button>
          </div>
        )}
      </div>

      {value ? (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2">
          <img src={value.url} alt="" className="h-12 w-12 rounded-lg object-cover bg-white" />
          <span className="min-w-0 flex-1 truncate text-xs text-slate-600">{value.url}</span>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            aria-label="Remove image"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : mode === 'upload' ? (
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-3 text-xs font-medium text-slate-600 hover:border-emerald-400 hover:text-emerald-700">
          <Upload className="h-4 w-4" />
          <span>{busy ? 'Uploading…' : 'Choose JPEG, PNG, or WebP (max 8 MB)'}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={onFile} className="hidden" />
        </label>
      ) : (
        <div className="flex gap-2">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.com/photo.jpg"
            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={busy || !urlInput.trim()}
            onClick={() => void onUseUrl()}
            className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Use link'}
          </button>
        </div>
      )}

      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}
