import React, { useEffect, useState } from 'react';
import {
  Search,
  Download,
  Eye,
  Archive,
  RotateCcw,
  Trash2,
  Loader2,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { usePageMeta } from '../../utils/usePageMeta';

interface EnquiryRow {
  _id: string;
  customerName: string;
  phone: string;
  email: string;
  interestedPropertyId?: { _id: string; title: string } | null;
  interestedPropertyTitle: string;
  interestedPlotNumber: string;
  enquiryType: string;
  preferredPlotSize: string;
  areaOfInterest: string;
  experience: string;
  message: string;
  enquiryDate: string;
  status: 'New' | 'Contacted' | 'Follow-up' | 'Converted' | 'Closed';
  adminNotes: string;
  isArchived: boolean;
}

const STATUS_OPTIONS = ['All', 'New', 'Contacted', 'Follow-up', 'Converted', 'Closed'] as const;

export function AdminEnquiriesPage() {
  usePageMeta({
    title: 'Customer Enquiries | Grace SRK Admin',
    description: 'Manage plot enquiries, update lead statuses, add internal notes, and export CSV.',
  });

  const { user } = useAdminAuth();
  const [enquiries, setEnquiries] = useState<EnquiryRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [properties, setProperties] = useState<{ _id: string; title: string }[]>([]);

  const [statusFilter, setStatusFilter] = useState('All');
  const [propertyFilter, setPropertyFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [archived, setArchived] = useState<'false' | 'true'>('false');

  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [activeRow, setActiveRow] = useState<EnquiryRow | null>(null);
  const [editStatus, setEditStatus] = useState<EnquiryRow['status']>('New');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadEnquiries = async (targetPage = page) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        limit: '20',
        status: statusFilter,
        propertyId: propertyFilter,
        search,
        archived,
      });
      const [enqRes, propsRes] = await Promise.all([
        apiRequest<{
          enquiries: EnquiryRow[];
          total: number;
          page: number;
          totalPages: number;
        }>(`/api/admin/enquiries?${qs.toString()}`),
        apiRequest<{ properties: { _id: string; title: string }[] }>('/api/admin/properties?limit=50'),
      ]);
      setEnquiries(enqRes.enquiries || []);
      setTotal(enqRes.total || 0);
      setTotalPages(enqRes.totalPages || 1);
      setProperties(propsRes.properties || []);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Load failed.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEnquiries(1);
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, propertyFilter, archived]);

  const openDetail = (row: EnquiryRow) => {
    setActiveRow(row);
    setEditStatus(row.status);
    setEditNotes(row.adminNotes || '');
  };

  const handleSaveDetail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRow) return;
    setSaving(true);
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/enquiries/${activeRow._id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: editStatus, adminNotes: editNotes }),
      });
      setFeedback({ type: 'ok', text: `Enquiry for ${activeRow.customerName} updated.` });
      setActiveRow(null);
      await loadEnquiries(page);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveAction = async (row: EnquiryRow, mode: 'archive' | 'restore' | 'permanent') => {
    if (
      !window.confirm(
        mode === 'permanent'
          ? `Permanently delete enquiry from ${row.customerName}?`
          : mode === 'archive'
            ? `Archive enquiry from ${row.customerName}?`
            : `Restore enquiry from ${row.customerName}?`
      )
    ) {
      return;
    }
    try {
      if (mode === 'permanent') {
        await apiRequest(`/api/admin/enquiries/${row._id}?permanent=true`, { method: 'DELETE' });
      } else {
        await apiRequest(`/api/admin/enquiries/${row._id}/${mode}`, { method: 'PATCH' });
      }
      setFeedback({ type: 'ok', text: `Enquiry ${mode} completed.` });
      await loadEnquiries(page);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Action failed.' });
    }
  };

  const exportUrl = `/api/admin/enquiries/export.csv?status=${encodeURIComponent(statusFilter)}&propertyId=${encodeURIComponent(propertyFilter)}&search=${encodeURIComponent(search)}&archived=${archived}`;
  const canManage = user?.role === 'Super Admin' || user?.role === 'Admin';
  const inputCls = 'px-3 py-2 bg-white border border-[#D4DDE7] text-[13px] rounded-[2px]';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-[13px] text-[#55565A]">
          {total} {archived === 'true' ? 'archived' : 'active'} enquiries
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex border border-[#E2E8EF] bg-white">
            <button
              type="button"
              onClick={() => setArchived('false')}
              className={`px-3 py-2 text-[12px] font-semibold cursor-pointer ${
                archived === 'false' ? 'bg-[#1264A0] text-white' : 'text-[#55565A]'
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setArchived('true')}
              className={`px-3 py-2 text-[12px] font-semibold cursor-pointer ${
                archived === 'true' ? 'bg-[#164B78] text-white' : 'text-[#55565A]'
              }`}
            >
              Archived
            </button>
          </div>

          <a
            href={exportUrl}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px]"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </a>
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
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-[#1264A0]" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
            {feedback.text}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="text-[12px] underline cursor-pointer">
            Close
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-[#E2E8EF] p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={inputCls}
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s === 'All' ? 'All Statuses' : s}
            </option>
          ))}
        </select>

        <select
          value={propertyFilter}
          onChange={(e) => setPropertyFilter(e.target.value)}
          className={inputCls}
        >
          <option value="All">All Projects</option>
          {properties.map((p) => (
            <option key={p._id} value={p._id}>
              {p.title}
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
              onKeyDown={(e) => e.key === 'Enter' && loadEnquiries(1)}
              placeholder="Search name, phone, email..."
              className="w-full pl-9 pr-3 py-2 border border-[#D4DDE7] text-[13px] rounded-[2px]"
            />
          </div>
          <button
            type="button"
            onClick={() => loadEnquiries(1)}
            className="px-4 py-2 bg-[#1264A0] text-white text-[12px] font-semibold rounded-[2px] cursor-pointer"
          >
            Search
          </button>
        </div>
      </div>

      {/* Enquiries Table */}
      <div className="bg-white border border-[#E2E8EF] overflow-x-auto">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-[#55565A]">
            <Loader2 className="w-5 h-5 animate-spin text-[#1264A0]" />
            Loading enquiries...
          </div>
        ) : enquiries.length === 0 ? (
          <div className="py-16 text-center text-[14px] text-[#55565A]">
            No customer enquiries match this filter.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F7F9FB] border-b border-[#E2E8EF] text-[#1C2733]">
                <th className="py-3 px-4 font-semibold">Customer</th>
                <th className="py-3 px-3 font-semibold">Contact</th>
                <th className="py-3 px-3 font-semibold">Property / Interest</th>
                <th className="py-3 px-3 font-semibold">Type</th>
                <th className="py-3 px-3 font-semibold">Date</th>
                <th className="py-3 px-3 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8EF]">
              {enquiries.map((row) => (
                <tr key={row._id} className="hover:bg-[#F7F9FB]/60">
                  <td className="py-3 px-4 font-semibold text-[#1C2733]">{row.customerName}</td>
                  <td className="py-3 px-3 text-[#55565A]">
                    <span className="block text-[#1C2733]">{row.phone}</span>
                    <span className="text-[11px]">{row.email}</span>
                  </td>
                  <td className="py-3 px-3 text-[#55565A]">
                    {row.interestedPropertyId?.title || row.interestedPropertyTitle}
                    {row.interestedPlotNumber && (
                      <span className="block text-[11px] font-semibold text-[#1264A0]">
                        Plot: {row.interestedPlotNumber}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-[#55565A]">{row.enquiryType}</td>
                  <td className="py-3 px-3 text-[12px] text-[#55565A] whitespace-nowrap">
                    {new Date(row.enquiryDate).toLocaleDateString('en-IN')}
                  </td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 bg-[#F7F9FB] border border-[#E2E8EF] text-[11px] font-semibold text-[#1264A0]">
                      {row.status}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openDetail(row)}
                        title="View & Manage"
                        className="p-1.5 border border-[#E2E8EF] hover:border-[#1264A0] text-[#1264A0] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {canManage && !row.isArchived && (
                        <button
                          type="button"
                          onClick={() => handleArchiveAction(row, 'archive')}
                          title="Archive"
                          className="p-1.5 border border-[#E2E8EF] text-amber-700 cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canManage && row.isArchived && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleArchiveAction(row, 'restore')}
                            title="Restore"
                            className="p-1.5 border border-[#E2E8EF] text-[#1264A0] cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                          {user?.role === 'Super Admin' && (
                            <button
                              type="button"
                              onClick={() => handleArchiveAction(row, 'permanent')}
                              title="Delete Permanently"
                              className="p-1.5 border border-[#E2E8EF] text-red-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-between items-center text-[13px]">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => { setPage(page - 1); loadEnquiries(page - 1); }} className="px-3 py-1 bg-white border border-[#E2E8EF]">Prev</button>
            <button type="button" disabled={page >= totalPages} onClick={() => { setPage(page + 1); loadEnquiries(page + 1); }} className="px-3 py-1 bg-white border border-[#E2E8EF]">Next</button>
          </div>
        </div>
      )}

      {/* Enquiry Detail & Update Modal */}
      {activeRow && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2733]/70 p-4">
          <form onSubmit={handleSaveDetail} className="bg-white border border-[#E2E8EF] max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E2E8EF] pb-3">
              <h3 className="admin-section-heading text-xl text-[#1C2733]">
                Enquiry Details · {activeRow.customerName}
              </h3>
              <button type="button" onClick={() => setActiveRow(null)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#F7F9FB] border border-[#E2E8EF] p-4 space-y-2 text-[13px]">
              <p><strong>Phone:</strong> {activeRow.phone}</p>
              <p><strong>Email:</strong> {activeRow.email}</p>
              <p><strong>Property:</strong> {activeRow.interestedPropertyId?.title || activeRow.interestedPropertyTitle}</p>
              {activeRow.interestedPlotNumber && <p><strong>Plot:</strong> {activeRow.interestedPlotNumber}</p>}
              {activeRow.preferredPlotSize && <p><strong>Preferred Size:</strong> {activeRow.preferredPlotSize}</p>}
              {activeRow.areaOfInterest && <p><strong>Track / Area:</strong> {activeRow.areaOfInterest}</p>}
              {activeRow.experience && <p><strong>Experience:</strong> {activeRow.experience}</p>}
              <p className="pt-2 border-t border-[#E2E8EF]">
                <strong>Message:</strong><br />
                {activeRow.message}
              </p>
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1">Enquiry Status</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as EnquiryRow['status'])}
                className={`${inputCls} w-full`}
              >
                {STATUS_OPTIONS.filter((s) => s !== 'All').map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1">
                Internal Admin Notes (Never Shown Publicly)
              </label>
              <textarea
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Call back details, follow-up summary..."
                className={`${inputCls} w-full`}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActiveRow(null)} className="px-4 py-2 border border-[#E2E8EF] text-[13px] cursor-pointer">
                Close
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 bg-[#1264A0] text-white text-[13px] font-semibold cursor-pointer">
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
