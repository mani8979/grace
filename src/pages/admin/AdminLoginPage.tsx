import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate, Link } from 'react-router-dom';
import { Lock, Mail, AlertCircle, Loader2, ArrowLeft } from 'lucide-react';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { usePageMeta } from '../../utils/usePageMeta';
import { ResponsivePicture } from '../../components/ResponsivePicture';

export function AdminLoginPage() {
  usePageMeta({
    title: 'Admin Login | Grace SRK Builders & Developers',
    description: 'Authorized administrator sign-in for Grace SRK Builders & Developers.',
  });

  const { user, loading, login } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo =
    (location.state as { from?: string } | null)?.from || '/admin/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && user) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid administrator email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Check credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-shell min-h-screen bg-[#F7F9FB] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="text-center space-y-3">
          <Link to="/" className="inline-block">
            <ResponsivePicture
              src="/brand/logo-horizontal.png"
              alt="Grace SRK Builders & Developers"
              sizes="180px"
              width={483}
              height={164}
              fetchPriority="high"
              className="h-14 w-auto mx-auto object-contain"
            />
          </Link>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1264A0]">
              Secure Operations Access
            </p>
            <h1 className="admin-page-title text-3xl text-[#1C2733] mt-1">
              Administrator Sign In
            </h1>
          </div>
          <div className="brand-rule-pair w-20 mx-auto" aria-hidden="true">
            <span />
            <span />
          </div>
        </div>

        <div className="bg-white border border-[#E2E8EF] p-6 sm:p-8 shadow-sm space-y-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 bg-red-50 border border-red-200 px-3.5 py-3 text-[13px] text-red-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-[13px] font-medium text-[#1C2733] mb-1.5"
              >
                Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#55565A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter administrator email"
                  className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-[#D4DDE7] text-[14px] text-[#1C2733] rounded-[2px] focus:outline-none focus:border-[#1264A0]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-[13px] font-medium text-[#1C2733] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#55565A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-[#D4DDE7] text-[14px] text-[#1C2733] rounded-[2px] focus:outline-none focus:border-[#1264A0]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#1264A0] hover:bg-[#164B78] active:scale-[0.98] disabled:opacity-60 text-white text-[14px] font-semibold rounded-[2px] transition-all cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Signing In...
                </>
              ) : (
                'Sign In to Dashboard'
              )}
            </button>
          </form>

          <p className="text-[12px] text-[#55565A] text-center border-t border-[#E2E8EF] pt-4">
            Protected by HTTP-only session cookies and rate-limited server verification.
          </p>
        </div>

        <div className="text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#1264A0] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Public Website
          </Link>
        </div>
      </div>
    </div>
  );
}
