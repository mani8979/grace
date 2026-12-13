import React, { useEffect, useState } from 'react';
import {
  Upload,
  Trash2,
  Edit3,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { MediaRecord } from '../../admin/components/MediaPickerModal';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { usePageMeta } from '../../utils/usePageMeta';

export function AdminMediaPage() {
  usePageMeta({
    title: 'Media Library | Grace SRK Admin',
    description: 'Upload, optimize, preview, organize, replace, and manage website imagery.',
  });

  const { user } = useAdminAuth();
  const [media, setMedia] = useState<MediaRecord[]>([]);
  const [providerInfo, setProviderInfo] = useState({
    storageProvider: 'local',
    cloudinaryConfigured: false,
    maxUploadMb: 4,
  });
  const [category, setCategory] = useState('All');
  const [uploadCategory, setUploadCategory] = useState('property-gallery');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [editing, setEditing] = useState<MediaRecord | null>(null);
  const [editAlt, setEditAlt] = useState('');
  const [editCat, setEditCat] = useState('general');

  const loadMedia = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ category, search });
      const res = await apiRequest<{
        media: MediaRecord[];
        storageProvider: string;
        cloudinaryConfigured: boolean;
        maxUploadMb?: number;
      }>(`/api/admin/media?${qs.toString()}`);
      setMedia(res.media || []);
      setProviderInfo({
        storageProvider: res.storageProvider || 'local',
        cloudinaryConfigured: Boolean(res.cloudinaryConfigured),
        maxUploadMb: Number(res.maxUploadMb || 4),
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to load media.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMedia();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const handleMultiUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    setFeedback(null);
    try {
      let uploadedCount = 0;
      const errors: string[] = [];
      for (const f of Array.from(files)) {
        const fd = new FormData();
        fd.append('files', f);
        fd.append('category', uploadCategory);
        try {
          await apiRequest<{ message: string }>('/api/admin/media/upload', {
            method: 'POST',
            body: fd,
          });
          uploadedCount += 1;
        } catch (err) {
          errors.push(`${f.name}: ${err instanceof Error ? err.message : 'Upload failed'}`);
        }
      }
      if (errors.length > 0 && uploadedCount === 0) {
        setFeedback({ type: 'err', text: errors.join(' | ') });
      } else if (errors.length > 0) {
        setFeedback({
          type: 'err',
          text: `Uploaded ${uploadedCount} image(s). Errors: ${errors.join(' | ')}`,
        });
      } else {
        setFeedback({
          type: 'ok',
          text: `Uploaded ${uploadedCount} optimized WebP image${uploadedCount > 1 ? 's' : ''} cleanly.`,
        });
      }
      await loadMedia();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Upload failed.' });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleReplace = async (item: MediaRecord, file?: File) => {
    if (!file) return;
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest<{ message: string }>(`/api/admin/media/${item._id}/replace`, {
        method: 'POST',
        body: fd,
      });
      setFeedback({ type: 'ok', text: res.message });
      await loadMedia();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Replace failed.' });
    }
  };

  const handleDelete = async (item: MediaRecord) => {
    setFeedback(null);
    if (item.usageCount && item.usageCount > 0) {
      setFeedback({
        type: 'err',
        text: `Cannot delete "${item.originalName}" — currently used in: ${item.usedIn?.join(', ')}. Unlink it first.`,
      });
      return;
    }
    if (!window.confirm(`Delete unused image "${item.originalName}"?`)) return;
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/media/${item._id}`, {
        method: 'DELETE',
      });
      setFeedback({ type: 'ok', text: res.message });
      await loadMedia();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/media/${editing._id}`, {
        method: 'PUT',
        body: JSON.stringify({ altText: editAlt, category: editCat }),
      });
      setFeedback({ type: 'ok', text: res.message });
      setEditing(null);
      await loadMedia();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Save failed.' });
    }
  };

  const canDelete = user?.role === 'Super Admin' || user?.role === 'Admin';

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E2E8EF] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#1264A0]">
            Image Optimization &amp; Storage ({providerInfo.storageProvider === 'cloudinary' ? 'Cloudinary CDN · Auto WebP' : 'Local Disk /uploads/media · WebP'})
          </p>
          <p className="text-[13px] text-[#55565A] mt-0.5">
            Supports JPG, PNG, WebP, and AVIF up to {providerInfo.maxUploadMb}MB per image. Images currently linked to a property, plot, or CMS block are protected from deletion.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={uploadCategory}
            onChange={(e) => setUploadCategory(e.target.value)}
            aria-label="Upload category"
            className="px-3 py-2 border border-[#D4DDE7] text-[13px] bg-white rounded-[2px]"
          >
            <option value="property-cover">Property Cover</option>
            <option value="property-gallery">Gallery</option>
            <option value="layout-map">Layout Plan / Map</option>
            <option value="website-cms">Website Content</option>
            <option value="testimonial">Testimonial</option>
            <option value="general">General</option>
          </select>

          <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px] cursor-pointer">
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            <span>{uploading ? 'Optimizing...' : 'Upload Images'}</span>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={handleMultiUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`p-3.5 border text-[13px] flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-[#F7F9FB] border-[#1264A0]/40 text-[#1C2733]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 text-[#1264A0]" /> : <AlertCircle className="w-4 h-4" />}
            {feedback.text}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="text-[12px] underline cursor-pointer">Close</button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['All', 'property-cover', 'property-gallery', 'layout-map', 'website-cms', 'testimonial', 'general'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-[12px] font-semibold border rounded-[2px] cursor-pointer ${
                category === cat
                  ? 'bg-[#1264A0] text-white border-[#1264A0]'
                  : 'bg-white text-[#55565A] border-[#E2E8EF]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadMedia()}
            placeholder="Search filename or alt..."
            className="px-3 py-1.5 border border-[#D4DDE7] bg-white text-[13px] rounded-[2px]"
          />
          <button type="button" onClick={loadMedia} className="px-3 py-1.5 bg-[#1264A0] text-white text-[12px] font-semibold cursor-pointer">
            Search
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-[#55565A]">
          <Loader2 className="w-5 h-5 animate-spin text-[#1264A0]" />
          Loading media...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {media.map((item) => (
            <div key={item._id} className="bg-white border border-[#E2E8EF] flex flex-col">
              <div className="relative aspect-[16/10] bg-[#F7F9FB] overflow-hidden">
                <img
                  src={item.url}
                  alt={item.altText || item.originalName}
                  className="w-full h-full object-cover"
                />
                {item.usageCount ? (
                  <span
                    title={item.usedIn?.join(', ')}
                    className="absolute top-2 left-2 px-2 py-0.5 bg-[#1264A0] text-white text-[10px] font-semibold"
                  >
                    In Use ({item.usageCount})
                  </span>
                ) : (
                  <span className="absolute top-2 left-2 px-2 py-0.5 bg-white/90 text-[#55565A] text-[10px] font-semibold border border-[#E2E8EF]">
                    Unused
                  </span>
                )}
              </div>

              <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2.5 text-[12px]">
                <div>
                  <p className="font-semibold text-[#1C2733] truncate">{item.originalName}</p>
                  <p className="text-[#55565A] truncate">{item.altText || 'No alt text'}</p>
                  <p className="text-[11px] text-[#55565A]/80 mt-0.5">
                    {Math.round(item.sizeBytes / 1024)} KB {item.width ? `· ${item.width}×${item.height}` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#F0F4F8] gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(item);
                      setEditAlt(item.altText || '');
                      setEditCat(item.category || 'general');
                    }}
                    className="px-2 py-1 border border-[#E2E8EF] text-[#1264A0] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" /> Alt
                  </button>

                  <label className="px-2 py-1 border border-[#E2E8EF] text-[#164B78] inline-flex items-center gap-1 cursor-pointer">
                    <RefreshCw className="w-3 h-3" /> Replace
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      onChange={(e) => handleReplace(item, e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      title={item.usageCount ? 'Protected: In use' : 'Delete image'}
                      className={`p-1.5 border border-[#E2E8EF] cursor-pointer ${
                        item.usageCount ? 'text-[#55565A]/40' : 'text-red-700 hover:border-red-400'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2733]/70 p-4">
          <form onSubmit={handleSaveMeta} className="bg-white border border-[#E2E8EF] max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex justify-between items-center border-b border-[#E2E8EF] pb-3">
              <h3 className="admin-section-heading text-lg text-[#1C2733]">Edit Media Metadata</h3>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Image Alt Text</label>
              <input
                type="text"
                value={editAlt}
                onChange={(e) => setEditAlt(e.target.value)}
                className="w-full px-3 py-2 border border-[#D4DDE7] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Category</label>
              <select
                value={editCat}
                onChange={(e) => setEditCat(e.target.value)}
                className="w-full px-3 py-2 border border-[#D4DDE7] text-[13px] bg-white"
              >
                <option value="property-cover">Property Cover</option>
                <option value="property-gallery">Gallery</option>
                <option value="layout-map">Layout Plan / Map</option>
                <option value="website-cms">Website Content</option>
                <option value="testimonial">Testimonial</option>
                <option value="general">General</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 border border-[#E2E8EF] text-[13px] cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-[#1264A0] text-white text-[13px] font-semibold cursor-pointer">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
