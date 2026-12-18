import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Edit3,
  Copy,
  Archive,
  RotateCcw,
  Trash2,
  Grid3X3,
  ExternalLink,
  Star,
  LayoutGrid,
  List,
  MapPin,
  Tag,
  Building2,
  RotateCw,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { projectCategories } from '../../data/projects';
import { usePageMeta } from '../../utils/usePageMeta';
import {
  AdminBadge,
  AdminConfirmDialog,
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
  AdminPageBanner,
  AdminPagination,
  AdminSearchBar,
  AdminSegmentedTabs,
  adminBtnSecondaryCls,
  adminCardCls,
  adminIconBtnCls,
  adminSelectCls,
  getStatusBadgeVariant,
} from '../../admin/components/AdminUI';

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
  offerTag?: string;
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
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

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

  const handleResetFilters = () => {
    setSearch('');
    setLocationFilter('All');
    setCategoryFilter('All');
    setDevStatusFilter('All');
    setAvailFilter('All');
    setSort('newest');
  };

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
  const hasFilters =
    Boolean(search.trim()) ||
    locationFilter !== 'All' ||
    categoryFilter !== 'All' ||
    devStatusFilter !== 'All' ||
    availFilter !== 'All';

  return (
    <div className="space-y-6">
      <AdminPageBanner
        eyebrow="Property & Venture Catalog"
        title="Properties & Plotted Developments"
        description={`Showing ${items.length} of ${total} ${archivedView === 'true' ? 'archived' : 'active'} land developments across Visakhapatnam corridors.`}
        actions={
          <Link
            to="/admin/properties/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-[#0B2545] hover:bg-[#F4F7FB] text-[13px] font-semibold rounded-xl shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4 text-[#1677C8]" />
            <span>Add Property</span>
          </Link>
        }
      />

      <AdminFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* Top Controls & Search Filter Card */}
      <div className={`${adminCardCls} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <AdminSegmentedTabs
            value={archivedView}
            onChange={(val) => setArchivedView(val)}
            options={[
              { key: 'false', label: 'Active Properties' },
              { key: 'true', label: 'Archived' },
            ]}
          />

          <div className="flex items-center gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E4EAF1] bg-[#F4F7FB] text-[12px] font-semibold text-[#12345A] hover:border-[#1677C8] cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                Reset Filters
              </button>
            )}
            <div className="hidden md:inline-flex rounded-xl border border-[#E4EAF1] bg-[#F4F7FB] p-1">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer transition-colors ${
                  viewMode === 'table'
                    ? 'bg-white text-[#12345A] shadow-xs'
                    : 'text-[#708198] hover:text-[#172B42]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-label="Card view"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer transition-colors ${
                  viewMode === 'cards'
                    ? 'bg-white text-[#12345A] shadow-xs'
                    : 'text-[#708198] hover:text-[#172B42]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Cards
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-12 gap-3">
          <AdminSearchBar
            value={search}
            onChange={setSearch}
            onSearch={() => {
              setPage(1);
              fetchProperties(1);
            }}
            placeholder="Search project name or location..."
            className="sm:col-span-2 lg:col-span-3 xl:col-span-4"
          />

          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            aria-label="Filter by location"
            className={`${adminSelectCls} xl:col-span-2`}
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
            className={`${adminSelectCls} xl:col-span-2`}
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
            className={`${adminSelectCls} xl:col-span-2`}
          >
            <option value="All">All Dev Statuses</option>
            <option value="Upcoming">Upcoming</option>
            <option value="Ongoing">Ongoing</option>
            <option value="Completed">Completed</option>
          </select>

          <div className="sm:col-span-2 lg:col-span-3 xl:col-span-2 grid grid-cols-2 gap-2.5">
            <select
              value={availFilter}
              onChange={(e) => setAvailFilter(e.target.value)}
              aria-label="Filter by availability"
              className={`${adminSelectCls} px-2.5`}
            >
              <option value="All">All Avail.</option>
              <option value="Available">Available</option>
              <option value="Limited Availability">Limited Availability</option>
              <option value="Sold Out">Sold Out</option>
              <option value="Unavailable">Unavailable</option>
            </select>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as 'newest' | 'oldest' | 'updated')}
              aria-label="Sort properties"
              className={`${adminSelectCls} px-2.5`}
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="updated">Updated</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className={adminCardCls}>
          <AdminLoadingState label="Loading property catalog..." />
        </div>
      ) : items.length === 0 ? (
        <div className={adminCardCls}>
          <AdminEmptyState
            icon={Building2}
            title="No properties match your criteria"
            description="Adjust active filters or create a new plotted development to get started."
            action={
              <Link
                to="/admin/properties/new"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#1677C8] text-white text-[13px] font-semibold rounded-xl"
              >
                <Plus className="w-4 h-4" />
                Add Property
              </Link>
            }
          />
        </div>
      ) : (
        <>
          {/* Desktop Table View (hidden on small screens & when Cards mode selected) */}
          {viewMode === 'table' && (
            <div className={`${adminCardCls} hidden md:block overflow-hidden`}>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[#F4F7FB] border-b border-[#E4EAF1] text-[11px] uppercase tracking-wider text-[#708198]">
                      <th className="py-3.5 px-5 font-semibold">Project</th>
                      <th className="py-3.5 px-3 font-semibold">Location &amp; Category</th>
                      <th className="py-3.5 px-3 font-semibold">Plots</th>
                      <th className="py-3.5 px-3 font-semibold">Dev Status</th>
                      <th className="py-3.5 px-3 font-semibold">Availability</th>
                      <th className="py-3.5 px-3 font-semibold">Updated</th>
                      <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4EAF1]">
                    {items.map((row) => (
                      <tr key={row._id} className="hover:bg-[#F4F7FB]/65 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3.5 min-w-[220px]">
                            <img
                              src={row.heroImage}
                              alt={row.title}
                              className="w-16 h-11 rounded-xl object-cover border border-[#E4EAF1] shrink-0 bg-[#F4F7FB]"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Link
                                  to={`/admin/properties/${row._id}/edit`}
                                  className="font-semibold text-[#172B42] hover:text-[#1677C8] truncate"
                                >
                                  {row.title}
                                </Link>
                                {row.featured && (
                                  <Star
                                    className="w-3.5 h-3.5 fill-[#E6A23C] text-[#E6A23C] shrink-0"
                                    aria-label="Featured property"
                                  />
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-[#708198]">
                                <span className="truncate">/{row.slug}</span>
                                {!row.isPublished && (
                                  <AdminBadge variant="neutral">Draft</AdminBadge>
                                )}
                                {row.offerTag && (
                                  <AdminBadge variant="warning">
                                    <Tag className="w-2.5 h-2.5" />
                                    {row.offerTag}
                                  </AdminBadge>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <p className="text-[#172B42] font-medium">{row.location}</p>
                          <p className="text-[11.5px] text-[#708198]">{row.category}</p>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <Link
                            to={`/admin/properties/${row._id}/plots`}
                            className="inline-flex items-center gap-1 text-[#1677C8] hover:underline font-semibold"
                          >
                            {row.plotStats?.totalCount || row.totalPlots || 0} Plots →
                          </Link>
                          {row.plotStats?.totalCount ? (
                            <span className="admin-num block text-[11px] text-[#16A36A] font-medium">
                              {row.plotStats.availableCount} available
                            </span>
                          ) : null}
                        </td>
                        <td className="py-3.5 px-3">
                          <AdminBadge variant={getStatusBadgeVariant(row.developmentStatus)}>
                            {row.developmentStatus}
                          </AdminBadge>
                        </td>
                        <td className="py-3.5 px-3">
                          <AdminBadge variant={getStatusBadgeVariant(row.availabilityStatus)}>
                            {row.availabilityStatus}
                          </AdminBadge>
                        </td>
                        <td className="py-3.5 px-3 admin-num text-[12px] text-[#708198] whitespace-nowrap">
                          {new Date(row.updatedAt).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="flex items-center justify-end gap-1.5">
                            {!row.isArchived && row.isPublished && (
                              <Link
                                to={`/properties/${row.slug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Preview Public Page"
                                className={adminIconBtnCls}
                              >
                                <ExternalLink className="w-3.5 h-3.5 text-[#708198]" />
                              </Link>
                            )}
                            <Link
                              to={`/admin/properties/${row._id}/edit`}
                              title="Edit Property"
                              className={adminIconBtnCls}
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#1677C8]" />
                            </Link>
                            <Link
                              to={`/admin/properties/${row._id}/plots`}
                              title="Manage Plots"
                              className={adminIconBtnCls}
                            >
                              <Grid3X3 className="w-3.5 h-3.5 text-[#12345A]" />
                            </Link>
                            <button
                              type="button"
                              disabled={busyId === row._id}
                              onClick={() => handleDuplicate(row)}
                              title="Duplicate Property"
                              className={adminIconBtnCls}
                            >
                              <Copy className="w-3.5 h-3.5 text-[#708198]" />
                            </button>

                            {canArchive && !row.isArchived && (
                              <button
                                type="button"
                                onClick={() => setConfirmTarget({ row, mode: 'archive' })}
                                title="Archive Property"
                                className={`${adminIconBtnCls} hover:border-[#E6A23C] text-[#E6A23C]`}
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
                                  className={`${adminIconBtnCls} text-[#16A36A]`}
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                                {user?.role === 'Super Admin' && (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmTarget({ row, mode: 'permanent' })}
                                    title="Permanently Delete"
                                    className={`${adminIconBtnCls} hover:border-[#DC4C4C] text-[#DC4C4C]`}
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
            </div>
          )}

          {/* Responsive Property Cards View (always visible on mobile, selectable on desktop) */}
          <div
            className={`${
              viewMode === 'cards' ? 'grid' : 'grid md:hidden'
            } grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5`}
          >
            {items.map((row) => (
              <div
                key={row._id}
                className={`${adminCardCls} overflow-hidden flex flex-col justify-between group hover:border-[#32A5E8]/70 transition-all`}
              >
                <div>
                  <div className="relative aspect-[16/9] bg-[#F4F7FB] overflow-hidden">
                    <img
                      src={row.heroImage}
                      alt={row.title}
                      className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
                    />
                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                      <AdminBadge variant={getStatusBadgeVariant(row.developmentStatus)}>
                        {row.developmentStatus}
                      </AdminBadge>
                      <AdminBadge variant={row.isPublished ? 'success' : 'neutral'}>
                        {row.isPublished ? 'Published' : 'Draft'}
                      </AdminBadge>
                    </div>
                    {row.offerTag && (
                      <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#E6A23C] text-white px-2.5 py-0.5 text-[10.5px] font-bold shadow">
                        <Tag className="w-3 h-3" />
                        {row.offerTag}
                      </span>
                    )}
                  </div>

                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/admin/properties/${row._id}/edit`}
                          className="text-[15px] font-bold text-[#172B42] hover:text-[#1677C8] block truncate"
                        >
                          {row.title}
                        </Link>
                        <p className="inline-flex items-center gap-1 text-[12px] text-[#708198] mt-1">
                          <MapPin className="w-3.5 h-3.5 text-[#1677C8] shrink-0" />
                          <span className="truncate">{row.location}</span>
                        </p>
                      </div>
                      {row.featured && (
                        <Star className="w-4 h-4 fill-[#E6A23C] text-[#E6A23C] shrink-0 mt-0.5" />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F4F7FB] text-[12px]">
                      <span className="text-[#708198] font-medium">{row.category}</span>
                      <AdminBadge variant={getStatusBadgeVariant(row.availabilityStatus)}>
                        {row.availabilityStatus}
                      </AdminBadge>
                    </div>

                    <div className="rounded-xl bg-[#F4F7FB] border border-[#E4EAF1] px-3.5 py-2.5 flex items-center justify-between text-[12px]">
                      <span className="admin-num font-semibold text-[#172B42]">
                        {row.plotStats?.totalCount || row.totalPlots || 0} Plots Total
                      </span>
                      {row.plotStats?.totalCount ? (
                        <span className="admin-num font-semibold text-[#16A36A]">
                          {row.plotStats.availableCount} Available
                        </span>
                      ) : (
                        <span className="text-[#708198]">Configure plots</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3.5 bg-[#F4F7FB]/70 border-t border-[#E4EAF1] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/admin/properties/${row._id}/edit`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#12345A] hover:bg-[#0B2545] text-white text-[12px] font-semibold"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </Link>
                    <Link
                      to={`/admin/properties/${row._id}/plots`}
                      className={`${adminBtnSecondaryCls} py-1.5 px-3 text-[12px]`}
                    >
                      <Grid3X3 className="w-3.5 h-3.5" />
                      Plots
                    </Link>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!row.isArchived && row.isPublished && (
                      <Link
                        to={`/properties/${row.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Preview Public Page"
                        className={adminIconBtnCls}
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#708198]" />
                      </Link>
                    )}
                    <button
                      type="button"
                      disabled={busyId === row._id}
                      onClick={() => handleDuplicate(row)}
                      title="Duplicate Property"
                      className={adminIconBtnCls}
                    >
                      <Copy className="w-3.5 h-3.5 text-[#708198]" />
                    </button>
                    {canArchive && !row.isArchived && (
                      <button
                        type="button"
                        onClick={() => setConfirmTarget({ row, mode: 'archive' })}
                        title="Archive"
                        className={`${adminIconBtnCls} text-[#E6A23C]`}
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canArchive && row.isArchived && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRestore(row)}
                          title="Restore"
                          className={`${adminIconBtnCls} text-[#16A36A]`}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        {user?.role === 'Super Admin' && (
                          <button
                            type="button"
                            onClick={() => setConfirmTarget({ row, mode: 'permanent' })}
                            title="Delete Permanently"
                            className={`${adminIconBtnCls} text-[#DC4C4C]`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <AdminPagination
            page={page}
            totalPages={totalPages}
            summaryText={`${total} properties`}
            onPageChange={(next) => {
              setPage(next);
              fetchProperties(next);
            }}
          />
        </>
      )}

      <AdminConfirmDialog
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.mode === 'permanent'
            ? 'Permanently Delete Property?'
            : 'Archive Property Safely?'
        }
        variant={confirmTarget?.mode === 'permanent' ? 'danger' : 'primary'}
        confirmLabel={
          confirmTarget?.mode === 'permanent'
            ? 'Confirm Permanent Delete'
            : 'Archive Property'
        }
        busy={busyId === confirmTarget?.row._id}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={handleConfirmDelete}
        message={
          confirmTarget ? (
            <>
              Target project:{' '}
              <strong className="text-[#172B42]">{confirmTarget.row.title}</strong>.{' '}
              {confirmTarget.mode === 'archive'
                ? 'Archiving hides this development from public website listings while preserving all plot records and customer enquiry history.'
                : 'Permanent deletion removes unlinked property records permanently from MongoDB and cannot be undone.'}
            </>
          ) : null
        }
      />
    </div>
  );
}
