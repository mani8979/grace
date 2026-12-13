import React, { useEffect, useState } from 'react';
import {
  Search,
  CalendarClock,
  CheckCircle2,
  XCircle,
  Loader2,
  X,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { usePageMeta } from '../../utils/usePageMeta';

interface SiteVisitRow {
  _id: string;
  customerName: string;
  phone: string;
  email: string;
  propertyId?: { _id: string; title: string } | null;
  propertyTitle: string;
  interestedPlotNumber?: string;
  preferredVisitDate: string;
  preferredTime: string;
  rescheduledDate: string;
  rescheduledTime: string;
  message: string;
  status: 'Pending' | 'Confirmed' | 'Rescheduled' | 'Completed' | 'Cancelled';
  adminNotes: string;
  createdAt: string;
}

const VISIT_STATUSES = ['All', 'Pending', 'Confirmed', 'Rescheduled', 'Completed', 'Cancelled'] as const;

export function AdminSiteVisitsPage() {
  usePageMeta({
    title: 'Site Visit Requests | Grace SRK Admin',
    description: 'Confirm, reschedule, complete, or cancel customer site visit appointments.',
  });

  const [items, setItems] = useState<SiteVisitRow[]>([]);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [active, setActive] = useState<SiteVisitRow | null>(null);
  const [form, setForm] = useState({
    status: 'Confirmed' as SiteVisitRow['status'],
    rescheduledDate: '',
    rescheduledTime: '',
    adminNotes: '',
  });
  const [saving, setSaving] = useState(false);

  const loadVisits = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        status: statusFilter,
        search,
        limit: '50',
      });
      const res = await apiRequest<{ siteVisits: SiteVisitRow[]; total: number }>(
        `/api/admin/site-visits?${qs.toString()}`
      );
      setItems(res.siteVisits || []);
      setTotal(res.total || 0);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to load requests.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVisits();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const quickStatus = async (row: SiteVisitRow, status: SiteVisitRow['status']) => {
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/site-visits/${row._id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      setFeedback({ type: 'ok', text: `Site visit for ${row.customerName} marked ${status}.` });
      await loadVisits();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const openManage = (row: SiteVisitRow) => {
    setActive(row);
    setForm({
      status: row.status,
      rescheduledDate: row.rescheduledDate || row.preferredVisitDate || '',
      rescheduledTime: row.rescheduledTime || row.preferredTime || '',
      adminNotes: row.adminNotes || '',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    setSaving(true);
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/site-visits/${active._id}`, {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setFeedback({ type: 'ok', text: `Site visit request updated.` });
      setActive(null);
      await loadVisits();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    } finally {
      setSaving(false);
    }
  };

  const inputCls = 'w-full px-3 py-2 bg-white border border-[#D4DDE7] text-[13px] rounded-[2px]';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-[13px] text-[#55565A]">{total} site visit requests</p>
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
          <button type="button" onClick={() => setFeedback(null)} className="text-[12px] underline cursor-pointer">
            Close
          </button>
        </div>
      )}

      <div className="bg-white border border-[#E2E8EF] p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={inputCls}
        >
          {VISIT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s === 'All' ? 'All Request Statuses' : s}
            </option>
          ))}
        </select>
        <div className="md:col-span-2 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#55565A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadVisits()}
              placeholder="Search visitor name, phone, property..."
              className="w-full pl-9 pr-3 py-2 border border-[#D4DDE7] text-[13px] rounded-[2px]"
            />
          </div>
          <button type="button" onClick={loadVisits} className="px-4 py-2 bg-[#1264A0] text-white text-[12px] font-semibold rounded-[2px] cursor-pointer">
            Search
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#E2E8EF] overflow-x-auto">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-[#55565A]">
            <Loader2 className="w-5 h-5 animate-spin text-[#1264A0]" />
            Loading site visits...
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center text-[14px] text-[#55565A]">
            No site visit requests match your filter.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F7F9FB] border-b border-[#E2E8EF] text-[#1C2733]">
                <th className="py-3 px-4 font-semibold">Visitor</th>
                <th className="py-3 px-3 font-semibold">Property</th>
                <th className="py-3 px-3 font-semibold">Preferred Date &amp; Time</th>
                <th className="py-3 px-3 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8EF]">
              {items.map((row) => (
                <tr key={row._id} className="hover:bg-[#F7F9FB]/60">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#1C2733]">{row.customerName}</p>
                    <p className="text-[11px] text-[#55565A]">
                      {row.phone} · {row.email}
                    </p>
                  </td>
                  <td className="py-3 px-3 text-[#55565A]">
                    <span>{row.propertyId?.title || row.propertyTitle}</span>
                    {row.interestedPlotNumber && (
                      <span className="ml-1.5 inline-block px-1.5 py-0.5 bg-[#EBF3FA] text-[#1264A0] text-[10px] font-semibold">
                        Plot {row.interestedPlotNumber}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-[#1C2733]">
                    {row.rescheduledDate || row.preferredVisitDate || 'Flexible Date'}
                    <span className="block text-[11px] text-[#55565A]">
                      {row.rescheduledTime || row.preferredTime}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 bg-[#F7F9FB] border border-[#E2E8EF] text-[11px] font-semibold text-[#1264A0]">
                      {row.status}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex justify-end gap-1.5">
                      {row.status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => quickStatus(row, 'Confirmed')}
                          title="Confirm Visit"
                          className="p-1.5 border border-[#E2E8EF] text-[#1264A0] cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openManage(row)}
                        title="Manage / Reschedule"
                        className="px-2.5 py-1 border border-[#E2E8EF] hover:border-[#1264A0] text-[#1264A0] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        Manage
                      </button>
                      {row.status !== 'Cancelled' && (
                        <button
                          type="button"
                          onClick={() => quickStatus(row, 'Cancelled')}
                          title="Cancel Visit"
                          className="p-1.5 border border-[#E2E8EF] text-red-700 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {active && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2733]/70 p-4">
          <form onSubmit={handleSave} className="bg-white border border-[#E2E8EF] max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8EF] pb-3">
              <h3 className="admin-section-heading text-xl text-[#1C2733]">
                Manage Site Visit · {active.customerName}
              </h3>
              <button type="button" onClick={() => setActive(null)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {active.message && (
              <p className="text-[13px] bg-[#F7F9FB] border border-[#E2E8EF] p-3 text-[#55565A]">
                <strong>Visitor note:</strong> {active.message}
              </p>
            )}

            <div>
              <label className="block text-[12px] font-semibold mb-1">Request Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as SiteVisitRow['status'] }))
                }
                className={inputCls}
              >
                {VISIT_STATUSES.filter((s) => s !== 'All').map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Scheduled / Rescheduled Date</label>
                <input
                  type="date"
                  value={form.rescheduledDate}
                  onChange={(e) => setForm((f) => ({ ...f, rescheduledDate: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Scheduled Time</label>
                <input
                  type="text"
                  value={form.rescheduledTime}
                  onChange={(e) => setForm((f) => ({ ...f, rescheduledTime: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1">Internal Coordinator Notes</label>
              <textarea
                rows={3}
                value={form.adminNotes}
                onChange={(e) => setForm((f) => ({ ...f, adminNotes: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActive(null)} className="px-4 py-2 border border-[#E2E8EF] text-[13px] cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 bg-[#1264A0] text-white text-[13px] font-semibold cursor-pointer">
                {saving ? 'Updating...' : 'Save Visit Update'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
