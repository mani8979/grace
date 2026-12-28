import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Grid3X3,
  MessageSquareText,
  CalendarClock,
  Plus,
  ArrowRight,
  Clock,
  Activity,
  Quote,
  Image as ImageIcon,
  CheckCircle2,
  BarChart3,
  Layers,
  ExternalLink,
  Phone,
  PhoneOff,
  Loader2,
  Save,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { useSiteData } from '../../context/SiteDataContext';
import { DEFAULT_WEBSITE_SETTINGS } from '../../../lib/websiteContentDefaults';
import { usePageMeta } from '../../utils/usePageMeta';
import {
  AdminBadge,
  AdminErrorState,
  AdminFeedbackBanner,
  AdminLoadingState,
  AdminPageBanner,
  AdminSectionCard,
  AdminStatCard,
  adminBtnSecondaryCls,
  adminInputCls,
  getStatusBadgeVariant,
} from '../../admin/components/AdminUI';

interface DashboardResponse {
  stats: {
    totalProperties: number;
    archivedProperties: number;
    availableProperties: number;
    upcomingProjects: number;
    ongoingProjects: number;
    completedProjects: number;
    soldProperties: number;
    totalPlots: number;
    availablePlots: number;
    bookedPlots?: number;
    reservedPlots: number;
    soldPlots: number;
    registeredPlots?: number;
    blockedPlots: number;
    totalEnquiries: number;
    newEnquiries: number;
    totalSiteVisits: number;
    pendingSiteVisits: number;
    totalMedia: number;
    activeTestimonials: number;
    totalAdmins: number;
  };
  recentProperties: {
    _id: string;
    title: string;
    slug: string;
    location: string;
    category: string;
    developmentStatus: string;
    availabilityStatus: string;
    heroImage: string;
    updatedAt: string;
  }[];
  recentlyUpdatedProperties: {
    _id: string;
    title: string;
    slug?: string;
    location: string;
    developmentStatus: string;
    availabilityStatus: string;
    isPublished: boolean;
    featured: boolean;
    updatedAt: string;
  }[];
  latestEnquiries: {
    _id: string;
    customerName: string;
    phone: string;
    email: string;
    interestedPropertyTitle: string;
    enquiryType: string;
    status: string;
    enquiryDate: string;
  }[];
  latestSiteVisits?: {
    _id: string;
    customerName: string;
    phone: string;
    propertyTitle: string;
    preferredVisitDate: string;
    preferredTime: string;
    status: string;
    createdAt: string;
  }[];
  recentActivities: {
    _id: string;
    adminName: string;
    action: string;
    collectionName: string;
    recordLabel: string;
    summary: string;
    createdAt: string;
  }[];
  callControl?: {
    callEnabled: boolean;
    phone: string | null;
    callDisabledTitle?: string;
    callDisabledMessage?: string;
  };
}

