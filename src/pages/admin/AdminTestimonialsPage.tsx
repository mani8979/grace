import React, { useEffect, useState } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  Image as ImageIcon,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { MediaPickerModal } from '../../admin/components/MediaPickerModal';
import { useSiteData } from '../../context/SiteDataContext';
import { usePageMeta } from '../../utils/usePageMeta';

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
      setFeedback({ type: 'err', text: 'Customer name and quote (10+ characters) are required.' });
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
      await refreshSiteData();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: TestimonialRow) => {
    if (!window.confirm(`Delete testimonial from ${row.customerName}?`)) return;
    try {
      await apiRequest(`/api/admin/testimonials/${row._id}`, { method: 'DELETE' });
      setFeedback({ type: 'ok', text: 'Testimonial removed.' });
      await loadItems();
      await refreshSiteData();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  };

  const canDelete = user?.role === 'Super Admin' || user?.role === 'Admin';
  const inputCls = 'w-full px-3 py-2 border border-[#D4DDE7] text-[13px] rounded-[2px] bg-white';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-[13px] text-[#55565A]">
          Active testimonials appear automatically on the public homepage only when verified entries exist here.
        </p>
        <button
          type="button"
          onClick={() => openModal()}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Testimonial
        </button>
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

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-[#55565A]">
          <Loader2 className="w-5 h-5 animate-spin text-[#1264A0]" />
          Loading testimonials...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-[#E2E8EF] p-12 text-center space-y-2">
          <p className="admin-section-heading text-xl text-[#1C2733]">
            No Testimonials Published Yet
          </p>
          <p className="text-[13px] text-[#55565A] max-w-md mx-auto">
            Grace SRK avoids fabricated reviews. Add genuine customer testimonials here when available.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => (
            <div key={item._id} className="bg-white border border-[#E2E8EF] p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold ${
                      item.isActive
                        ? 'bg-[#1264A0]/10 text-[#1264A0]'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {item.isActive ? 'Published' : 'Hidden'}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => openModal(item)}
                      className="p-1.5 border border-[#E2E8EF] text-[#1264A0] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="p-1.5 border border-[#E2E8EF] text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-[14px] text-[#1C2733] leading-relaxed">“{item.quote}”</p>
              </div>
              <div className="flex items-center gap-3 pt-3 border-t border-[#E2E8EF]">
                {item.imageUrl && (
                  <img src={item.imageUrl} alt={item.customerName} className="w-10 h-10 object-cover border border-[#E2E8EF]" />
                )}
                <div>
                  <p className="font-semibold text-[13px] text-[#1C2733]">{item.customerName}</p>
                  <p className="text-[11px] text-[#55565A]">
                    {[item.projectTitle, item.location].filter(Boolean).join(' · ')}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2733]/70 p-4">
          <form onSubmit={handleSave} className="bg-white border border-[#E2E8EF] max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex justify-between items-center border-b border-[#E2E8EF] pb-3">
              <h3 className="admin-section-heading text-xl text-[#1C2733]">
                {editing ? 'Edit Testimonial' : 'Add Verified Testimonial'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Customer Name *</label>
                <input
                  type="text"
                  value={form.customerName}
                  onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Location</label>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1">Related Project (Optional)</label>
              <input
                type="text"
                value={form.projectTitle}
                onChange={(e) => setForm((f) => ({ ...f, projectTitle: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1">Testimonial Text *</label>
              <textarea
                rows={4}
                value={form.quote}
                onChange={(e) => setForm((f) => ({ ...f, quote: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <label className="block text-[12px] font-semibold mb-1">Photo URL (Optional)</label>
                <input
                  type="text"
                  value={form.imageUrl}
                  onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="px-3 py-2 border border-[#1264A0] text-[#1264A0] text-[12px] font-semibold cursor-pointer"
              >
                <ImageIcon className="w-4 h-4 inline mr-1" /> Library
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
              />
              <span className="font-medium text-[#1C2733]">Show Publicly on Website</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 border border-[#E2E8EF] text-[13px] cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="px-5 py-2 bg-[#1264A0] text-white text-[13px] font-semibold cursor-pointer">
                {saving ? 'Saving...' : 'Save Testimonial'}
              </button>
            </div>
          </form>
        </div>
      )}

      <MediaPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        defaultCategory="testimonial"
        onSelect={(m) => setForm((f) => ({ ...f, imageUrl: m.url }))}
      />
    </div>
  );
}
