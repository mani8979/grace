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
  AlertCircle,
  Loader2,
  Activity,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { usePageMeta } from '../../utils/usePageMeta';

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
    reservedPlots: number;
    soldPlots: number;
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
  recentActivities: {
    _id: string;
    adminName: string;
    action: string;
    collectionName: string;
    recordLabel: string;
    summary: string;
    createdAt: string;
  }[];
}

export function AdminDashboardPage() {
  usePageMeta({
    title: 'Admin Dashboard | Grace SRK Builders & Developers',
    description: 'Operations overview for Grace SRK properties, plots, enquiries, and content.',
  });

  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<DashboardResponse>('/api/admin/dashboard');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="py-20 flex items-center justify-center gap-3 text-[#55565A]">
        <Loader2 className="w-5 h-5 animate-spin text-[#1264A0]" />
        <span className="text-[14px]">Loading live MongoDB metrics...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-red-50 border border-red-200 p-6 flex items-center justify-between gap-4 text-red-800 text-[14px]">
        <div className="flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error || 'Dashboard data unavailable.'}</span>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          className="px-4 py-2 bg-white border border-red-300 text-red-900 font-semibold rounded-[2px] cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const { stats } = data;

  const statCards = [
    {
      label: 'Total Properties',
      value: stats.totalProperties,
      sub: `${stats.availableProperties} active · ${stats.archivedProperties} archived`,
      icon: Building2,
      accent: 'border-t-[#1264A0]',
      to: '/admin/properties',
    },
    {
      label: 'Upcoming Projects',
      value: stats.upcomingProjects,
      sub: `${stats.ongoingProjects} ongoing · ${stats.completedProjects} completed`,
      icon: Clock,
      accent: 'border-t-[#20B7D5]',
      to: '/admin/properties',
    },
    {
      label: 'Sold Out Properties',
      value: stats.soldProperties,
      sub: 'Properties marked completely sold',
      icon: Building2,
      accent: 'border-t-[#55565A]',
      to: '/admin/properties',
    },
    {
      label: 'Individual Plots',
      value: stats.totalPlots,
      sub: `${stats.availablePlots} available · ${stats.reservedPlots} reserved · ${stats.soldPlots} sold`,
      icon: Grid3X3,
      accent: 'border-t-[#A6CA45]',
      to: '/admin/properties',
    },
    {
      label: 'Customer Enquiries',
      value: stats.totalEnquiries,
      sub: `${stats.newEnquiries} new awaiting review`,
      icon: MessageSquareText,
      accent: 'border-t-[#1264A0]',
      to: '/admin/enquiries',
    },
    {
      label: 'Pending Site Visits',
      value: stats.pendingSiteVisits,
      sub: `${stats.totalSiteVisits} total visit requests`,
      icon: CalendarClock,
      accent: 'border-t-[#20B7D5]',
      to: '/admin/site-visits',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Quick Action Bar */}
      <div className="bg-white border border-[#E2E8EF] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
            Grace SRK Portfolio &amp; Lead Desk
          </p>
          <p className="text-[14px] text-[#55565A] mt-0.5">
            Live database overview across properties, plot inventory, enquiries, and site visits.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/admin/properties/new"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px] transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Property
          </Link>
          <Link
            to="/admin/properties"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#1264A0] text-[#1264A0] hover:bg-[#F7F9FB] text-[13px] font-semibold rounded-[2px] transition-colors"
          >
            <Building2 className="w-4 h-4" />
            Manage Properties &amp; Plots
          </Link>
          <Link
            to="/admin/media"
            className="admin-num inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#E2E8EF] text-[#1C2733] hover:border-[#1264A0] text-[13px] font-semibold rounded-[2px] transition-colors"
          >
            Media Library ({stats.totalMedia})
          </Link>
        </div>
      </div>

      {/* Live DB Statistic Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className={`bg-white border border-[#E2E8EF] border-t-2 ${card.accent} p-5 hover:border-[#1264A0]/50 transition-colors flex flex-col justify-between gap-3`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#55565A]">
                    {card.label}
                  </p>
                  <p className="admin-kpi-value text-[#1C2733] mt-2">
                    {card.value}
                  </p>
                </div>
                <Icon className="w-5 h-5 text-[#1264A0] shrink-0 mt-0.5" />
              </div>
              <p className="admin-num text-[12px] text-[#55565A] border-t border-[#F0F4F8] pt-2.5">
                {card.sub}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Property Status Summary & Recently Updated */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Properties */}
        <div className="lg:col-span-7 bg-white border border-[#E2E8EF] flex flex-col">
          <div className="px-6 py-4 border-b border-[#E2E8EF] flex items-center justify-between">
            <h2 className="admin-section-heading text-xl text-[#1C2733]">
              Recent Properties &amp; Lands
            </h2>
            <Link
              to="/admin/properties"
              className="text-[12px] font-semibold text-[#1264A0] hover:underline inline-flex items-center gap-1"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-[#E2E8EF]">
            {data.recentProperties.length === 0 ? (
              <p className="p-6 text-[13px] text-[#55565A]">No properties created yet.</p>
            ) : (
              data.recentProperties.map((prop) => (
                <div
                  key={prop._id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F7F9FB]/60"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={prop.heroImage}
                      alt={prop.title}
                      className="w-14 h-10 object-cover border border-[#E2E8EF] shrink-0"
                    />
                    <div className="min-w-0">
                      <Link
                        to={`/admin/properties/${prop._id}/edit`}
                        className="text-[14px] font-semibold text-[#1C2733] hover:text-[#1264A0] truncate block"
                      >
                        {prop.title}
                      </Link>
                      <p className="text-[12px] text-[#55565A] truncate">
                        {prop.location} · {prop.category}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2.5 py-0.5 bg-[#F7F9FB] border border-[#E2E8EF] text-[11px] font-semibold text-[#1264A0]">
                      {prop.developmentStatus}
                    </span>
                    <span className="px-2.5 py-0.5 bg-[#1264A0]/10 text-[11px] font-semibold text-[#164B78]">
                      {prop.availabilityStatus}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Portfolio Breakdown & Recently Updated */}
        <div className="lg:col-span-5 bg-white border border-[#E2E8EF] p-6 space-y-5">
          <h2 className="admin-section-heading text-xl text-[#1C2733]">
            Property Status Summary
          </h2>
          <div className="grid grid-cols-2 gap-3 text-[13px]">
            <div className="bg-[#F7F9FB] border border-[#E2E8EF] p-3.5">
              <span className="text-[#55565A] block text-[11px] font-semibold uppercase tracking-[0.06em]">
                Ongoing
              </span>
              <span className="admin-summary-value block mt-1 text-[#1264A0]">
                {stats.ongoingProjects}
              </span>
            </div>
            <div className="bg-[#F7F9FB] border border-[#E2E8EF] p-3.5">
              <span className="text-[#55565A] block text-[11px] font-semibold uppercase tracking-[0.06em]">
                Upcoming
              </span>
              <span className="admin-summary-value block mt-1 text-[#164B78]">
                {stats.upcomingProjects}
              </span>
            </div>
            <div className="bg-[#F7F9FB] border border-[#E2E8EF] p-3.5">
              <span className="text-[#55565A] block text-[11px] font-semibold uppercase tracking-[0.06em]">
                Completed
              </span>
              <span className="admin-summary-value block mt-1 text-[#1C2733]">
                {stats.completedProjects}
              </span>
            </div>
            <div className="bg-[#F7F9FB] border border-[#E2E8EF] p-3.5">
              <span className="text-[#55565A] block text-[11px] font-semibold uppercase tracking-[0.06em]">
                Sold Out
              </span>
              <span className="admin-summary-value block mt-1 text-[#55565A]">
                {stats.soldProperties}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-[#E2E8EF] space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1264A0]">
              Recently Updated Projects
            </p>
            <div className="divide-y divide-[#F0F4F8]">
              {data.recentlyUpdatedProperties.map((p) => (
                <div key={p._id} className="py-2 flex items-center justify-between gap-2 text-[13px]">
                  <Link
                    to={`/admin/properties/${p._id}/edit`}
                    className="font-medium text-[#1C2733] hover:text-[#1264A0] truncate"
                  >
                    {p.title}
                  </Link>
                  <span className="text-[11px] text-[#55565A] shrink-0">
                    {new Date(p.updatedAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Latest Enquiries & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-[#E2E8EF]">
          <div className="px-6 py-4 border-b border-[#E2E8EF] flex items-center justify-between">
            <h2 className="admin-section-heading text-xl text-[#1C2733]">
              Latest Customer Enquiries
            </h2>
            <Link
              to="/admin/enquiries"
              className="text-[12px] font-semibold text-[#1264A0] hover:underline inline-flex items-center gap-1"
            >
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-[#E2E8EF]">
            {data.latestEnquiries.length === 0 ? (
              <p className="p-6 text-[13px] text-[#55565A]">
                No customer enquiries received yet. Submissions from Contact, Property, and Join forms will appear here.
              </p>
            ) : (
              data.latestEnquiries.map((enq) => (
                <div key={enq._id} className="px-6 py-3.5 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[#1C2733] truncate">
                      {enq.customerName}
                    </p>
                    <p className="text-[12px] text-[#55565A] truncate">
                      {enq.phone} · {enq.interestedPropertyTitle}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-block px-2 py-0.5 bg-[#F7F9FB] border border-[#E2E8EF] text-[11px] font-semibold text-[#1264A0]">
                      {enq.status}
                    </span>
                    <p className="text-[11px] text-[#55565A] mt-1">
                      {new Date(enq.enquiryDate).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-[#E2E8EF]">
          <div className="px-6 py-4 border-b border-[#E2E8EF] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#1264A0]" />
              <h2 className="admin-section-heading text-xl text-[#1C2733]">
                Recent Admin Activity
              </h2>
            </div>
            <Link
              to="/admin/settings"
              className="text-[12px] font-semibold text-[#1264A0] hover:underline"
            >
              Full Audit Log
            </Link>
          </div>
          <div className="divide-y divide-[#E2E8EF] max-h-[360px] overflow-y-auto">
            {data.recentActivities.length === 0 ? (
              <p className="p-6 text-[13px] text-[#55565A]">No administrative actions logged yet.</p>
            ) : (
              data.recentActivities.map((act) => (
                <div key={act._id} className="px-6 py-3 text-[13px] flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[#1C2733]">{act.summary}</p>
                    <p className="text-[11px] text-[#55565A] mt-0.5">
                      {act.adminName} · {act.collectionName} ({act.action})
                    </p>
                  </div>
                  <span className="text-[11px] text-[#55565A] shrink-0">
                    {new Date(act.createdAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
