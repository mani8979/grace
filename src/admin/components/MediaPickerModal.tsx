import React, { useEffect, useState } from 'react';
import { X, Upload, Check, Loader2, Image as ImageIcon } from 'lucide-react';
import { apiRequest } from '../adminApi';

export interface MediaRecord {
  _id: string;
  filename: string;
  originalName: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  width?: number | null;
  height?: number | null;
  altText: string;
  category: string;
  usageCount?: number;
  usedIn?: string[];
  createdAt: string;
}

interface MediaPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (media: MediaRecord) => void;
  onSelectMultiple?: (media: MediaRecord[]) => void;
  multiple?: boolean;
  defaultCategory?: string;
  title?: string;
}

export function MediaPickerModal({
  open,
  onClose,
  onSelect,
  onSelectMultiple,
  multiple = false,
  defaultCategory = 'property-cover',
  title = 'Select or Upload Image',
}: MediaPickerModalProps) {
  const [items, setItems] = useState<MediaRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const loadMedia = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ media: MediaRecord[] }>(
        `/api/admin/media?search=${encodeURIComponent(search)}`
      );
      setItems(data.media || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load media library.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) loadMedia();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      files.forEach((file) => fd.append('files', file));
      fd.append('category', defaultCategory);
      const data = await apiRequest<{ media: MediaRecord[] }>('/api/admin/media/upload', {
        method: 'POST',
        body: fd,
      });
      if (data.media?.length) {
        if (multiple && onSelectMultiple) {
          onSelectMultiple(data.media);
        } else {
          onSelect(data.media[0]);
        }
        onClose();
      }
      await loadMedia();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2733]/70 p-4"
    >
      <div className="bg-white border border-[#E2E8EF] w-full max-w-4xl max-h-[86vh] flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E2E8EF] flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
              Grace SRK Media Library
            </p>
            <h3 className="admin-section-heading text-xl text-[#1C2733]">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#55565A] hover:text-[#1C2733] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-3 bg-[#F7F9FB] border-b border-[#E2E8EF] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadMedia()}
              placeholder="Search image filename or alt text..."
              className="w-full max-w-xs px-3 py-2 bg-white border border-[#D4DDE7] text-[13px] rounded-[2px]"
            />
            <button
              type="button"
              onClick={loadMedia}
              className="px-3 py-2 bg-white border border-[#D4DDE7] text-[13px] font-medium text-[#1C2733] rounded-[2px] cursor-pointer"
            >
              Filter
            </button>
          </div>

          <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px] cursor-pointer">
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            <span>{uploading ? 'Uploading...' : multiple ? 'Upload Image(s)' : 'Upload New Image'}</span>
            <input
              type="file"
              multiple={multiple}
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={handleUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 text-[13px] text-red-800">
            {error}
          </div>
        )}

        <div className="p-6 overflow-y-auto flex-1">
          {loading ? (
            <div className="py-16 text-center text-[#55565A] text-[14px]">
              Loading media library...
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-2 text-[#55565A]">
              <ImageIcon className="w-8 h-8 mx-auto text-[#1264A0]/60" />
              <p className="text-[14px]">No images found. Upload one above.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {items.map((item) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => {
                    onSelect(item);
                    onClose();
                  }}
                  className="group text-left border border-[#E2E8EF] hover:border-[#1264A0] bg-white overflow-hidden transition-colors cursor-pointer"
                >
                  <div className="relative aspect-[16/10] bg-[#F7F9FB] overflow-hidden">
                    <img
                      src={item.url}
                      alt={item.altText || item.originalName}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute top-2 right-2 w-6 h-6 bg-[#1264A0] text-white hidden group-hover:flex items-center justify-center">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="p-2.5">
                    <p className="text-[12px] font-medium text-[#1C2733] truncate">
                      {item.originalName}
                    </p>
                    <p className="text-[11px] text-[#55565A] truncate">{item.category}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
