import React, { useEffect, useState } from 'react';
import {
  Download,
  Eye,
  Archive,
  RotateCcw,
  Trash2,
  Loader2,
  MessageSquareText,
  Phone,
  Mail,
  Sparkles,
  Clock,
  CheckCircle2,
  PhoneCall,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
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
  AdminPagination,
  AdminSearchBar,
  AdminSegmentedTabs,
  AdminStatCard,
  adminBtnPrimaryCls,
  adminBtnSecondaryCls,
  adminCardCls,
  adminIconBtnCls,
  adminLabelCls,
  adminSelectCls,
  adminSubCardCls,
  adminTextareaCls,
  getStatusBadgeVariant,
} from '../../admin/components/AdminUI';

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
  joinMode?: 'Individual' | 'Team' | '';
  teamName?: string;
  teamSize?: string;
  preferredCadre?: string;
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
  const [summaryCounts, setSummaryCounts] = useState({
    totalActive: 0,
    New: 0,
    Contacted: 0,
    FollowUp: 0,
    Closed: 0,
  });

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

  const [confirmState, setConfirmState] = useState<{
    row: EnquiryRow;
    mode: 'archive' | 'restore' | 'permanent';
  } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadEnquiries = async (targetPage = page) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        limit: '50',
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
      const rows = enqRes.enquiries || [];
      setEnquiries(rows);
      setTotal(enqRes.total || 0);
      setTotalPages(enqRes.totalPages || 1);
      setProperties(propsRes.properties || []);

      if (statusFilter === 'All' && propertyFilter === 'All' && !search.trim() && archived === 'false') {
        setSummaryCounts({
          totalActive: enqRes.total || rows.length,
          New: rows.filter((r) => r.status === 'New').length,
          Contacted: rows.filter((r) => r.status === 'Contacted').length,
          FollowUp: rows.filter((r) => r.status === 'Follow-up').length,
          Closed: rows.filter((r) => r.status === 'Closed' || r.status === 'Converted').length,
        });
      }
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

  const executeArchiveAction = async () => {
    if (!confirmState) return;
    const { row, mode } = confirmState;
    setActionBusy(true);
    try {
      if (mode === 'permanent') {
        await apiRequest(`/api/admin/enquiries/${row._id}?permanent=true`, { method: 'DELETE' });
      } else {
        await apiRequest(`/api/admin/enquiries/${row._id}/${mode}`, { method: 'PATCH' });
      }
      setFeedback({ type: 'ok', text: `Enquiry ${mode} completed for ${row.customerName}.` });
      setConfirmState(null);
      await loadEnquiries(page);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Action failed.' });
    } finally {
      setActionBusy(false);
    }
  };

  const exportUrl = `/api/admin/enquiries/export.csv?status=${encodeURIComponent(statusFilter)}&propertyId=${encodeURIComponent(propertyFilter)}&search=${encodeURIComponent(search)}&archived=${archived}`;
  const canManage = user?.role === 'Super Admin' || user?.role === 'Admin';

  return (
    <div className="space-y-6">
      <AdminPageBanner
        eyebrow="Lead & CRM Desk"
        title="Customer Enquiries & Lead Pipeline"
        description={`${total} ${archived === 'true' ? 'archived' : 'active'} enquiries matching your current view.`}
        actions={
          <a
            href={exportUrl}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-[#0B2545] hover:bg-[#F4F7FB] text-[13px] font-semibold rounded-xl shadow-sm transition-colors"
          >
            <Download className="w-4 h-4 text-[#1677C8]" />
            <span>Export CSV</span>
          </a>
        }
      />

      {/* Pipeline KPI Cards (Click to quick-filter) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <AdminStatCard
          label="Total Active"
          value={summaryCounts.totalActive}
          icon={MessageSquareText}
          tone="navy"
          active={statusFilter === 'All' && archived === 'false'}
          onClick={() => {
            setArchived('false');
            setStatusFilter('All');
          }}
        />
        <AdminStatCard
          label="New Leads"
          value={summaryCounts.New}
          icon={Sparkles}
          tone="accent"
          active={statusFilter === 'New'}
          onClick={() => {
            setArchived('false');
            setStatusFilter('New');
          }}
        />
        <AdminStatCard
          label="Follow-up Pending"
          value={summaryCounts.FollowUp}
          icon={Clock}
          tone="warning"
          active={statusFilter === 'Follow-up'}
          onClick={() => {
            setArchived('false');
            setStatusFilter('Follow-up');
          }}
        />
        <AdminStatCard
          label="Contacted"
          value={summaryCounts.Contacted}
          icon={PhoneCall}
          tone="blue"
          active={statusFilter === 'Contacted'}
          onClick={() => {
            setArchived('false');
            setStatusFilter('Contacted');
          }}
        />
        <AdminStatCard
          label="Converted / Closed"
          value={summaryCounts.Closed}
          icon={CheckCircle2}
          tone="success"
          active={statusFilter === 'Closed'}
          onClick={() => {
            setArchived('false');
            setStatusFilter('Closed');
          }}
        />
      </div>

      <AdminFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* Filter Bar */}
      <div className={`${adminCardCls} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <AdminSegmentedTabs
            value={archived}
            onChange={(val) => setArchived(val)}
            options={[
              { key: 'false', label: 'Active Enquiries' },
              { key: 'true', label: 'Archived' },
            ]}
          />
          <span className="admin-num text-[12px] text-[#708198] font-medium">
            Showing {enquiries.length} of {total} record(s)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by enquiry status"
            className={adminSelectCls}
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
            aria-label="Filter by property"
            className={adminSelectCls}
          >
            <option value="All">All Projects</option>
            {properties.map((p) => (
              <option key={p._id} value={p._id}>
                {p.title}
              </option>
            ))}
          </select>

          <AdminSearchBar
            value={search}
            onChange={setSearch}
            onSearch={() => loadEnquiries(1)}
            placeholder="Search name, phone, email..."
            className="md:col-span-2"
          />
        </div>
      </div>

      {/* Enquiries Data Table & Mobile Stack */}
      <div className={`${adminCardCls} overflow-hidden`}>
        {loading ? (
          <AdminLoadingState label="Loading customer enquiries..." />
        ) : enquiries.length === 0 ? (
          <AdminEmptyState
            icon={MessageSquareText}
            title="No customer enquiries found"
            description="Adjust status or project filters, or wait for incoming visitor enquiries."
          />
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#F4F7FB] border-b border-[#E4EAF1] text-[11px] uppercase tracking-wider text-[#708198]">
                    <th className="py-3.5 px-5 font-semibold">Customer</th>
                    <th className="py-3.5 px-3 font-semibold">Contact Info</th>
                    <th className="py-3.5 px-3 font-semibold">Property / Plot Interest</th>
                    <th className="py-3.5 px-3 font-semibold">Type</th>
                    <th className="py-3.5 px-3 font-semibold">Date</th>
                    <th className="py-3.5 px-3 font-semibold">Status</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAF1]">
                  {enquiries.map((row) => (
                    <tr key={row._id} className="hover:bg-[#F4F7FB]/65 transition-colors">
                      <td className="py-3.5 px-5 font-semibold text-[#172B42]">
                        {row.customerName}
                      </td>
                      <td className="py-3.5 px-3">
                        <a
                          href={`tel:${row.phone}`}
                          className="block font-medium text-[#172B42] hover:text-[#1677C8]"
                        >
                          {row.phone}
                        </a>
                        <a
                          href={`mailto:${row.email}`}
                          className="text-[11.5px] text-[#708198] hover:text-[#1677C8]"
                        >
                          {row.email}
                        </a>
                      </td>
                      <td className="py-3.5 px-3 text-[#708198]">
                        <span className="text-[#172B42] font-medium block">
                          {row.interestedPropertyId?.title || row.interestedPropertyTitle}
                        </span>
                        {row.interestedPlotNumber && (
                          <AdminBadge variant="blue" className="mt-1">
                            Plot {row.interestedPlotNumber}
                          </AdminBadge>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-[#708198]">
                        <span className="block">{row.enquiryType}</span>
                        {row.joinMode && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            <AdminBadge variant={row.joinMode === 'Team' ? 'warning' : 'success'}>
                              {row.joinMode === 'Team' ? 'Join With Team' : 'Individual'}
                            </AdminBadge>
                            {row.teamSize && (
                              <span className="text-[11px] font-medium text-[#172B42]">
                                ({row.teamSize} members)
                              </span>
                            )}
                          </div>
                        )}
                        {row.teamName && (
                          <span className="block text-[11.5px] font-medium text-[#12345A] mt-0.5">
                            Team: {row.teamName}
                          </span>
                        )}
                        {row.preferredCadre && (
                          <span className="block text-[11px] text-[#708198] mt-0.5">
                            Cadre: {row.preferredCadre}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 admin-num text-[12px] text-[#708198] whitespace-nowrap">
                        {new Date(row.enquiryDate).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3.5 px-3">
                        <AdminBadge variant={getStatusBadgeVariant(row.status)}>
                          {row.status}
                        </AdminBadge>
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDetail(row)}
                            title="View & Manage"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E4EAF1] bg-white hover:border-[#1677C8] text-[#1677C8] text-[12px] font-semibold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspect</span>
                          </button>
                          {canManage && !row.isArchived && (
                            <button
                              type="button"
                              onClick={() => setConfirmState({ row, mode: 'archive' })}
                              title="Archive"
                              className={`${adminIconBtnCls} text-[#E6A23C]`}
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canManage && row.isArchived && (
                            <>
                              <button
                                type="button"
                                onClick={() => setConfirmState({ row, mode: 'restore' })}
                                title="Restore"
                                className={`${adminIconBtnCls} text-[#16A36A]`}
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                              {user?.role === 'Super Admin' && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmState({ row, mode: 'permanent' })}
                                  title="Delete Permanently"
                                  className={`${adminIconBtnCls} text-[#DC4C4C]`}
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
            </div>

            {/* Mobile Card Stack */}
            <div className="md:hidden divide-y divide-[#E4EAF1]">
              {enquiries.map((row) => (
                <div key={row._id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-[14px] text-[#172B42]">{row.customerName}</p>
                      <p className="text-[12px] text-[#708198]">{row.phone} · {row.email}</p>
                    </div>
                    <AdminBadge variant={getStatusBadgeVariant(row.status)}>
                      {row.status}
                    </AdminBadge>
                  </div>
                  <p className="text-[12.5px] text-[#172B42]">
                    {row.interestedPropertyId?.title || row.interestedPropertyTitle}
                    {row.interestedPlotNumber ? ` · Plot ${row.interestedPlotNumber}` : ''}
                  </p>
                  {row.joinMode && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
                      <AdminBadge variant={row.joinMode === 'Team' ? 'warning' : 'success'}>
                        {row.joinMode === 'Team' ? 'Join With Team' : 'Join Individually'}
                      </AdminBadge>
                      {row.teamName && <span className="font-medium text-[#12345A]">{row.teamName}</span>}
                      {row.teamSize && <span className="text-[#708198]">({row.teamSize})</span>}
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="admin-num text-[11px] text-[#708198]">
                      {new Date(row.enquiryDate).toLocaleDateString('en-IN')} · {row.enquiryType}
                    </span>
                    <button
                      type="button"
                      onClick={() => openDetail(row)}
                      className="px-3 py-1.5 rounded-lg bg-[#12345A] text-white text-[12px] font-semibold cursor-pointer"
                    >
                      View &amp; Manage
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <AdminPagination
        page={page}
        totalPages={totalPages}
        summaryText={`${total} enquiries`}
        onPageChange={(next) => {
          setPage(next);
          loadEnquiries(next);
        }}
      />

      {/* Enquiry Detail & Status Update Modal */}
      <AdminModal
        open={Boolean(activeRow)}
        onClose={() => setActiveRow(null)}
        eyebrow="Customer Lead Inspector"
        title={activeRow ? activeRow.customerName : ''}
        maxWidthClass="max-w-lg"
      >
        {activeRow && (
          <form onSubmit={handleSaveDetail} className="p-6 space-y-5">
            <div className={adminSubCardCls + ' space-y-2.5 text-[13px]'}>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`tel:${activeRow.phone}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E4EAF1] hover:border-[#1677C8] text-[12px] font-semibold text-[#12345A]"
                >
                  <Phone className="w-3.5 h-3.5 text-[#1677C8]" />
                  {activeRow.phone}
                </a>
                <a
                  href={`mailto:${activeRow.email}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E4EAF1] hover:border-[#1677C8] text-[12px] font-semibold text-[#12345A]"
                >
                  <Mail className="w-3.5 h-3.5 text-[#1677C8]" />
                  {activeRow.email}
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#E4EAF1] text-[12.5px]">
                <p>
                  <strong className="text-[#172B42]">Property:</strong>{' '}
                  <span className="text-[#708198]">
                    {activeRow.interestedPropertyId?.title || activeRow.interestedPropertyTitle}
                  </span>
                </p>
                {activeRow.interestedPlotNumber && (
                  <p>
                    <strong className="text-[#172B42]">Plot:</strong>{' '}
                    <span className="text-[#1677C8] font-semibold">
                      {activeRow.interestedPlotNumber}
                    </span>
                  </p>
                )}
                {activeRow.preferredPlotSize && (
                  <p>
                    <strong className="text-[#172B42]">Preferred Size:</strong>{' '}
                    <span className="text-[#708198]">{activeRow.preferredPlotSize}</span>
                  </p>
                )}
                {activeRow.joinMode && (
                  <p>
                    <strong className="text-[#172B42]">Application Mode:</strong>{' '}
                    <span className="text-[#12345A] font-semibold">
                      {activeRow.joinMode === 'Team' ? 'Join With Team' : 'Join Individually'}
                    </span>
                  </p>
                )}
                {activeRow.teamName && (
                  <p>
                    <strong className="text-[#172B42]">Team / Agency Name:</strong>{' '}
                    <span className="text-[#708198]">{activeRow.teamName}</span>
                  </p>
                )}
                {activeRow.teamSize && (
                  <p>
                    <strong className="text-[#172B42]">Team Size:</strong>{' '}
                    <span className="text-[#708198]">{activeRow.teamSize}</span>
                  </p>
                )}
                {activeRow.preferredCadre && (
                  <p>
                    <strong className="text-[#172B42]">Preferred Cadre:</strong>{' '}
                    <span className="text-[#708198]">{activeRow.preferredCadre}</span>
                  </p>
                )}
                {activeRow.areaOfInterest && (
                  <p>
                    <strong className="text-[#172B42]">Area of Interest:</strong>{' '}
                    <span className="text-[#708198]">{activeRow.areaOfInterest}</span>
                  </p>
                )}
                {activeRow.experience && (
                  <p>
                    <strong className="text-[#172B42]">Experience:</strong>{' '}
                    <span className="text-[#708198]">{activeRow.experience}</span>
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-[#E4EAF1]">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#708198] mb-1">
                  Customer Message
                </p>
                <p className="text-[#172B42] leading-relaxed">{activeRow.message}</p>
              </div>
            </div>

            <div>
              <label className={adminLabelCls}>Enquiry Pipeline Status</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as EnquiryRow['status'])}
                className={adminSelectCls}
              >
                {STATUS_OPTIONS.filter((s) => s !== 'All').map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={adminLabelCls}>
                Internal Admin Notes (Private — Never Shown Publicly)
              </label>
              <textarea
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Call back summary, follow-up notes, plot interest..."
                className={adminTextareaCls}
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E4EAF1]">
              <button
                type="button"
                onClick={() => setActiveRow(null)}
                className={adminBtnSecondaryCls}
              >
                Close
              </button>
              <button type="submit" disabled={saving} className={adminBtnPrimaryCls}>
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(confirmState)}
        title={
          confirmState?.mode === 'permanent'
            ? 'Permanently Delete Enquiry?'
            : confirmState?.mode === 'archive'
              ? 'Archive Customer Enquiry?'
              : 'Restore Enquiry?'
        }
        variant={confirmState?.mode === 'permanent' ? 'danger' : 'primary'}
        confirmLabel={
          confirmState?.mode === 'permanent'
            ? 'Delete Permanently'
            : confirmState?.mode === 'archive'
              ? 'Archive Enquiry'
              : 'Restore Enquiry'
        }
        busy={actionBusy}
        onCancel={() => setConfirmState(null)}
        onConfirm={executeArchiveAction}
        message={
          confirmState ? (
            <>
              Confirm <strong>{confirmState.mode}</strong> action for customer enquiry from{' '}
              <strong className="text-[#172B42]">{confirmState.row.customerName}</strong>.
            </>
          ) : null
        }
      />
    </div>
  );
}
