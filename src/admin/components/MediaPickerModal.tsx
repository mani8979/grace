import React, { useEffect, useState } from 'react';
import { Upload, Check, Loader2, Image as ImageIcon } from 'lucide-react';
import { apiRequest } from '../adminApi';
import {
  AdminModal,
  AdminSearchBar,
  AdminBadge,
  adminBtnPrimaryCls,
} from './AdminUI';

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

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      eyebrow="Grace SRK Media Library"
      title={title}
      maxWidthClass="max-w-4xl"
    >
      <div className="px-6 py-3.5 bg-[#F4F7FB] border-b border-[#E4EAF1] flex flex-wrap items-center justify-between gap-3">
        <AdminSearchBar
          value={search}
          onChange={setSearch}
          onSearch={loadMedia}
          placeholder="Search image filename or alt text..."
          buttonLabel="Filter"
          className="flex-1 min-w-[220px] max-w-md"
        />

        <label className={adminBtnPrimaryCls}>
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
        <div className="mx-6 mt-4 rounded-xl px-4 py-3 bg-[#DC4C4C]/8 border border-[#DC4C4C]/30 text-[13px] text-[#992222]">
          {error}
        </div>
      )}

      <div className="p-6">
        {loading ? (
          <div className="py-16 flex flex-col items-center gap-3 text-[#708198] text-[13px]">
            <Loader2 className="w-6 h-6 animate-spin text-[#1677C8]" />
            <span>Loading media library...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center space-y-2.5 text-[#708198]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4F7FB] border border-[#E4EAF1]">
              <ImageIcon className="w-5 h-5 text-[#1677C8]" />
            </div>
            <p className="text-[14px] font-medium text-[#172B42]">No images match your filter</p>
            <p className="text-[12.5px]">Upload a new image above or clear your search query.</p>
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
                className="group text-left rounded-2xl border border-[#E4EAF1] hover:border-[#1677C8] bg-white overflow-hidden shadow-xs hover:shadow-[0_12px_26px_-14px_rgba(22,119,200,0.35)] transition-all cursor-pointer"
              >
                <div className="relative aspect-[16/10] bg-[#F4F7FB] overflow-hidden">
                  <img
                    src={item.url}
                    alt={item.altText || item.originalName}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-[#1677C8] text-white hidden group-hover:flex items-center justify-center shadow-md">
                    <Check className="w-4 h-4" />
                  </span>
                </div>
                <div className="p-3 space-y-1">
                  <p className="text-[12px] font-semibold text-[#172B42] truncate">
                    {item.originalName}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <AdminBadge variant="neutral">{item.category}</AdminBadge>
                    <span className="admin-num text-[10.5px] text-[#708198]">
                      {Math.round(item.sizeBytes / 1024)} KB
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </AdminModal>
  );
}
