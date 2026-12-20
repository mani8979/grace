import React, { useEffect, useState } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Loader2,
  Image as ImageIcon,
  Quote,
  Eye,
  EyeOff,
  MapPin,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { MediaPickerModal } from '../../admin/components/MediaPickerModal';
import { useSiteData } from '../../context/SiteDataContext';
import { usePageMeta } from '../../utils/usePageMeta';
import {
  AdminBadge,
  AdminConfirmDialog,
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
  AdminModal,
  AdminPageBanner,
  AdminStatCard,
  AdminToggleSwitch,
  adminBtnPrimaryCls,
  adminBtnSecondaryCls,
  adminCardCls,
  adminIconBtnCls,
  adminInputCls,
  adminLabelCls,
  adminTextareaCls,
} from '../../admin/components/AdminUI';

interface TestimonialRow {
  _id: string;
  customerName: string;
  location: string;
  projectTitle: string;
  quote: string;
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
}

export function AdminTestimonialsPage() {
  usePageMeta({
    title: 'Testimonials Manager | Grace SRK Admin',
    description: 'Publish and manage verified customer testimonials.',
  });

  const { user } = useAdminAuth();
  const { refreshSiteData } = useSiteData();
  const [items, setItems] = useState<TestimonialRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [editing, setEditing] = useState<TestimonialRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TestimonialRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    customerName: '',
    location: 'Visakhapatnam',
    projectTitle: '',
    quote: '',
    imageUrl: '',
    isActive: true,
    sortOrder: '0',
  });

  const loadItems = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ testimonials: TestimonialRow[] }>('/api/admin/testimonials');
      setItems(res.testimonials || []);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Load failed.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const openModal = (row?: TestimonialRow) => {
    if (row) {
      setEditing(row);
      setForm({
        customerName: row.customerName,
        location: row.location || 'Visakhapatnam',
        projectTitle: row.projectTitle || '',
        quote: row.quote,
        imageUrl: row.imageUrl || '',
        isActive: row.isActive,
        sortOrder: String(row.sortOrder || 0),
      });
    } else {
      setEditing(null);
      setForm({
        customerName: '',
        location: 'Visakhapatnam',
        projectTitle: '',
        quote: '',
        imageUrl: '',
        isActive: true,
        sortOrder: '0',
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!form.customerName.trim() || form.quote.trim().length < 10) {
      setFeedback({
        type: 'err',
        text: 'Customer name and quote (10+ characters) are required.',
      });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        imageUrl: form.imageUrl.trim() || null,
        sortOrder: Number(form.sortOrder || 0),
      };
      if (editing) {
        await apiRequest(`/api/admin/testimonials/${editing._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setFeedback({ type: 'ok', text: 'Testimonial updated.' });
      } else {
        await apiRequest('/api/admin/testimonials', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setFeedback({ type: 'ok', text: 'Testimonial created.' });
      }
      setModalOpen(false);
      await loadItems();
      await refreshSiteData(true);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (row: TestimonialRow) => {
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/testimonials/${row._id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !row.isActive }),
      });
      setFeedback({
        type: 'ok',
        text: `${row.customerName}'s testimonial ${!row.isActive ? 'published' : 'hidden'}.`,
      });
      await loadItems();
      await refreshSiteData(true);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/admin/testimonials/${deleteTarget._id}`, { method: 'DELETE' });
      setFeedback({ type: 'ok', text: 'Testimonial removed.' });
      setDeleteTarget(null);
      await loadItems();
      await refreshSiteData(true);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Delete failed.' });
    } finally {
      setDeleting(false);
    }
  };

  const canDelete = user?.role === 'Super Admin' || user?.role === 'Admin';
  const publishedCount = items.filter((i) => i.isActive).length;
  const hiddenCount = items.length - publishedCount;

  return (
    <div className="space-y-6">
      <AdminPageBanner
        eyebrow="Buyer Voice & Social Proof"
        title="Verified Customer Testimonials"
        description="Active testimonials publish automatically to the public website only when verified customer quotes are saved here."
        actions={
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-[#0B2545] hover:bg-[#F4F7FB] text-[13px] font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#1677C8]" />
            <span>Add Testimonial</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AdminStatCard
          label="Total Testimonials"
          value={items.length}
          icon={Quote}
          tone="navy"
        />
        <AdminStatCard
          label="Published on Website"
          value={publishedCount}
          icon={Eye}
          tone="success"
        />
        <AdminStatCard
          label="Hidden / Draft"
          value={hiddenCount}
          icon={EyeOff}
          tone="warning"
        />
      </div>

      <AdminFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {loading ? (
        <div className={adminCardCls}>
          <AdminLoadingState label="Loading testimonials..." />
        </div>
      ) : items.length === 0 ? (
        <div className={adminCardCls}>
          <AdminEmptyState
            icon={Quote}
            title="No Testimonials Published Yet"
            description="Grace SRK avoids fabricated reviews. Add genuine buyer or landowner testimonials here when verified."
            action={
              <button
                type="button"
                onClick={() => openModal()}
                className={adminBtnPrimaryCls}
              >
                <Plus className="w-4 h-4" />
                Add First Testimonial
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => {
            const initials = item.customerName
              .split(/\s+/)
              .slice(0, 2)
              .map((s) => s[0]?.toUpperCase() || '')
              .join('');

            return (
              <div
                key={item._id}
                className={`${adminCardCls} p-5 flex flex-col justify-between gap-5 hover:border-[#32A5E8]/60 transition-all`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <AdminBadge variant={item.isActive ? 'success' : 'neutral'}>
                      {item.isActive ? 'Published' : 'Hidden'}
                    </AdminBadge>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => togglePublish(item)}
                        title={item.isActive ? 'Hide from public website' : 'Publish to website'}
                        className={adminIconBtnCls}
                      >
                        {item.isActive ? (
                          <EyeOff className="w-3.5 h-3.5 text-[#708198]" />
                        ) : (
                          <Eye className="w-3.5 h-3.5 text-[#16A36A]" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openModal(item)}
                        title="Edit Testimonial"
                        className={adminIconBtnCls}
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#1677C8]" />
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          title="Delete Testimonial"
                          className={`${adminIconBtnCls} text-[#DC4C4C] hover:border-[#DC4C4C]`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F4F7FB] border border-[#E4EAF1] p-4">
                    <Quote className="w-4 h-4 text-[#1677C8]/60 mb-1.5" />
                    <p className="text-[13.5px] text-[#172B42] leading-relaxed">
                      &ldquo;{item.quote}&rdquo;
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-3 border-t border-[#E4EAF1]">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.customerName}
                      className="w-11 h-11 rounded-full object-cover border border-[#E4EAF1] shrink-0"
                    />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#12345A] to-[#1677C8] text-white text-[13px] font-bold">
                      {initials}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="font-bold text-[13.5px] text-[#172B42] truncate">
                      {item.customerName}
                    </p>
                    <p className="inline-flex items-center gap-1 text-[11.5px] text-[#708198] truncate">
                      <MapPin className="w-3 h-3 text-[#1677C8] shrink-0" />
                      <span>{[item.projectTitle, item.location].filter(Boolean).join(' · ')}</span>
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Testimonial Modal */}
      <AdminModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        eyebrow="Testimonials Manager"
        title={editing ? 'Edit Customer Testimonial' : 'Add Verified Testimonial'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={adminLabelCls}>Customer Name *</label>
              <input
                type="text"
                value={form.customerName}
                onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))}
                className={adminInputCls}
              />
            </div>
            <div>
              <label className={adminLabelCls}>Location</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                className={adminInputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className={adminLabelCls}>Related Project (Optional)</label>
              <input
                type="text"
                value={form.projectTitle}
                onChange={(e) => setForm((f) => ({ ...f, projectTitle: e.target.value }))}
                className={adminInputCls}
              />
            </div>
            <div>
              <label className={adminLabelCls}>Sort Order</label>
              <input
                type="number"
                value={form.sortOrder}
                onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))}
                className={adminInputCls}
              />
            </div>
          </div>

          <div>
            <label className={adminLabelCls}>Testimonial Quote *</label>
            <textarea
              rows={4}
              value={form.quote}
              onChange={(e) => setForm((f) => ({ ...f, quote: e.target.value }))}
              className={adminTextareaCls}
            />
          </div>

          <div>
            <label className={adminLabelCls}>Customer Photo URL (Optional)</label>
            <div className="flex gap-2 items-center">
              <input
                type="text"
                value={form.imageUrl}
                onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                placeholder="https://res.cloudinary.com/..."
                className={adminInputCls}
              />
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className={`${adminBtnSecondaryCls} shrink-0`}
              >
                <ImageIcon className="w-4 h-4 text-[#1677C8]" />
                Library
              </button>
            </div>
          </div>

          <AdminToggleSwitch
            checked={form.isActive}
            onChange={(next) => setForm((f) => ({ ...f, isActive: next }))}
            label="Publish Publicly on Website"
            hint="Disable to keep saved in draft state without appearing publicly."
          />

          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E4EAF1]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className={adminBtnSecondaryCls}
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className={adminBtnPrimaryCls}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{saving ? 'Saving...' : 'Save Testimonial'}</span>
            </button>
          </div>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Customer Testimonial?"
        confirmLabel="Delete Testimonial"
        variant="danger"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        message={
          deleteTarget ? (
            <>
              Permanently remove the testimonial submitted for{' '}
              <strong className="text-[#172B42]">{deleteTarget.customerName}</strong>?
            </>
          ) : null
        }
      />

      <MediaPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        defaultCategory="testimonial"
        onSelect={(m) => setForm((f) => ({ ...f, imageUrl: m.url }))}
      />
    </div>
  );
}
