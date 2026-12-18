import React, { useEffect, useState } from 'react';
import {
  Upload,
  Trash2,
  Edit3,
  RefreshCw,
  Loader2,
  LayoutGrid,
  List,
  Image as ImageIcon,
  Cloud,
  HardDrive,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { MediaRecord } from '../../admin/components/MediaPickerModal';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { usePageMeta } from '../../utils/usePageMeta';
import {
  AdminBadge,
  AdminConfirmDialog,
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
  AdminModal,
  AdminPageBanner,
  AdminSearchBar,
  adminBtnPrimaryCls,
  adminBtnSecondaryCls,
  adminCardCls,
  adminIconBtnCls,
  adminInputCls,
  adminLabelCls,
  adminSelectCls,
} from '../../admin/components/AdminUI';

const CATEGORIES = [
  'All',
  'property-cover',
  'property-gallery',
  'layout-map',
  'website-cms',
  'testimonial',
  'general',
] as const;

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
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [editing, setEditing] = useState<MediaRecord | null>(null);
  const [editAlt, setEditAlt] = useState('');
  const [editCat, setEditCat] = useState('general');

  const [deleteTarget, setDeleteTarget] = useState<MediaRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  const uploadFileList = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;
    setUploading(true);
    setFeedback(null);
    try {
      let uploadedCount = 0;
      const errors: string[] = [];
      for (const f of fileArray) {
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
          text: `Uploaded ${uploadedCount} optimized image${uploadedCount > 1 ? 's' : ''} cleanly.`,
        });
      }
      await loadMedia();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Upload failed.' });
    } finally {
      setUploading(false);
    }
  };

  const handleMultiUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      await uploadFileList(e.target.files);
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

  const requestDelete = (item: MediaRecord) => {
    setFeedback(null);
    if (item.usageCount && item.usageCount > 0) {
      setFeedback({
        type: 'err',
        text: `Cannot delete "${item.originalName}" — currently used in: ${item.usedIn?.join(', ')}. Unlink it first.`,
      });
      return;
    }
    setDeleteTarget(item);
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/media/${deleteTarget._id}`, {
        method: 'DELETE',
      });
      setFeedback({ type: 'ok', text: res.message });
      setDeleteTarget(null);
      await loadMedia();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Delete failed.' });
    } finally {
      setDeleting(false);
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
  const isCloudinary = providerInfo.storageProvider === 'cloudinary';

  return (
    <div className="space-y-6">
      <AdminPageBanner
        eyebrow="Asset Storage & CDN"
        title="Media Library & Image Manager"
        description={`Supports JPG, PNG, WebP, and AVIF up to ${providerInfo.maxUploadMb} MB per image. Active assets referenced across properties or website sections are delete-protected.`}
        meta={
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white">
              {isCloudinary ? (
                <Cloud className="w-3.5 h-3.5 text-[#8CD6FF]" />
              ) : (
                <HardDrive className="w-3.5 h-3.5 text-[#8CD6FF]" />
              )}
              {isCloudinary ? 'Cloudinary CDN Active' : 'Local /uploads/media'}
            </span>
            <span className="admin-num inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white">
              {media.length} Visible Assets
            </span>
          </>
        }
      />

      {/* Drag & Drop Upload Console */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={async (e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files?.length) {
            await uploadFileList(e.dataTransfer.files);
          }
        }}
        className={`${adminCardCls} p-5 transition-all ${
          isDragging ? 'border-[#1677C8] ring-4 ring-[#32A5E8]/20 bg-[#F4F7FB]' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#1677C8]/12 text-[#1677C8]">
              <Upload className="w-5 h-5" />
            </span>
            <div>
              <p className="text-[14px] font-semibold text-[#172B42]">
                Drag &amp; drop images here or upload from your computer
              </p>
              <p className="text-[12px] text-[#708198] mt-0.5">
                Assign a library category before uploading to keep property covers, galleries, and CMS imagery organized.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value)}
              aria-label="Upload category"
              className={`${adminSelectCls} w-auto min-w-[175px]`}
            >
              <option value="property-cover">Property Cover</option>
              <option value="property-gallery">Gallery</option>
              <option value="layout-map">Layout Plan / Map</option>
              <option value="website-cms">Website Content</option>
              <option value="testimonial">Testimonial</option>
              <option value="general">General</option>
            </select>

            <label className={adminBtnPrimaryCls}>
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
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
      </div>

      <AdminFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* Category Filter Pills + Search + Grid/List Toggle */}
      <div className={`${adminCardCls} p-4 flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-[12px] font-semibold rounded-xl border transition-colors cursor-pointer ${
                category === cat
                  ? 'bg-gradient-to-r from-[#12345A] to-[#1677C8] text-white border-transparent shadow-xs'
                  : 'bg-[#F4F7FB] text-[#708198] border-[#E4EAF1] hover:text-[#172B42]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end min-w-[260px]">
          <AdminSearchBar
            value={search}
            onChange={setSearch}
            onSearch={loadMedia}
            placeholder="Search filename or alt..."
            className="w-full sm:w-64"
          />

          <div className="inline-flex rounded-xl border border-[#E4EAF1] bg-[#F4F7FB] p-1 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-[#12345A] shadow-xs'
                  : 'text-[#708198] hover:text-[#172B42]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-[#12345A] shadow-xs'
                  : 'text-[#708198] hover:text-[#172B42]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List
            </button>
          </div>
        </div>
      </div>

      {/* Media Content */}
      {loading ? (
        <div className={adminCardCls}>
          <AdminLoadingState label="Loading media library..." />
        </div>
      ) : media.length === 0 ? (
        <div className={adminCardCls}>
          <AdminEmptyState
            icon={ImageIcon}
            title="No media assets found"
            description="Upload new images or clear active category/search filters."
          />
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {media.map((item) => (
            <div
              key={item._id}
              className={`${adminCardCls} overflow-hidden flex flex-col justify-between group hover:border-[#32A5E8]/65 transition-all`}
            >
              <div>
                <div className="relative aspect-[16/10] bg-[#F4F7FB] overflow-hidden">
                  <img
                    src={item.url}
                    alt={item.altText || item.originalName}
                    className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
                  />
                  <div className="absolute top-2.5 left-2.5">
                    {item.usageCount ? (
                      <span title={item.usedIn?.join(', ')}>
                        <AdminBadge variant="blue" className="bg-[#12345A] text-white border-none">
                          In Use ({item.usageCount})
                        </AdminBadge>
                      </span>
                    ) : (
                      <AdminBadge variant="neutral" className="bg-white/95">
                        Unused
                      </AdminBadge>
                    )}
                  </div>
                </div>

                <div className="p-4 space-y-1.5">
                  <p className="font-semibold text-[13px] text-[#172B42] truncate">
                    {item.originalName}
                  </p>
                  <p className="text-[12px] text-[#708198] truncate">
                    {item.altText || 'No alt text added'}
                  </p>
                  <div className="admin-num flex items-center justify-between text-[11px] text-[#708198] pt-1">
                    <AdminBadge variant="neutral">{item.category}</AdminBadge>
                    <span>
                      {Math.round(item.sizeBytes / 1024)} KB{' '}
                      {item.width ? `· ${item.width}×${item.height}` : ''}
                    </span>
                  </div>
                </div>
              </div>

              <div className="px-4 py-3 bg-[#F4F7FB]/70 border-t border-[#E4EAF1] flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(item);
                    setEditAlt(item.altText || '');
                    setEditCat(item.category || 'general');
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-[#E4EAF1] bg-white hover:border-[#1677C8] text-[#12345A] text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3 h-3 text-[#1677C8]" /> Edit Meta
                </button>

                <label className="px-2.5 py-1.5 rounded-lg border border-[#E4EAF1] bg-white hover:border-[#1677C8] text-[#12345A] text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                  <RefreshCw className="w-3 h-3 text-[#1677C8]" /> Replace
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
                    onClick={() => requestDelete(item)}
                    title={item.usageCount ? 'Protected: In use' : 'Delete image'}
                    className={`${adminIconBtnCls} ${
                      item.usageCount ? 'text-[#708198]/40' : 'text-[#DC4C4C] hover:border-[#DC4C4C]'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={`${adminCardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#F4F7FB] border-b border-[#E4EAF1] text-[11px] uppercase tracking-wider text-[#708198]">
                  <th className="py-3 px-5 font-semibold">Asset Preview</th>
                  <th className="py-3 px-3 font-semibold">Category</th>
                  <th className="py-3 px-3 font-semibold">Size / Dimensions</th>
                  <th className="py-3 px-3 font-semibold">Usage</th>
                  <th className="py-3 px-3 font-semibold">Uploaded</th>
                  <th className="py-3 px-5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EAF1]">
                {media.map((item) => (
                  <tr key={item._id} className="hover:bg-[#F4F7FB]/65">
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <img
                          src={item.url}
                          alt={item.altText || item.originalName}
                          className="w-14 h-10 rounded-lg object-cover border border-[#E4EAF1] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#172B42] truncate max-w-[240px]">
                            {item.originalName}
                          </p>
                          <p className="text-[11.5px] text-[#708198] truncate max-w-[240px]">
                            {item.altText || 'No alt text'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <AdminBadge variant="neutral">{item.category}</AdminBadge>
                    </td>
                    <td className="py-3 px-3 admin-num text-[#708198] text-[12px]">
                      {Math.round(item.sizeBytes / 1024)} KB{' '}
                      {item.width ? `· ${item.width}×${item.height}` : ''}
                    </td>
                    <td className="py-3 px-3">
                      {item.usageCount ? (
                        <AdminBadge variant="blue">In Use ({item.usageCount})</AdminBadge>
                      ) : (
                        <AdminBadge variant="neutral">Unused</AdminBadge>
                      )}
                    </td>
                    <td className="py-3 px-3 admin-num text-[12px] text-[#708198] whitespace-nowrap">
                      {new Date(item.createdAt).toLocaleDateString('en-IN')}
                    </td>
                    <td className="py-3 px-5">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(item);
                            setEditAlt(item.altText || '');
                            setEditCat(item.category || 'general');
                          }}
                          title="Edit Metadata"
                          className={adminIconBtnCls}
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#1677C8]" />
                        </button>
                        <label title="Replace File" className={adminIconBtnCls}>
                          <RefreshCw className="w-3.5 h-3.5 text-[#12345A]" />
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
                            onClick={() => requestDelete(item)}
                            title={item.usageCount ? 'Protected: In use' : 'Delete image'}
                            className={`${adminIconBtnCls} ${
                              item.usageCount ? 'text-[#708198]/40' : 'text-[#DC4C4C]'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Metadata Modal */}
      <AdminModal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        eyebrow="Media Metadata"
        title="Edit Alt Text & Category"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveMeta} className="p-6 space-y-4">
          <div>
            <label className={adminLabelCls}>Image Alt Text (SEO &amp; Accessibility)</label>
            <input
              type="text"
              value={editAlt}
              onChange={(e) => setEditAlt(e.target.value)}
              className={adminInputCls}
            />
          </div>
          <div>
            <label className={adminLabelCls}>Library Category</label>
            <select
              value={editCat}
              onChange={(e) => setEditCat(e.target.value)}
              className={adminSelectCls}
            >
              <option value="property-cover">Property Cover</option>
              <option value="property-gallery">Gallery</option>
              <option value="layout-map">Layout Plan / Map</option>
              <option value="website-cms">Website Content</option>
              <option value="testimonial">Testimonial</option>
              <option value="general">General</option>
            </select>
          </div>
          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E4EAF1]">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className={adminBtnSecondaryCls}
            >
              Cancel
            </button>
            <button type="submit" className={adminBtnPrimaryCls}>
              Save Metadata
            </button>
          </div>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Unused Image?"
        confirmLabel="Delete Image"
        variant="danger"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={executeDelete}
        message={
          deleteTarget ? (
            <>
              Permanently remove{' '}
              <strong className="text-[#172B42]">{deleteTarget.originalName}</strong> from media storage?
            </>
          ) : null
        }
      />
    </div>
  );
}
