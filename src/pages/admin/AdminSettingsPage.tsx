import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  KeyRound,
  Activity,
  Loader2,
  Shield,
  Globe,
  Building2,
  Phone,
  Share2,
  Search,
  ArrowRight,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { usePageMeta } from '../../utils/usePageMeta';
import {
  AdminBadge,
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
  AdminPageBanner,
  AdminSectionCard,
  AdminSegmentedTabs,
  adminBtnPrimaryCls,
  adminCardCls,
  adminInputCls,
  adminLabelCls,
  adminSelectCls,
  adminSubCardCls,
} from '../../admin/components/AdminUI';

interface ActivityRow {
  _id: string;
  adminName: string;
  adminEmail: string;
  adminRole: string;
  action: string;
  collectionName: string;
  recordLabel: string;
  summary: string;
  createdAt: string;
}

type SettingsTab = 'security' | 'audit' | 'website';

export function AdminSettingsPage() {
  usePageMeta({
    title: 'Admin Settings & Security | Grace SRK Admin',
    description: 'Change your administrator password, inspect audit logs, and navigate website configuration.',
  });

  const { user } = useAdminAuth();
  const [activeTab, setActiveTab] = useState<SettingsTab>('security');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [logs, setLogs] = useState<ActivityRow[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [collectionFilter, setCollectionFilter] = useState('All');

  const loadLogs = async () => {
    setLoadingLogs(true);
    try {
      const res = await apiRequest<{ logs: ActivityRow[] }>(
        `/api/admin/activity-logs?limit=50&collectionName=${encodeURIComponent(collectionFilter)}`
      );
      setLogs(res.logs || []);
    } catch {
      // Secondary audit log fetch failure should not block page
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collectionFilter]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!currentPassword || newPassword.length < 8) {
      setFeedback({
        type: 'err',
        text: 'Enter your current password and a new password of at least 8 characters.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'err', text: 'New password and confirmation do not match.' });
      return;
    }

    setSavingPwd(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setFeedback({ type: 'ok', text: res.message || 'Password changed successfully.' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await loadLogs();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update password.',
      });
    } finally {
      setSavingPwd(false);
    }
  };

  const initials = (user?.name || user?.email || 'GS')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="space-y-6 max-w-6xl">
      <AdminPageBanner
        eyebrow="Security & Administration"
        title="Admin Account, Security & Audit Console"
        description="Manage your administrator credentials, review database activity logs, and jump directly to website-wide branding, social, and SEO modules."
        actions={
          <AdminSegmentedTabs
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { key: 'security', label: 'Account & Security', icon: KeyRound },
              { key: 'audit', label: 'Activity Audit Log', count: logs.length, icon: Activity },
              { key: 'website', label: 'Website & Brand Links', icon: Globe },
            ]}
          />
        }
      />

      {activeTab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Profile Summary Card */}
          <AdminSectionCard
            className="lg:col-span-5"
            icon={Shield}
            title="Active Administrator Profile"
            subtitle="Verified session details and access scope"
          >
            <div className="space-y-4">
              <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-br from-[#F4F7FB] to-white border border-[#E4EAF1] p-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#12345A] to-[#1677C8] text-white text-lg font-bold shadow-sm">
                  {initials}
                </span>
                <div className="min-w-0">
                  <p className="text-[16px] font-bold text-[#172B42] truncate">{user?.name}</p>
                  <p className="text-[13px] text-[#708198] truncate">{user?.email}</p>
                  <div className="mt-1.5">
                    <AdminBadge variant="blue">{user?.role}</AdminBadge>
                  </div>
                </div>
              </div>

              <div className={adminSubCardCls + ' space-y-2 text-[12.5px]'}>
                <div className="flex items-center justify-between">
                  <span className="text-[#708198]">Session Transport</span>
                  <AdminBadge variant="success">HTTP-Only Cookie</AdminBadge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#708198]">Rate Protection</span>
                  <AdminBadge variant="blue">Active</AdminBadge>
                </div>
              </div>
            </div>
          </AdminSectionCard>

          {/* Change Password Card */}
          <AdminSectionCard
            className="lg:col-span-7"
            icon={Lock}
            title="Update Administrator Password"
            subtitle="Use at least 8 characters with mixed letters and numbers"
            headerRight={
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E4EAF1] bg-[#F4F7FB] text-[12px] font-semibold text-[#12345A] cursor-pointer"
              >
                {showPasswords ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" /> Hide
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" /> Show
                  </>
                )}
              </button>
            }
          >
            <div className="space-y-4">
              <AdminFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

              <form onSubmit={handlePasswordChange} className="space-y-4">
                <div>
                  <label className={adminLabelCls}>Current Password</label>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className={adminInputCls}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={adminLabelCls}>New Password (8+ chars)</label>
                    <input
                      type={showPasswords ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className={adminInputCls}
                    />
                  </div>
                  <div>
                    <label className={adminLabelCls}>Confirm New Password</label>
                    <input
                      type={showPasswords ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={adminInputCls}
                    />
                  </div>
                </div>
                <div className="pt-2 flex justify-end">
                  <button type="submit" disabled={savingPwd} className={adminBtnPrimaryCls}>
                    {savingPwd && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{savingPwd ? 'Updating Password...' : 'Update Password'}</span>
                  </button>
                </div>
              </form>
            </div>
          </AdminSectionCard>
        </div>
      )}

      {activeTab === 'audit' && (
        <AdminSectionCard
          bodyClassName="p-0"
          icon={Activity}
          title="Administrative Activity Audit Log"
          subtitle="Immutable chronological trace of admin changes across MongoDB collections"
          headerRight={
            <select
              value={collectionFilter}
              onChange={(e) => setCollectionFilter(e.target.value)}
              aria-label="Filter activity log by collection"
              className={`${adminSelectCls} py-2 w-auto min-w-[180px]`}
            >
              <option value="All">All Collections</option>
              <option value="Properties">Properties</option>
              <option value="Plots">Plots</option>
              <option value="Enquiries">Enquiries</option>
              <option value="SiteVisitRequests">Site Visits</option>
              <option value="Media">Media</option>
              <option value="WebsiteSettings">Website Content</option>
              <option value="Testimonials">Testimonials</option>
              <option value="AdminUsers">Admin Users</option>
            </select>
          }
        >
          {loadingLogs ? (
            <AdminLoadingState label="Loading activity logs..." />
          ) : logs.length === 0 ? (
            <AdminEmptyState
              icon={Activity}
              title="No activity records under this filter"
              description="Administrative actions will appear here as updates are performed."
            />
          ) : (
            <div className="divide-y divide-[#E4EAF1] max-h-[580px] overflow-y-auto">
              {logs.map((row) => (
                <div
                  key={row._id}
                  className="px-6 py-3.5 text-[13px] flex flex-wrap sm:flex-nowrap items-start justify-between gap-4 hover:bg-[#F4F7FB]/65"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="font-medium text-[#172B42]">{row.summary}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[#708198]">
                      <span className="font-semibold text-[#12345A]">{row.adminName}</span>
                      <span>({row.adminRole})</span>
                      <AdminBadge variant="neutral">{row.collectionName}</AdminBadge>
                      <AdminBadge variant="accent">{row.action}</AdminBadge>
                    </div>
                  </div>
                  <span className="admin-num text-[11.5px] text-[#708198] whitespace-nowrap shrink-0">
                    {new Date(row.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </AdminSectionCard>
      )}

      {activeTab === 'website' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[
            {
              icon: Building2,
              title: 'Company Info, Home & Footer Branding',
              desc: 'Edit homepage banners, brand headlines, hero visuals, and footer summaries inside Website Content.',
              to: '/admin/content',
            },
            {
              icon: Phone,
              title: 'Contact Desk, Offices & WhatsApp',
              desc: 'Configure office phone numbers, official email, Visakhapatnam office coordinates, and WhatsApp settings.',
              to: '/admin/content',
            },
            {
              icon: Share2,
              title: 'Social Media Channels',
              desc: 'Update official WhatsApp, LinkedIn, YouTube, Facebook, and Instagram URLs displayed site-wide.',
              to: '/admin/content',
            },
            {
              icon: Search,
              title: 'SEO Titles & Page Metadata',
              desc: 'Manage page titles, descriptions, and search metadata across public routes and individual properties.',
              to: '/admin/properties',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                to={card.to}
                className={`${adminCardCls} p-6 flex items-start justify-between gap-4 hover:border-[#1677C8] transition-all group`}
              >
                <div className="flex items-start gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#1677C8]/10 text-[#1677C8]">
                    <Icon className="w-5 h-5" />
                  </span>
                  <div className="space-y-1">
                    <h3 className="font-bold text-[15px] text-[#172B42] group-hover:text-[#1677C8] transition-colors">
                      {card.title}
                    </h3>
                    <p className="text-[12.5px] text-[#708198] leading-relaxed">{card.desc}</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#708198] group-hover:text-[#1677C8] shrink-0 mt-1 transition-transform group-hover:translate-x-0.5" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