export function AdminDashboardPage() {
  usePageMeta({
    title: 'Admin Dashboard | Grace SRK Builders & Developers',
    description: 'Operations overview for Grace SRK properties, plots, enquiries, and content.',
  });

  const { user } = useAdminAuth();
  const { refreshSiteData } = useSiteData();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [callEnabled, setCallEnabled] = useState(true);
  const [callPhoneInput, setCallPhoneInput] = useState('');
  const [callDisabledTitleInput, setCallDisabledTitleInput] = useState(
    DEFAULT_WEBSITE_SETTINGS.contact.callDisabledTitle
  );
  const [callDisabledMessageInput, setCallDisabledMessageInput] = useState(
    DEFAULT_WEBSITE_SETTINGS.contact.callDisabledMessage
  );
  const [savingCall, setSavingCall] = useState(false);
  const [callFeedback, setCallFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<DashboardResponse>('/api/admin/dashboard');
      setData(res);
      setCallEnabled(res.callControl?.callEnabled !== false);
      setCallPhoneInput(res.callControl?.phone || '');
      setCallDisabledTitleInput(
        res.callControl?.callDisabledTitle || DEFAULT_WEBSITE_SETTINGS.contact.callDisabledTitle
      );
      setCallDisabledMessageInput(
        res.callControl?.callDisabledMessage || DEFAULT_WEBSITE_SETTINGS.contact.callDisabledMessage
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const updateCallSettings = async (patch: {
    callEnabled?: boolean;
    phone?: string;
    callDisabledTitle?: string;
    callDisabledMessage?: string;
  }) => {
    if (savingCall) return;
    setSavingCall(true);
    setCallFeedback(null);
    try {
      const res = await apiRequest<{
        callEnabled: boolean;
        phone: string | null;
        callDisabledTitle: string;
        callDisabledMessage: string;
        message: string;
      }>('/api/admin/settings/call-status', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setCallEnabled(res.callEnabled);
      setCallPhoneInput(res.phone || '');
      setCallDisabledTitleInput(
        res.callDisabledTitle || DEFAULT_WEBSITE_SETTINGS.contact.callDisabledTitle
      );
      setCallDisabledMessageInput(
        res.callDisabledMessage || DEFAULT_WEBSITE_SETTINGS.contact.callDisabledMessage
      );
      setCallFeedback({ type: 'ok', text: res.message });
      await refreshSiteData(true);
    } catch (err) {
      setCallFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update calling settings.',
      });
    } finally {
      setSavingCall(false);
    }
  };

  if (loading) {
    return <AdminLoadingState label="Loading live MongoDB portfolio telemetry..." />;
  }

  if (error || !data) {
    return (
      <AdminErrorState
        message={error || 'Dashboard data unavailable.'}
        onRetry={loadDashboard}
      />
    );
  }

  const { stats } = data;
  const publishedRecentCount = data.recentlyUpdatedProperties.filter((p) => p.isPublished).length;
  const bookedPlots = stats.bookedPlots || 0;
  const registeredPlots = stats.registeredPlots || 0;

  const plotSegments = [
    { label: 'Available', count: stats.availablePlots, color: 'bg-[#16A36A]', dot: '#16A36A' },
    { label: 'Booked', count: bookedPlots, color: 'bg-[#1677C8]', dot: '#1677C8' },
    { label: 'Reserved', count: stats.reservedPlots, color: 'bg-[#E6A23C]', dot: '#E6A23C' },
    { label: 'Sold', count: stats.soldPlots, color: 'bg-[#DC4C4C]', dot: '#DC4C4C' },
    { label: 'Registered', count: registeredPlots, color: 'bg-[#12345A]', dot: '#12345A' },
    { label: 'Blocked', count: stats.blockedPlots, color: 'bg-[#708198]', dot: '#708198' },
  ];

  const safePlotTotal = Math.max(1, stats.totalPlots);
  const safePropTotal = Math.max(1, stats.totalProperties);

  return (
    <div className="space-y-6">
      {/* Welcome Curved Enterprise Hero Banner */}
      <AdminPageBanner
        eyebrow="Grace SRK Executive Portfolio & Lead Desk"
        title={`Welcome back, ${user?.name || 'Administrator'}`}
        description="Real-time operational metrics across plotted developments, interactive 2D/3D inventory, customer enquiries, site visit appointments, and published website media."
        meta={
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#8CD6FF]" />
              {stats.availableProperties} Available Lands
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white">
              <Quote className="w-3.5 h-3.5 text-[#8CD6FF]" />
              {stats.activeTestimonials} Live Testimonials
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white">
              <ImageIcon className="w-3.5 h-3.5 text-[#8CD6FF]" />
              {stats.totalMedia} Media Assets
            </span>
          </>
        }
        actions={
          <>
            <Link
              to="/admin/properties/new"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white text-[#0B2545] hover:bg-[#F4F7FB] text-[13px] font-semibold rounded-xl shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4 text-[#1677C8]" />
              <span>Add Property</span>
            </Link>
            <Link
              to="/admin/properties"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[13px] font-semibold rounded-xl transition-colors"
            >
              <Building2 className="w-4 h-4" />
              <span>Properties &amp; Plots</span>
            </Link>
            <Link
              to="/admin/media"
              className="admin-num inline-flex items-center gap-1.5 px-4 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-[13px] font-semibold rounded-xl transition-colors"
            >
              <ImageIcon className="w-4 h-4" />
              <span>Media ({stats.totalMedia})</span>
            </Link>
          </>
        }
      />

      {/* Website Direct Calling Enable / Disable Control */}
      <AdminSectionCard
        icon={callEnabled ? Phone : PhoneOff}
        title="Website Call Button Control"
        subtitle={
          callEnabled
            ? 'Direct phone calling is ENABLED on public Call buttons.'
            : 'Calling is DISABLED — clicking Call asks visitors to message on WhatsApp.'
        }
        headerRight={
          <div className="flex flex-wrap items-center gap-2.5">
            <AdminBadge variant={callEnabled ? 'success' : 'danger'}>
              {callEnabled ? 'Calling Enabled' : 'Calling Disabled'}
            </AdminBadge>
            <button
              type="button"
              data-testid="dashboard-call-toggle-btn"
              disabled={savingCall}
              onClick={() =>
                updateCallSettings({
                  callEnabled: !callEnabled,
                  phone: callPhoneInput,
                  callDisabledTitle: callDisabledTitleInput,
                  callDisabledMessage: callDisabledMessageInput,
                })
              }
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${
                callEnabled
                  ? 'bg-[#DC4C4C] hover:bg-[#B83B3B] text-white'
                  : 'bg-[#16A36A] hover:bg-[#128A58] text-white'
              }`}
            >
              {savingCall ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : callEnabled ? (
                <PhoneOff className="w-4 h-4" />
              ) : (
                <Phone className="w-4 h-4" />
              )}
              <span>{callEnabled ? 'Disable Calling' : 'Enable Calling'}</span>
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <AdminFeedbackBanner feedback={callFeedback} onDismiss={() => setCallFeedback(null)} />
          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="dashboard-call-phone-input"
              className="text-[12.5px] font-semibold text-[#172B42] shrink-0"
            >
              Business Call Number:
            </label>
            <input
              id="dashboard-call-phone-input"
              data-testid="dashboard-call-phone-input"
              type="tel"
              value={callPhoneInput}
              onChange={(e) => setCallPhoneInput(e.target.value)}
              placeholder="+91 9XXXXXXXXX"
              className={`${adminInputCls} max-w-[240px] py-1.5 text-[13px]`}
            />
            <button
              type="button"
              data-testid="dashboard-save-number-btn"
              disabled={savingCall}
              onClick={() => updateCallSettings({ phone: callPhoneInput })}
              className={`${adminBtnSecondaryCls} py-1.5 text-[12.5px]`}
            >
              {savingCall ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1677C8]" />
              ) : (
                <Save className="w-3.5 h-3.5 text-[#1677C8]" />
              )}
              <span>Save Number</span>
            </button>
          </div>

          <div className="rounded-xl border border-[#E4EAF1] bg-[#F8FAFD] p-3.5 space-y-2.5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="dashboard-call-disabled-title"
                  className="block text-[11.5px] font-semibold text-[#172B42] mb-1"
                >
                  Disabled Call Popup Heading
                </label>
                <input
                  id="dashboard-call-disabled-title"
                  data-testid="dashboard-call-disabled-title"
                  type="text"
                  value={callDisabledTitleInput}
                  onChange={(e) => setCallDisabledTitleInput(e.target.value)}
                  placeholder={DEFAULT_WEBSITE_SETTINGS.contact.callDisabledTitle}
                  className={`${adminInputCls} py-1.5 text-[13px] bg-white`}
                />
              </div>
              <div>
                <label
                  htmlFor="dashboard-call-disabled-message"
                  className="block text-[11.5px] font-semibold text-[#172B42] mb-1"
                >
                  Disabled Call Popup Message
                </label>
                <input
                  id="dashboard-call-disabled-message"
                  data-testid="dashboard-call-disabled-message"
                  type="text"
                  value={callDisabledMessageInput}
                  onChange={(e) => setCallDisabledMessageInput(e.target.value)}
                  placeholder={DEFAULT_WEBSITE_SETTINGS.contact.callDisabledMessage}
                  className={`${adminInputCls} py-1.5 text-[13px] bg-white`}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <p className="text-[11.5px] text-[#708198]">
                Shown when calling is disabled and a visitor taps any public <strong>Call</strong> button.
              </p>
              <button
                type="button"
                data-testid="dashboard-save-call-text-btn"
                disabled={savingCall}
                onClick={() =>
                  updateCallSettings({
                    callDisabledTitle: callDisabledTitleInput,
                    callDisabledMessage: callDisabledMessageInput,
                  })
                }
                className={`${adminBtnSecondaryCls} py-1.5 text-[12.5px]`}
              >
                {savingCall ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1677C8]" />
                ) : (
                  <Save className="w-3.5 h-3.5 text-[#1677C8]" />
                )}
                <span>Save Disabled Text</span>
              </button>
            </div>
          </div>
        </div>
      </AdminSectionCard>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <AdminStatCard
          label="Total Properties"
          value={stats.totalProperties}
          sub={`${stats.availableProperties} active · ${stats.archivedProperties} archived`}
          icon={Building2}
          tone="navy"
          to="/admin/properties"
        />
        <AdminStatCard
          label="Upcoming / Ongoing"
          value={stats.upcomingProjects + stats.ongoingProjects}
          sub={`${stats.ongoingProjects} ongoing · ${stats.upcomingProjects} upcoming`}
          icon={Clock}
          tone="accent"
          to="/admin/properties"
        />
        <AdminStatCard
          label="Sold / Closed Lands"
          value={stats.soldProperties}
          sub={`${stats.completedProjects} completed projects`}
          icon={Layers}
          tone="danger"
          to="/admin/properties"
        />
        <AdminStatCard
          label="Individual Plots"
          value={stats.totalPlots}
          sub={`${stats.availablePlots} avail · ${stats.soldPlots} sold`}
          icon={Grid3X3}
          tone="success"
          to="/admin/properties"
        />
        <AdminStatCard
          label="Customer Enquiries"
          value={stats.totalEnquiries}
          sub={`${stats.newEnquiries} new awaiting review`}
          icon={MessageSquareText}
          tone="blue"
          to="/admin/enquiries"
        />
        <AdminStatCard
          label="Pending Site Visits"
          value={stats.pendingSiteVisits}
          sub={`${stats.totalSiteVisits} total visit requests`}
          icon={CalendarClock}
          tone="warning"
          to="/admin/site-visits"
        />
      </div>

      {/* Visual Analytics Row (100% live backend metrics) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <AdminSectionCard
          className="lg:col-span-7"
          icon={BarChart3}
          title="Plot Inventory Distribution"
          subtitle={`Live breakdown across ${stats.totalPlots} managed plots`}
          headerRight={
            <Link
              to="/admin/properties"
              className="text-[12px] font-semibold text-[#1677C8] hover:underline inline-flex items-center gap-1"
            >
              Open Lands <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        >
          <div className="space-y-5">
            <div className="h-4 w-full overflow-hidden rounded-full bg-[#F4F7FB] border border-[#E4EAF1] flex">
              {plotSegments.map((seg) =>
                seg.count > 0 ? (
                  <div
                    key={seg.label}
                    style={{ width: `${(seg.count / safePlotTotal) * 100}%` }}
                    title={`${seg.label}: ${seg.count}`}
                    className={`${seg.color} h-full transition-all`}
                  />
                ) : null
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {plotSegments.map((seg) => (
                <div
                  key={seg.label}
                  className="rounded-xl border border-[#E4EAF1] bg-[#F4F7FB]/70 px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <span className="inline-flex items-center gap-2 text-[12px] font-medium text-[#708198]">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: seg.dot }}
                    />
                    {seg.label}
                  </span>
                  <span className="admin-num text-[14px] font-bold text-[#172B42]">
                    {seg.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </AdminSectionCard>

        <AdminSectionCard
          className="lg:col-span-5"
          icon={Building2}
          title="Portfolio Stage & Publishing"
          subtitle={`${publishedRecentCount} recent project(s) live on website`}
          headerRight={
            <Link
              to="/admin/content"
              className="text-[12px] font-semibold text-[#1677C8] hover:underline inline-flex items-center gap-1"
            >
              Website CMS <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        >
          <div className="space-y-3.5">
            {[
              {
                label: 'Ongoing Developments',
                count: stats.ongoingProjects,
                bar: 'bg-[#1677C8]',
              },
              {
                label: 'Upcoming Developments',
                count: stats.upcomingProjects,
                bar: 'bg-[#32A5E8]',
              },
              {
                label: 'Completed Projects',
                count: stats.completedProjects,
                bar: 'bg-[#16A36A]',
              },
              {
                label: 'Active Testimonials',
                count: stats.activeTestimonials,
                bar: 'bg-[#12345A]',
              },
            ].map((row) => {
              const pct =
                row.label === 'Active Testimonials'
                  ? Math.min(100, row.count * 20)
                  : Math.round((row.count / safePropTotal) * 100);
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-medium text-[#172B42]">{row.label}</span>
                    <span className="admin-num font-bold text-[#12345A]">{row.count}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#F4F7FB] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${row.bar} transition-all`}
                      style={{ width: `${row.count > 0 ? Math.max(8, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </AdminSectionCard>
      </div>

      {/* Recent Properties & Recently Updated */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <AdminSectionCard
          className="lg:col-span-7"
          bodyClassName="p-0"
          icon={Building2}
          title="Recent Properties & Lands"
          subtitle="Click a project to edit details, upload media, or configure 2D/3D plots"
          headerRight={
            <Link
              to="/admin/properties"
              className="text-[12px] font-semibold text-[#1677C8] hover:underline inline-flex items-center gap-1"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        >
          <div className="divide-y divide-[#E4EAF1]">
            {data.recentProperties.length === 0 ? (
              <p className="p-6 text-[13px] text-[#708198]">No properties created yet.</p>
            ) : (
              data.recentProperties.map((prop) => (
                <div
                  key={prop._id}
                  className="px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 hover:bg-[#F4F7FB]/65 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={prop.heroImage}
                      alt={prop.title}
                      className="w-16 h-11 rounded-xl object-cover border border-[#E4EAF1] shrink-0 bg-[#F4F7FB]"
                    />
                    <div className="min-w-0">
                      <Link
                        to={`/admin/properties/${prop._id}/edit`}
                        className="text-[14px] font-semibold text-[#172B42] hover:text-[#1677C8] truncate block"
                      >
                        {prop.title}
                      </Link>
                      <p className="text-[12px] text-[#708198] truncate">
                        {prop.location} · {prop.category}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <AdminBadge variant={getStatusBadgeVariant(prop.developmentStatus)}>
                      {prop.developmentStatus}
                    </AdminBadge>
                    <AdminBadge variant={getStatusBadgeVariant(prop.availabilityStatus)}>
                      {prop.availabilityStatus}
                    </AdminBadge>
                    <Link
                      to={`/admin/properties/${prop._id}/plots`}
                      title="Manage Plots"
                      className="p-1.5 rounded-lg border border-[#E4EAF1] bg-white hover:border-[#1677C8] text-[#12345A]"
                    >
                      <Grid3X3 className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </AdminSectionCard>

        <AdminSectionCard
          className="lg:col-span-5"
          bodyClassName="p-0"
          icon={Clock}
          title="Recently Updated Projects"
          subtitle="Latest database edits & website publication state"
          headerRight={
            <Link
              to="/admin/properties/new"
              className="text-[12px] font-semibold text-[#1677C8] hover:underline inline-flex items-center gap-1"
            >
              + New <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        >
          <div className="divide-y divide-[#E4EAF1]">
            {data.recentlyUpdatedProperties.length === 0 ? (
              <p className="p-6 text-[13px] text-[#708198]">No updates recorded yet.</p>
            ) : (
              data.recentlyUpdatedProperties.map((p) => (
                <div
                  key={p._id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F4F7FB]/65 transition-colors"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/admin/properties/${p._id}/edit`}
                      className="text-[13.5px] font-semibold text-[#172B42] hover:text-[#1677C8] truncate block"
                    >
                      {p.title}
                    </Link>
                    <div className="flex items-center gap-2 mt-1">
                      <AdminBadge variant={p.isPublished ? 'success' : 'neutral'}>
                        {p.isPublished ? 'Published' : 'Draft'}
                      </AdminBadge>
                      {p.featured && <AdminBadge variant="accent">Featured</AdminBadge>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="admin-num text-[11.5px] text-[#708198]">
                      {new Date(p.updatedAt).toLocaleDateString('en-IN')}
                    </span>
                    {p.isPublished && p.slug && (
                      <Link
                        to={`/properties/${p.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open Live Property"
                        className="p-1.5 rounded-lg border border-[#E4EAF1] text-[#1677C8] hover:bg-[#F4F7FB]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </AdminSectionCard>
      </div>

      {/* Latest Enquiries & Recent Admin Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <AdminSectionCard
          className="lg:col-span-6"
          bodyClassName="p-0"
          icon={MessageSquareText}
          title="Latest Customer Enquiries"
          subtitle="Live submissions from Contact, Property, and Join forms"
          headerRight={
            <Link
              to="/admin/enquiries"
              className="text-[12px] font-semibold text-[#1677C8] hover:underline inline-flex items-center gap-1"
            >
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        >
          <div className="overflow-x-auto">
            {data.latestEnquiries.length === 0 ? (
              <p className="p-6 text-[13px] text-[#708198]">
                No customer enquiries received yet. Submissions from Contact, Property, and Join forms will appear here.
              </p>
            ) : (
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#F4F7FB]/85 border-b border-[#E4EAF1] text-[11px] uppercase tracking-wider text-[#708198]">
                    <th className="py-2.5 px-5 font-semibold">Customer</th>
                    <th className="py-2.5 px-3 font-semibold">Property Interest</th>
                    <th className="py-2.5 px-5 font-semibold text-right">Status &amp; Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAF1]">
                  {data.latestEnquiries.map((enq) => (
                    <tr key={enq._id} className="hover:bg-[#F4F7FB]/60">
                      <td className="py-3 px-5">
                        <p className="font-semibold text-[#172B42]">{enq.customerName}</p>
                        <p className="text-[11.5px] text-[#708198]">{enq.phone}</p>
                      </td>
                      <td className="py-3 px-3 text-[#708198] max-w-[200px] truncate">
                        {enq.interestedPropertyTitle}
                      </td>
                      <td className="py-3 px-5 text-right shrink-0">
                        <AdminBadge variant={getStatusBadgeVariant(enq.status)}>
                          {enq.status}
                        </AdminBadge>
                        <p className="admin-num text-[11px] text-[#708198] mt-1">
                          {new Date(enq.enquiryDate).toLocaleDateString('en-IN')}
                        </p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </AdminSectionCard>

        <AdminSectionCard
          className="lg:col-span-6"
          bodyClassName="p-0"
          icon={Activity}
          title="Recent Admin Activity"
          subtitle="Audited administrative changes across collections"
          headerRight={
            <Link
              to="/admin/settings"
              className="text-[12px] font-semibold text-[#1677C8] hover:underline inline-flex items-center gap-1"
            >
              Full Audit Log <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        >
          <div className="divide-y divide-[#E4EAF1] max-h-[360px] overflow-y-auto">
            {data.recentActivities.length === 0 ? (
              <p className="p-6 text-[13px] text-[#708198]">No administrative actions logged yet.</p>
            ) : (
              data.recentActivities.map((act) => (
                <div
                  key={act._id}
                  className="px-5 py-3 text-[13px] flex items-start justify-between gap-3 hover:bg-[#F4F7FB]/55"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#172B42]">{act.summary}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] text-[#708198]">
                      <span className="font-semibold text-[#12345A]">{act.adminName}</span>
                      <span>·</span>
                      <AdminBadge variant="neutral">{act.collectionName}</AdminBadge>
                      <span>{act.action}</span>
                    </div>
                  </div>
                  <span className="admin-num text-[11px] text-[#708198] shrink-0">
                    {new Date(act.createdAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </AdminSectionCard>
      </div>
    </div>
  );
}
