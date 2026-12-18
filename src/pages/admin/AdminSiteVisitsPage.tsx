import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  XCircle,
  Phone,
  Mail,
  Loader2,
  Clock,
  CalendarCheck,
  CalendarX,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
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
  AdminStatCard,
  adminBtnPrimaryCls,
  adminBtnSecondaryCls,
  adminCardCls,
  adminIconBtnCls,
  adminInputCls,
  adminLabelCls,
  adminSelectCls,
  adminSubCardCls,
  adminTextareaCls,
  getStatusBadgeVariant,
} from '../../admin/components/AdminUI';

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

const VISIT_STATUSES = [
  'All',
  'Pending',
  'Confirmed',
  'Rescheduled',
  'Completed',
  'Cancelled',
] as const;

export function AdminSiteVisitsPage() {
  usePageMeta({
    title: 'Site Visit Requests | Grace SRK Admin',
    description: 'Confirm, reschedule, complete, or cancel customer site visit appointments.',
  });

  const [items, setItems] = useState<SiteVisitRow[]>([]);
  const [total, setTotal] = useState(0);
  const [summaryCounts, setSummaryCounts] = useState({
    total: 0,
    Pending: 0,
    Confirmed: 0,
    Completed: 0,
    Cancelled: 0,
  });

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

  const [cancelTarget, setCancelTarget] = useState<SiteVisitRow | null>(null);
  const [cancelling, setCancelling] = useState(false);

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
      const rows = res.siteVisits || [];
      setItems(rows);
      setTotal(res.total || 0);

      if (statusFilter === 'All' && !search.trim()) {
        setSummaryCounts({
          total: res.total || rows.length,
          Pending: rows.filter((r) => r.status === 'Pending').length,
          Confirmed: rows.filter((r) => r.status === 'Confirmed' || r.status === 'Rescheduled').length,
          Completed: rows.filter((r) => r.status === 'Completed').length,
          Cancelled: rows.filter((r) => r.status === 'Cancelled').length,
        });
      }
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

  const confirmCancelVisit = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    await quickStatus(cancelTarget, 'Cancelled');
    setCancelling(false);
    setCancelTarget(null);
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

  return (
    <div className="space-y-6">
      <AdminPageBanner
        eyebrow="Appointment Coordination"
        title="Guided Site Visit Requests"
        description={`${total} customer site visit appointment request(s) across active ventures.`}
        actions={
          <button
            type="button"
            onClick={loadVisits}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-[#0B2545] hover:bg-[#F4F7FB] text-[13px] font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 text-[#1677C8]" />
            <span>Refresh Schedule</span>
          </button>
        }
      />

      {/* Appointment Status KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <AdminStatCard
          label="Total Requests"
          value={summaryCounts.total}
          icon={CalendarClock}
          tone="navy"
          active={statusFilter === 'All'}
          onClick={() => setStatusFilter('All')}
        />
        <AdminStatCard
          label="Pending"
          value={summaryCounts.Pending}
          icon={Clock}
          tone="warning"
          active={statusFilter === 'Pending'}
          onClick={() => setStatusFilter('Pending')}
        />
        <AdminStatCard
          label="Confirmed / Resched."
          value={summaryCounts.Confirmed}
          icon={CalendarCheck}
          tone="blue"
          active={statusFilter === 'Confirmed'}
          onClick={() => setStatusFilter('Confirmed')}
        />
        <AdminStatCard
          label="Completed"
          value={summaryCounts.Completed}
          icon={CheckCircle2}
          tone="success"
          active={statusFilter === 'Completed'}
          onClick={() => setStatusFilter('Completed')}
        />
        <AdminStatCard
          label="Cancelled"
          value={summaryCounts.Cancelled}
          icon={CalendarX}
          tone="danger"
          active={statusFilter === 'Cancelled'}
          onClick={() => setStatusFilter('Cancelled')}
        />
      </div>

      <AdminFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* Filter Bar */}
      <div className={`${adminCardCls} p-4 grid grid-cols-1 md:grid-cols-3 gap-3`}>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter site visits by status"
          className={adminSelectCls}
        >
          {VISIT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s === 'All' ? 'All Request Statuses' : s}
            </option>
          ))}
        </select>

        <AdminSearchBar
          value={search}
          onChange={setSearch}
          onSearch={loadVisits}
          placeholder="Search visitor name, phone, property..."
          className="md:col-span-2"
        />
      </div>

      {/* Appointments Table & Mobile Stack */}
      <div className={`${adminCardCls} overflow-hidden`}>
        {loading ? (
          <AdminLoadingState label="Loading site visit appointments..." />
        ) : items.length === 0 ? (
          <AdminEmptyState
            icon={CalendarClock}
            title="No site visit requests match your filter"
            description="Adjust status or search criteria to see scheduled appointments."
          />
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#F4F7FB] border-b border-[#E4EAF1] text-[11px] uppercase tracking-wider text-[#708198]">
                    <th className="py-3.5 px-5 font-semibold">Visitor</th>
                    <th className="py-3.5 px-3 font-semibold">Property &amp; Plot</th>
                    <th className="py-3.5 px-3 font-semibold">Requested / Scheduled</th>
                    <th className="py-3.5 px-3 font-semibold">Status</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAF1]">
                  {items.map((row) => (
                    <tr key={row._id} className="hover:bg-[#F4F7FB]/65 transition-colors">
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-[#172B42]">{row.customerName}</p>
                        <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[#708198] mt-0.5">
                          <a href={`tel:${row.phone}`} className="hover:text-[#1677C8]">
                            {row.phone}
                          </a>
                          <span>·</span>
                          <a href={`mailto:${row.email}`} className="hover:text-[#1677C8]">
                            {row.email}
                          </a>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="font-medium text-[#172B42] block">
                          {row.propertyId?.title || row.propertyTitle}
                        </span>
                        {row.interestedPlotNumber && (
                          <AdminBadge variant="blue" className="mt-1">
                            Plot {row.interestedPlotNumber}
                          </AdminBadge>
                        )}
                      </td>
                      <td className="py-3.5 px-3 admin-num">
                        <span className="font-semibold text-[#172B42] block">
                          {row.rescheduledDate || row.preferredVisitDate || 'Flexible Date'}
                        </span>
                        <span className="text-[11.5px] text-[#708198]">
                          {row.rescheduledTime || row.preferredTime}
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <AdminBadge variant={getStatusBadgeVariant(row.status)}>
                          {row.status}
                        </AdminBadge>
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex justify-end gap-1.5">
                          {row.status === 'Pending' && (
                            <button
                              type="button"
                              onClick={() => quickStatus(row, 'Confirmed')}
                              title="Approve & Confirm Visit"
                              className={`${adminIconBtnCls} text-[#16A36A] hover:border-[#16A36A]`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openManage(row)}
                            title="Manage / Reschedule"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E4EAF1] bg-white hover:border-[#1677C8] text-[#1677C8] text-[12px] font-semibold cursor-pointer"
                          >
                            <CalendarClock className="w-3.5 h-3.5" />
                            <span>Manage</span>
                          </button>
                          {row.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(row)}
                              title="Cancel Visit"
                              className={`${adminIconBtnCls} text-[#DC4C4C] hover:border-[#DC4C4C]`}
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
            </div>

            {/* Mobile Stack */}
            <div className="md:hidden divide-y divide-[#E4EAF1]">
              {items.map((row) => (
                <div key={row._id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-[14px] text-[#172B42]">{row.customerName}</p>
                      <p className="text-[12px] text-[#708198]">{row.phone}</p>
                    </div>
                    <AdminBadge variant={getStatusBadgeVariant(row.status)}>
                      {row.status}
                    </AdminBadge>
                  </div>
                  <p className="text-[12.5px] font-medium text-[#172B42]">
                    {row.propertyId?.title || row.propertyTitle}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="admin-num text-[11.5px] text-[#708198]">
                      {row.rescheduledDate || row.preferredVisitDate || 'Flexible Date'} ·{' '}
                      {row.rescheduledTime || row.preferredTime}
                    </span>
                    <button
                      type="button"
                      onClick={() => openManage(row)}
                      className="px-3 py-1.5 rounded-lg bg-[#12345A] text-white text-[12px] font-semibold cursor-pointer"
                    >
                      Manage
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Manage / Reschedule Modal */}
      <AdminModal
        open={Boolean(active)}
        onClose={() => setActive(null)}
        eyebrow="Appointment Coordination"
        title={active ? `Site Visit · ${active.customerName}` : ''}
        maxWidthClass="max-w-lg"
      >
        {active && (
          <form onSubmit={handleSave} className="p-6 space-y-4">
            <div className={adminSubCardCls + ' space-y-2 text-[13px]'}>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`tel:${active.phone}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E4EAF1] text-[12px] font-semibold text-[#12345A]"
                >
                  <Phone className="w-3.5 h-3.5 text-[#1677C8]" />
                  {active.phone}
                </a>
                <a
                  href={`mailto:${active.email}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E4EAF1] text-[12px] font-semibold text-[#12345A]"
                >
                  <Mail className="w-3.5 h-3.5 text-[#1677C8]" />
                  {active.email}
                </a>
              </div>
              {active.message && (
                <p className="pt-2 border-t border-[#E4EAF1] text-[#708198]">
                  <strong className="text-[#172B42]">Visitor Note:</strong> {active.message}
                </p>
              )}
            </div>

            <div>
              <label className={adminLabelCls}>Appointment Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as SiteVisitRow['status'] }))
                }
                className={adminSelectCls}
              >
                {VISIT_STATUSES.filter((s) => s !== 'All').map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={adminLabelCls}>Scheduled / Rescheduled Date</label>
                <input
                  type="date"
                  value={form.rescheduledDate}
                  onChange={(e) => setForm((f) => ({ ...f, rescheduledDate: e.target.value }))}
                  className={adminInputCls}
                />
              </div>
              <div>
                <label className={adminLabelCls}>Scheduled Time Slot</label>
                <input
                  type="text"
                  value={form.rescheduledTime}
                  onChange={(e) => setForm((f) => ({ ...f, rescheduledTime: e.target.value }))}
                  className={adminInputCls}
                />
              </div>
            </div>

            <div>
              <label className={adminLabelCls}>Internal Coordinator Notes</label>
              <textarea
                rows={3}
                value={form.adminNotes}
                onChange={(e) => setForm((f) => ({ ...f, adminNotes: e.target.value }))}
                className={adminTextareaCls}
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E4EAF1]">
              <button
                type="button"
                onClick={() => setActive(null)}
                className={adminBtnSecondaryCls}
              >
                Cancel
              </button>
              <button type="submit" disabled={saving} className={adminBtnPrimaryCls}>
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{saving ? 'Updating...' : 'Save Visit Update'}</span>
              </button>
            </div>
          </form>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Site Visit Request?"
        confirmLabel="Cancel Appointment"
        variant="danger"
        busy={cancelling}
        onCancel={() => setCancelTarget(null)}
        onConfirm={confirmCancelVisit}
        message={
          cancelTarget ? (
            <>
              Mark the site visit request for{' '}
              <strong className="text-[#172B42]">{cancelTarget.customerName}</strong> as{' '}
              <strong>Cancelled</strong>?
            </>
          ) : null
        }
      />
    </div>
  );
}
