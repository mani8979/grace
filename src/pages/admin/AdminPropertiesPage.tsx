import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  Edit3,
  Copy,
  Archive,
  RotateCcw,
  Trash2,
  Grid3X3,
  ExternalLink,
  AlertCircle,
  Loader2,
  Star,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { projectCategories } from '../../data/projects';
import { usePageMeta } from '../../utils/usePageMeta';

interface AdminPropertyRow {
  _id: string;
  title: string;
  slug: string;
  location: string;
  category: string;
  totalPlots: number;
  plotStats?: {
    totalCount: number;
    availableCount: number;
    reservedCount: number;
    soldCount: number;
  };
  developmentStatus: string;
  availabilityStatus: string;
  featured: boolean;
  isPublished: boolean;
  isArchived: boolean;
  heroImage: string;
  updatedAt: string;
}

export function AdminPropertiesPage() {
  usePageMeta({
    title: 'Manage Properties & Lands | Grace SRK Admin',
    description: 'Create, search, filter, edit, archive, and restore Grace SRK properties.',
  });

  const { user } = useAdminAuth();
  const [items, setItems] = useState<AdminPropertyRow[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [devStatusFilter, setDevStatusFilter] = useState('All');
  const [availFilter, setAvailFilter] = useState('All');
  const [archivedView, setArchivedView] = useState<'false' | 'true'>('false');
  const [sort, setSort] = useState<'newest' | 'oldest' | 'updated'>('newest');

  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    row: AdminPropertyRow;
    mode: 'archive' | 'permanent';
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchProperties = async (targetPage = page) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        limit: '10',
        search,
        location: locationFilter,
        category: categoryFilter,
        developmentStatus: devStatusFilter,
        availabilityStatus: availFilter,
        archived: archivedView,
        sort,
      });
      const data = await apiRequest<{
        properties: AdminPropertyRow[];
        total: number;
        page: number;
        totalPages: number;
        locations: string[];
      }>(`/api/admin/properties?${qs.toString()}`);

      setItems(data.properties || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
      setLocations(data.locations || []);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to fetch properties.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProperties(1);
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationFilter, categoryFilter, devStatusFilter, availFilter, archivedView, sort]);

  const handleDuplicate = async (row: AdminPropertyRow) => {
    setBusyId(row._id);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/properties/${row._id}/duplicate`, {
        method: 'POST',
      });
      setFeedback({ type: 'ok', text: res.message || 'Property duplicated.' });
      await fetchProperties(1);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Duplicate failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmTarget) return;
    const { row, mode } = confirmTarget;
    setBusyId(row._id);
    setFeedback(null);
    try {
      if (mode === 'permanent') {
        const res = await apiRequest<{ message: string }>(
          `/api/admin/properties/${row._id}?permanent=true`,
          { method: 'DELETE' }
        );
        setFeedback({ type: 'ok', text: res.message });
      } else {
        const res = await apiRequest<{ message: string }>(
          `/api/admin/properties/${row._id}/archive`,
          { method: 'PATCH' }
        );
        setFeedback({ type: 'ok', text: res.message });
      }
      setConfirmTarget(null);
      await fetchProperties(page);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Operation failed.' });
      setConfirmTarget(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleRestore = async (row: AdminPropertyRow) => {
    setBusyId(row._id);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/properties/${row._id}/restore`, {
        method: 'PATCH',
      });
      setFeedback({ type: 'ok', text: res.message });
      await fetchProperties(page);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Restore failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const canArchive = user?.role === 'Super Admin' || user?.role === 'Admin';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[13px] text-[#55565A]">
            Showing {items.length} of {total} {archivedView === 'true' ? 'archived' : 'active'} property records
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex border border-[#E2E8EF] bg-white">
            <button
              type="button"
              onClick={() => setArchivedView('false')}
              className={`px-3.5 py-2 text-[12px] font-semibold cursor-pointer ${
                archivedView === 'false' ? 'bg-[#1264A0] text-white' : 'text-[#55565A]'
              }`}
            >
              Active Properties
            </button>
            <button
              type="button"
              onClick={() => setArchivedView('true')}
              className={`px-3.5 py-2 text-[12px] font-semibold cursor-pointer ${
                archivedView === 'true' ? 'bg-[#164B78] text-white' : 'text-[#55565A]'
              }`}
            >
              Archived
            </button>
          </div>

          <Link
            to="/admin/properties/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px] transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Property
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`p-3.5 border text-[13px] flex items-center justify-between gap-2 ${
            feedback.type === 'ok'
              ? 'bg-[#F7F9FB] border-[#1264A0]/40 text-[#1C2733]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[12px] underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white border border-[#E2E8EF] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
        <div className="relative sm:col-span-2 lg:col-span-4 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#55565A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchProperties(1)}
              placeholder="Search project name or location..."
              className="w-full pl-9 pr-3 py-2 border border-[#D4DDE7] text-[13px] rounded-[2px]"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setPage(1);
              fetchProperties(1);
            }}
            className="px-3.5 py-2 bg-[#1264A0] text-white text-[12px] font-semibold rounded-[2px] cursor-pointer shrink-0"
          >
            Search
          </button>
        </div>

        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          aria-label="Filter by location"
          className="lg:col-span-2 px-3 py-2 border border-[#D4DDE7] text-[13px] rounded-[2px] bg-white"
        >
          <option value="All">All Locations</option>
          {locations.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
          className="lg:col-span-2 px-3 py-2 border border-[#D4DDE7] text-[13px] rounded-[2px] bg-white"
        >
          <option value="All">All Categories</option>
          {projectCategories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={devStatusFilter}
          onChange={(e) => setDevStatusFilter(e.target.value)}
          aria-label="Filter by development status"
          className="lg:col-span-2 px-3 py-2 border border-[#D4DDE7] text-[13px] rounded-[2px] bg-white"
        >
          <option value="All">All Statuses</option>
          <option value="Upcoming">Upcoming</option>
          <option value="Ongoing">Ongoing</option>
          <option value="Completed">Completed</option>
        </select>

        <select
          value={availFilter}
          onChange={(e) => setAvailFilter(e.target.value)}
          aria-label="Filter by availability"
          className="lg:col-span-1 px-2.5 py-2 border border-[#D4DDE7] text-[13px] rounded-[2px] bg-white"
        >
          <option value="All">Availability</option>
          <option value="Available">Available</option>
          <option value="Limited Availability">Limited Availability</option>
          <option value="Sold Out">Sold Out</option>
          <option value="Unavailable">Unavailable</option>
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as 'newest' | 'oldest' | 'updated')}
          aria-label="Sort properties"
          className="lg:col-span-1 px-2.5 py-2 border border-[#D4DDE7] text-[13px] rounded-[2px] bg-white"
        >
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="updated">Updated</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E2E8EF] overflow-x-auto">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-[#55565A] text-[14px]">
            <Loader2 className="w-5 h-5 animate-spin text-[#1264A0]" />
            <span>Loading properties...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <AlertCircle className="w-7 h-7 text-[#1264A0] mx-auto" />
            <p className="admin-section-heading text-xl text-[#1C2733]">No properties match your criteria</p>
            <p className="text-[13px] text-[#55565A]">
              Adjust filters or click Add Property to create a new plotted development.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F7F9FB] border-b border-[#E2E8EF] text-[#1C2733]">
                <th className="py-3 px-4 font-semibold">Project</th>
                <th className="py-3 px-3 font-semibold">Location</th>
                <th className="py-3 px-3 font-semibold">Category</th>
                <th className="py-3 px-3 font-semibold">Plots</th>
                <th className="py-3 px-3 font-semibold">Dev Status</th>
                <th className="py-3 px-3 font-semibold">Availability</th>
                <th className="py-3 px-3 font-semibold">Featured</th>
                <th className="py-3 px-3 font-semibold">Updated</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8EF]">
              {items.map((row) => (
                <tr key={row._id} className="hover:bg-[#F7F9FB]/60">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <img
                        src={row.heroImage}
                        alt={row.title}
                        className="w-14 h-10 object-cover border border-[#E2E8EF] shrink-0"
                      />
                      <div>
                        <p className="font-semibold text-[#1C2733]">{row.title}</p>
                        <p className="text-[11px] text-[#55565A]">
                          /{row.slug} {!row.isPublished && '· Draft'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-[#55565A]">{row.location}</td>
                  <td className="py-3 px-3 text-[#55565A]">{row.category}</td>
                  <td className="py-3 px-3 text-[#1C2733] font-medium whitespace-nowrap">
                    <Link
                      to={`/admin/properties/${row._id}/plots`}
                      className="inline-flex items-center gap-1 whitespace-nowrap text-[#1264A0] hover:underline font-semibold"
                    >
                      {row.plotStats?.totalCount || row.totalPlots || 0} Plots →
                    </Link>
                    {row.plotStats?.totalCount ? (
                      <span className="block text-[11px] font-normal text-[#55565A]">
                        {row.plotStats.availableCount} avail
                      </span>
                    ) : null}
                  </td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 bg-[#F7F9FB] border border-[#E2E8EF] text-[11px] font-semibold text-[#1264A0]">
                      {row.developmentStatus}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold ${
                        row.availabilityStatus === 'Sold Out'
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : row.availabilityStatus === 'Limited Availability'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-[#1264A0]/10 text-[#1264A0]'
                      }`}
                    >
                      {row.availabilityStatus}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    {row.featured ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1264A0]">
                        <Star className="w-3.5 h-3.5 fill-[#20B7D5] text-[#20B7D5]" /> Yes
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#55565A]">No</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-[12px] text-[#55565A] whitespace-nowrap">
                    {new Date(row.updatedAt).toLocaleDateString('en-IN')}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1.5">
                      {!row.isArchived && row.isPublished && (
                        <Link
                          to={`/properties/${row.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="View Public Page"
                          className="p-1.5 border border-[#E2E8EF] hover:border-[#1264A0] text-[#55565A] hover:text-[#1264A0]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}
                      <Link
                        to={`/admin/properties/${row._id}/edit`}
                        title="Edit Property"
                        className="p-1.5 border border-[#E2E8EF] hover:border-[#1264A0] text-[#1264A0]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </Link>
                      <Link
                        to={`/admin/properties/${row._id}/plots`}
                        title="Manage Plots for This Land"
                        className="p-1.5 border border-[#E2E8EF] hover:border-[#1264A0] text-[#164B78]"
                      >
                        <Grid3X3 className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        disabled={busyId === row._id}
                        onClick={() => handleDuplicate(row)}
                        title="Duplicate Property"
                        className="p-1.5 border border-[#E2E8EF] hover:border-[#1264A0] text-[#55565A] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>

                      {canArchive && !row.isArchived && (
                        <button
                          type="button"
                          onClick={() => setConfirmTarget({ row, mode: 'archive' })}
                          title="Archive Property"
                          className="p-1.5 border border-[#E2E8EF] hover:border-amber-500 text-amber-700 cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {canArchive && row.isArchived && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleRestore(row)}
                            title="Restore Property"
                            className="p-1.5 border border-[#E2E8EF] hover:border-[#1264A0] text-[#1264A0] cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                          {user?.role === 'Super Admin' && (
                            <button
                              type="button"
                              onClick={() => setConfirmTarget({ row, mode: 'permanent' })}
                              title="Permanently Delete"
                              className="p-1.5 border border-[#E2E8EF] hover:border-red-500 text-red-700 cursor-pointer"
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

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-[#55565A]">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                const next = page - 1;
                setPage(next);
                fetchProperties(next);
              }}
              className="px-3.5 py-1.5 bg-white border border-[#E2E8EF] disabled:opacity-50 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => {
                const next = page + 1;
                setPage(next);
                fetchProperties(next);
              }}
              className="px-3.5 py-1.5 bg-white border border-[#E2E8EF] disabled:opacity-50 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Safe Deletion / Archive Confirmation Modal */}
      {confirmTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2733]/70 p-4"
        >
          <div className="bg-white border border-[#E2E8EF] max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="admin-section-heading text-xl text-[#1C2733]">
              {confirmTarget.mode === 'permanent'
                ? 'Permanently Delete Property?'
                : 'Archive Property Safely?'}
            </h3>
            <p className="text-[14px] text-[#55565A] leading-relaxed">
              Target project: <strong className="text-[#1C2733]">{confirmTarget.row.title}</strong>.
              {confirmTarget.mode === 'archive'
                ? ' Archiving removes this development from public website listings while preserving all plot records and customer enquiry history.'
                : ' Permanent deletion removes unlinked property records permanently from MongoDB and cannot be undone.'}
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="px-4 py-2 border border-[#E2E8EF] text-[13px] font-semibold text-[#55565A] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === confirmTarget.row._id}
                onClick={handleConfirmDelete}
                className={`px-4 py-2 text-white text-[13px] font-semibold cursor-pointer ${
                  confirmTarget.mode === 'permanent'
                    ? 'bg-red-700 hover:bg-red-800'
                    : 'bg-[#1264A0] hover:bg-[#164B78]'
                }`}
              >
                {confirmTarget.mode === 'permanent' ? 'Confirm Permanent Delete' : 'Archive Property'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
