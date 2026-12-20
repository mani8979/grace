import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Lock,
  Mail,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Eye,
  EyeOff,
  ShieldCheck,
  Building2,
  Compass,
  Layers,
} from 'lucide-react';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { usePageMeta } from '../../utils/usePageMeta';
import { ResponsivePicture } from '../../components/ResponsivePicture';
import {
  AdminCurvedWave,
  adminBtnPrimaryCls,
  adminInputCls,
  adminLabelCls,
} from '../../admin/components/AdminUI';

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
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="admin-shell min-h-screen flex items-center justify-center bg-[#F4F7FB]">
        <div className="flex flex-col items-center gap-3.5 rounded-2xl bg-white border border-[#E4EAF1] px-8 py-7 shadow-[0_14px_34px_-18px_rgba(11,37,69,0.2)]">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1677C8]/10">
            <Loader2 className="w-6 h-6 animate-spin text-[#1677C8]" />
          </div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#12345A]">
            Checking Admin Session
          </p>
        </div>
      </div>
    );
  }

  if (user) {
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
    <div className="admin-shell relative min-h-screen bg-[#F4F7FB] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 overflow-hidden">
      {/* Subtle Top & Bottom Curved Accent Shapes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -right-24 h-80 w-80 rounded-full bg-[#32A5E8]/12 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-24 h-80 w-80 rounded-full bg-[#1677C8]/10 blur-2xl"
      />

      <div className="relative z-10 max-w-4xl w-full mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden bg-white border border-[#E4EAF1] shadow-[0_26px_64px_-24px_rgba(11,37,69,0.25)]">
          {/* Brand Presentation Panel */}
          <div className="relative lg:col-span-5 bg-gradient-to-br from-[#0B2545] via-[#12345A] to-[#1677C8] p-8 sm:p-9 text-white flex flex-col justify-between gap-8 overflow-hidden">
            <AdminCurvedWave variant="hero" className="absolute inset-0 w-full h-full opacity-95" />

            <div className="relative z-10 space-y-6">
              <Link
                to="/"
                className="inline-flex items-center rounded-2xl bg-white px-4 py-3 shadow-[0_10px_24px_-8px_rgba(0,0,0,0.28)]"
              >
                <ResponsivePicture
                  src="/brand/logo-horizontal.png"
                  alt="Grace SRK Builders & Developers"
                  sizes="180px"
                  width={483}
                  height={164}
                  fetchPriority="high"
                  className="h-10 w-auto object-contain"
                />
              </Link>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8CD6FF]">
                  Enterprise Real Estate Portal
                </p>
                <h2 className="text-2xl font-bold tracking-[-0.02em] text-white mt-2">
                  Grace SRK Operations Console
                </h2>
                <p className="text-[13px] text-white/80 leading-relaxed mt-2">
                  Centralized management for residential layouts, interactive 2D/3D plot inventory, customer enquiries, and live website content.
                </p>
              </div>
            </div>

            <div className="relative z-10 space-y-2.5 text-[12.5px]">
              <div className="flex items-center gap-3 rounded-xl bg-white/[0.09] border border-white/10 px-3.5 py-2.5">
                <Building2 className="w-4 h-4 text-[#8CD6FF] shrink-0" />
                <span>Property &amp; Venture Lifecycle Management</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl bg-white/[0.09] border border-white/10 px-3.5 py-2.5">
                <Compass className="w-4 h-4 text-[#8CD6FF] shrink-0" />
                <span>2D Satellite &amp; 3D Plot Coordinates</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl bg-white/[0.09] border border-white/10 px-3.5 py-2.5">
                <Layers className="w-4 h-4 text-[#8CD6FF] shrink-0" />
                <span>Cloudinary CDN &amp; Live Website CMS</span>
              </div>
            </div>
          </div>

          {/* Sign-In Form Panel */}
          <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-6">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1677C8]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#12345A]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#1677C8]" />
                  Secure Operations Access
                </span>
                <h1 className="admin-page-title text-2xl sm:text-3xl text-[#172B42] mt-3">
                  Administrator Sign In
                </h1>
                <p className="text-[13px] text-[#708198] mt-1">
                  Sign in with your authorized Grace SRK administrator credentials.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl bg-[#DC4C4C]/8 border border-[#DC4C4C]/30 px-3.5 py-3 text-[13px] text-[#992222]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC4C4C]" />
                  <span className="font-medium">{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div>
                  <label htmlFor="admin-email" className={adminLabelCls}>
                    Administrator Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#708198] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter administrator email"
                      className={`${adminInputCls} pl-10`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-password" className={adminLabelCls}>
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#708198] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className={`${adminInputCls} pl-10 pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#708198] hover:text-[#12345A] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className={`${adminBtnPrimaryCls} w-full py-3 text-[14px]`}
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
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E4EAF1] pt-5 text-[12px]">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 font-semibold text-[#1677C8] hover:text-[#12345A] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Return to Website
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
