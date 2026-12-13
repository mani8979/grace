import React, { useEffect, useState } from 'react';
import { KeyRound, Activity, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { usePageMeta } from '../../utils/usePageMeta';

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

export function AdminSettingsPage() {
  usePageMeta({
    title: 'Admin Settings & Security | Grace SRK Admin',
    description: 'Change your administrator password and review administrative activity logs.',
  });

  const { user } = useAdminAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [logs, setLogs] = useState<ActivityRow[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [collectionFilter, setCollectionFilter] = useState('All');

  const loadLogs = async () => {
    setLoadingLogs(true);
    try {
      const res = await apiRequest<{ logs: ActivityRow[] }>(
        `/api/admin/activity-logs?limit=40&collectionName=${encodeURIComponent(collectionFilter)}`
      );
      setLogs(res.logs || []);
    } catch {
      // Ignore secondary fetch error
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

  return (
    <div className="space-y-8 max-w-5xl">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Account Security & Change Password */}
        <div className="lg:col-span-5 bg-white border border-[#E2E8EF] p-6 space-y-5">
          <div className="flex items-center gap-2 border-b border-[#E2E8EF] pb-3">
            <KeyRound className="w-4 h-4 text-[#1264A0]" />
            <h2 className="admin-section-heading text-xl text-[#1C2733]">Account &amp; Password</h2>
          </div>

          <div className="bg-[#F7F9FB] border border-[#E2E8EF] p-3.5 text-[13px] space-y-1">
            <p className="font-semibold text-[#1C2733]">{user?.name}</p>
            <p className="text-[#55565A]">{user?.email}</p>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1264A0]">
              Role: {user?.role}
            </p>
          </div>

          {feedback && (
            <div
              role="alert"
              className={`p-3 border text-[13px] flex items-center gap-2 ${
                feedback.type === 'ok'
                  ? 'bg-[#F7F9FB] border-[#1264A0]/40 text-[#1C2733]'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-[#1264A0]" />
              ) : (
                <AlertCircle className="w-4 h-4" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <form onSubmit={handlePasswordChange} className="space-y-3.5">
            <div>
              <label className="block text-[12px] font-semibold mb-1">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 border border-[#D4DDE7] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">New Password (8+ chars)</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 border border-[#D4DDE7] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Confirm New Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2 border border-[#D4DDE7] text-[13px]"
              />
            </div>
            <button
              type="submit"
              disabled={savingPwd}
              className="w-full py-2.5 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px] cursor-pointer"
            >
              {savingPwd ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        </div>

        {/* Full Audit Activity Log */}
        <div className="lg:col-span-7 bg-white border border-[#E2E8EF]">
          <div className="px-6 py-4 border-b border-[#E2E8EF] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#1264A0]" />
              <h2 className="admin-section-heading text-xl text-[#1C2733]">
                Administrative Activity Log
              </h2>
            </div>

            <select
              value={collectionFilter}
              onChange={(e) => setCollectionFilter(e.target.value)}
              className="px-3 py-1.5 border border-[#D4DDE7] bg-white text-[12px]"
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
          </div>

          <div className="divide-y divide-[#E2E8EF] max-h-[540px] overflow-y-auto">
            {loadingLogs ? (
              <div className="py-12 flex items-center justify-center gap-2 text-[13px] text-[#55565A]">
                <Loader2 className="w-4 h-4 animate-spin text-[#1264A0]" /> Loading logs...
              </div>
            ) : logs.length === 0 ? (
              <p className="p-6 text-[13px] text-[#55565A]">No activity records under this filter.</p>
            ) : (
              logs.map((row) => (
                <div key={row._id} className="px-6 py-3 text-[13px] flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[#1C2733]">{row.summary}</p>
                    <p className="text-[11px] text-[#55565A] mt-0.5">
                      {row.adminName} ({row.adminRole}) · {row.collectionName} · {row.action}
                    </p>
                  </div>
                  <span className="text-[11px] text-[#55565A] whitespace-nowrap shrink-0">
                    {new Date(row.createdAt).toLocaleString('en-IN')}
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
