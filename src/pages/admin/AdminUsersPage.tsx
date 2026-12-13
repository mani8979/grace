import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Shield,
  X,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { useAdminAuth, AdminRole } from '../../admin/AdminAuthContext';
import { usePageMeta } from '../../utils/usePageMeta';

interface AdminAccountRow {
  _id: string;
  name: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export function AdminUsersPage() {
  usePageMeta({
    title: 'Admin Users | Grace SRK Admin',
    description: 'Manage authorized Super Admin, Admin, and Editor accounts.',
  });

  const { user: currentUser } = useAdminAuth();
  const [users, setUsers] = useState<AdminAccountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Admin' as AdminRole,
  });
  const [saving, setSaving] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ users: AdminAccountRow[] }>('/api/admin/users');
      setUsers(res.users || []);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to fetch users.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const isSuperAdmin = currentUser?.role === 'Super Admin';

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!form.name.trim() || !form.email.trim() || form.password.length < 8) {
      setFeedback({ type: 'err', text: 'Provide name, valid email, and password (8+ chars).' });
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setFeedback({ type: 'ok', text: res.message });
      setModalOpen(false);
      setForm({ name: '', email: '', password: '', role: 'Admin' });
      await loadUsers();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Create failed.' });
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (row: AdminAccountRow) => {
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/users/${row._id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !row.isActive }),
      });
      setFeedback({ type: 'ok', text: `Updated status for ${row.email}.` });
      await loadUsers();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const changeRole = async (row: AdminAccountRow, role: AdminRole) => {
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/users/${row._id}`, {
        method: 'PUT',
        body: JSON.stringify({ role }),
      });
      setFeedback({ type: 'ok', text: `Role for ${row.email} set to ${role}.` });
      await loadUsers();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Role update failed.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-[13px] text-[#55565A]">
          Role-based accounts: <strong>Super Admin</strong>, <strong>Admin</strong>, and <strong>Editor</strong>. Public registration is disabled.
        </p>
        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px] cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Add Admin User
          </button>
        )}
      </div>

      {feedback && (
        <div
          role="alert"
          className={`p-3.5 border text-[13px] flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-[#F7F9FB] border-[#1264A0]/40 text-[#1C2733]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 text-[#1264A0]" /> : <AlertCircle className="w-4 h-4" />}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="bg-white border border-[#E2E8EF] overflow-x-auto">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-[#55565A]">
            <Loader2 className="w-5 h-5 animate-spin text-[#1264A0]" />
            Loading accounts...
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F7F9FB] border-b border-[#E2E8EF] text-[#1C2733]">
                <th className="py-3 px-4 font-semibold">Name</th>
                <th className="py-3 px-4 font-semibold">Email</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Last Login</th>
                {isSuperAdmin && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8EF]">
              {users.map((row) => (
                <tr key={row._id} className="hover:bg-[#F7F9FB]/60">
                  <td className="py-3 px-4 font-semibold text-[#1C2733]">{row.name}</td>
                  <td className="py-3 px-4 text-[#55565A]">{row.email}</td>
                  <td className="py-3 px-4">
                    {isSuperAdmin && row._id !== currentUser?.id ? (
                      <select
                        value={row.role}
                        onChange={(e) => changeRole(row, e.target.value as AdminRole)}
                        className="px-2.5 py-1 border border-[#D4DDE7] bg-white text-[12px] font-medium"
                      >
                        <option value="Super Admin">Super Admin</option>
                        <option value="Admin">Admin</option>
                        <option value="Editor">Editor</option>
                      </select>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#F7F9FB] border border-[#E2E8EF] text-[11px] font-semibold text-[#1264A0]">
                        <Shield className="w-3 h-3" /> {row.role}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold ${
                        row.isActive ? 'bg-[#1264A0]/10 text-[#1264A0]' : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {row.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-[12px] text-[#55565A]">
                    {row.lastLoginAt ? new Date(row.lastLoginAt).toLocaleString('en-IN') : 'Never'}
                  </td>
                  {isSuperAdmin && (
                    <td className="py-3 px-4 text-right">
                      {row._id !== currentUser?.id ? (
                        <button
                          type="button"
                          onClick={() => toggleActive(row)}
                          className="px-3 py-1 border border-[#E2E8EF] hover:border-[#1264A0] text-[12px] font-semibold text-[#1264A0] cursor-pointer"
                        >
                          {row.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#55565A]">Current Session</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2733]/70 p-4">
          <form onSubmit={handleCreate} className="bg-white border border-[#E2E8EF] max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex justify-between items-center border-b border-[#E2E8EF] pb-3">
              <h3 className="admin-section-heading text-xl text-[#1C2733]">Create Admin Account</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Full Name *</label>
              <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border border-[#D4DDE7] text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Email *</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 border border-[#D4DDE7] text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Role *</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as AdminRole })} className="w-full px-3 py-2 border border-[#D4DDE7] text-[13px] bg-white">
                <option value="Admin">Admin</option>
                <option value="Editor">Editor</option>
                <option value="Super Admin">Super Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Initial Password (8+ chars) *</label>
              <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 border border-[#D4DDE7] text-[13px]" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 border border-[#E2E8EF] text-[13px] cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="px-5 py-2 bg-[#1264A0] text-white text-[13px] font-semibold cursor-pointer">
                {saving ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
