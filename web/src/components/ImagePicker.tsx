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
        <span className="text-xs font-medium text-[var(--text-secondary)]">{label}</span>
        {allowExternalUrl && (
          <div className="flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setMode('upload');
                setError('');
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors ${
                mode === 'upload' ? 'bg-[var(--bg-card)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
              Upload
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('url');
                setError('');
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors ${
                mode === 'url' ? 'bg-[var(--bg-card)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              Paste link
            </button>
          </div>
        )}
      </div>

      {value ? (
        <div className="flex items-center gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-2">
          <img src={value.url} alt="" className="h-12 w-12 rounded-md bg-[var(--bg-card)] object-cover" />
          <span className="min-w-0 flex-1 truncate text-xs text-[var(--text-muted)]">{value.url}</span>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
            aria-label="Remove image"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      ) : mode === 'upload' ? (
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--border-hairline)] bg-[var(--bg-raised)]/40 px-4 py-3 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-ink)]">
          <Upload className="h-4 w-4" strokeWidth={1.5} />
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
            className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
          />
          <button
            type="button"
            disabled={busy || !urlInput.trim()}
            onClick={() => void onUseUrl()}
            className="h-9 rounded-lg bg-[var(--text-primary)] px-3 text-xs font-medium text-[var(--bg-card)] hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Use link'}
          </button>
        </div>
      )}

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}
