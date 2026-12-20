import { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  MessageSquareText,
  CalendarClock,
  Quote,
  FileEdit,
  Image as ImageIcon,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Loader2,
  Shield,
  ChevronRight,
  Bell,
  Plus,
} from 'lucide-react';
import { useAdminAuth } from './AdminAuthContext';
import { AdminCurvedWave } from './components/AdminUI';
import { AppErrorBoundary } from '../components/AppErrorBoundary';

const MENU_ITEMS = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Properties / Lands', to: '/admin/properties', icon: Building2 },
  { label: 'Enquiries', to: '/admin/enquiries', icon: MessageSquareText },
  { label: 'Site Visit Requests', to: '/admin/site-visits', icon: CalendarClock },
  { label: 'Testimonials', to: '/admin/testimonials', icon: Quote },
  { label: 'Website Content', to: '/admin/content', icon: FileEdit },
  { label: 'Media Library', to: '/admin/media', icon: ImageIcon },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
];

export function AdminLayout() {
  const { user, loading, logout } = useAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const quickRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (quickRef.current && !quickRef.current.contains(e.target as Node)) {
        setQuickOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    setQuickOpen(false);
    setSidebarOpen(false);
  }, [location.pathname]);

  if (loading) {
    return (
      <div className="admin-shell min-h-screen flex items-center justify-center bg-[#F4F7FB]">
        <div className="flex flex-col items-center gap-3.5 rounded-2xl bg-white border border-[#E4EAF1] px-8 py-7 shadow-[0_14px_34px_-18px_rgba(11,37,69,0.2)]">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1677C8]/10">
            <Loader2 className="w-6 h-6 animate-spin text-[#1677C8]" />
          </div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#12345A]">
            Verifying Admin Session
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const visibleMenu = MENU_ITEMS;

  let currentTitle = 'Admin Console';
  const breadcrumbs: Array<{ label: string; to?: string }> = [
    { label: 'Grace SRK Portal', to: '/admin/dashboard' },
  ];

  if (/^\/admin\/properties\/[^/]+\/plots/.test(location.pathname)) {
    currentTitle = 'Land Plot Inventory';
    breadcrumbs.push({ label: 'Properties / Lands', to: '/admin/properties' });
    breadcrumbs.push({ label: 'Plot Management' });
  } else if (/^\/admin\/properties\/new/.test(location.pathname)) {
    currentTitle = 'Add New Property';
    breadcrumbs.push({ label: 'Properties / Lands', to: '/admin/properties' });
    breadcrumbs.push({ label: 'Create Property' });
  } else if (/^\/admin\/properties\/[^/]+\/edit/.test(location.pathname)) {
    currentTitle = 'Edit Property';
    breadcrumbs.push({ label: 'Properties / Lands', to: '/admin/properties' });
    breadcrumbs.push({ label: 'Property Editor' });
  } else {
    const matched = visibleMenu.find((m) => location.pathname.startsWith(m.to));
    currentTitle = matched?.label || 'Admin Console';
    breadcrumbs.push({ label: currentTitle });
  }

  const initials = (user.name || user.email || 'GS')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const SidebarBody = () => (
    <div className="relative flex flex-col h-full bg-gradient-to-b from-[#0B2545] via-[#12345A] to-[#0E3A6A] text-white overflow-hidden">
      <AdminCurvedWave
        variant="sidebar"
        className="absolute bottom-0 left-0 right-0 w-full h-36 opacity-80"
      />

      {/* Brand Card Header */}
      <div className="relative z-10 p-4 border-b border-white/10">
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3.5 py-2.5 shadow-[0_8px_20px_-8px_rgba(0,0,0,0.3)]">
          <Link to="/admin/dashboard" className="flex items-center gap-2 min-w-0">
            <img
              src="/brand/responsive/logo-horizontal-483w.webp"
              alt="Grace SRK"
              width={483}
              height={164}
              className="h-8 w-auto object-contain"
            />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[#172B42] hover:bg-[#F4F7FB] cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 rounded-xl bg-white/[0.08] border border-white/10 px-3.5 py-2.5 backdrop-blur-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7AD3FF]">
              Land Operations Desk
            </p>
            <span className="inline-flex h-2 w-2 rounded-full bg-[#16A36A] ring-3 ring-[#16A36A]/25" />
          </div>
          <p className="text-[13px] font-semibold text-white truncate mt-0.5">{user.name}</p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav
        className="relative z-10 flex-1 overflow-y-auto admin-sidebar-scroll py-3 px-3 space-y-1"
        aria-label="Admin Navigation"
      >
        {visibleMenu.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 px-3.5 py-2.5 text-[13px] font-medium rounded-xl transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-[#1677C8] to-[#32A5E8]/85 text-white font-semibold shadow-[0_10px_20px_-10px_rgba(50,165,232,0.75)]'
                    : 'text-white/80 hover:bg-white/[0.09] hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-white"
                    />
                  )}
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-white/[0.06] text-[#8CD6FF] group-hover:bg-white/15 group-hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="truncate flex-1">{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-white/90 shrink-0"
                    />
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer Actions */}
      <div className="relative z-10 p-3 border-t border-white/10 space-y-2">
        <Link
          to="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between px-3.5 py-2.5 text-[12.5px] font-medium text-white/85 bg-white/[0.06] hover:bg-white/[0.14] hover:text-white rounded-xl transition-colors"
        >
          <span>View Public Website</span>
          <ExternalLink className="w-3.5 h-3.5 text-[#7AD3FF]" />
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2.5 px-3.5 py-2.5 text-[13px] font-semibold text-white bg-white/10 hover:bg-[#DC4C4C] rounded-xl transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="admin-shell min-h-screen bg-[#F4F7FB] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen shadow-[6px_0_30px_-18px_rgba(11,37,69,0.45)] z-40">
        <SidebarBody />
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[272px] max-w-[85vw] h-full shadow-2xl">
            <SidebarBody />
          </div>
          <div
            className="flex-1 bg-[#0B2545]/55 backdrop-blur-[2px]"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 relative bg-white/95 backdrop-blur-md border-b border-[#E4EAF1] px-4 sm:px-6 lg:px-8 h-[70px] flex items-center justify-between gap-4 shadow-[0_4px_20px_-14px_rgba(11,37,69,0.12)]">
          <AdminCurvedWave
            variant="subtle"
            className="pointer-events-none absolute right-0 top-0 h-full w-80 hidden md:block"
          />

          <div className="relative flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 border border-[#E4EAF1] bg-[#F4F7FB] text-[#12345A] rounded-xl cursor-pointer hover:border-[#1677C8]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[11px] text-[#708198]">
                {breadcrumbs.map((bc, idx) => (
                  <span key={`${bc.label}-${idx}`} className="inline-flex items-center gap-1 min-w-0">
                    {idx > 0 && <ChevronRight className="w-3 h-3 shrink-0 text-[#708198]/70" />}
                    {bc.to ? (
                      <Link
                        to={bc.to}
                        className="hover:text-[#1677C8] font-medium truncate transition-colors"
                      >
                        {bc.label}
                      </Link>
                    ) : (
                      <span className="font-semibold text-[#1677C8] truncate">{bc.label}</span>
                    )}
                  </span>
                ))}
              </nav>
              <h1 className="admin-page-title text-[18px] sm:text-[21px] text-[#172B42] truncate mt-0.5">
                {currentTitle}
              </h1>
            </div>
          </div>

          <div className="relative flex items-center gap-2.5 sm:gap-3 shrink-0">
            <Link
              to="/admin/properties/new"
              className="hidden xl:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#12345A] to-[#1677C8] text-white text-[12px] font-semibold shadow-sm hover:opacity-95 transition-opacity"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Property</span>
            </Link>

            <div ref={quickRef} className="relative">
              <button
                type="button"
                onClick={() => setQuickOpen((v) => !v)}
                aria-label="Operations quick shortcuts"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#E4EAF1] bg-[#F4F7FB] hover:border-[#1677C8]/50 text-[#12345A] transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
              </button>

              {quickOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-[#E4EAF1] shadow-[0_18px_40px_-15px_rgba(11,37,69,0.28)] p-2 z-50">
                  <p className="px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#708198]">
                    Operations Shortcuts
                  </p>
                  <Link
                    to="/admin/enquiries"
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-[12.5px] font-medium text-[#172B42] hover:bg-[#F4F7FB]"
                  >
                    <span>Customer Enquiries Desk</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#708198]" />
                  </Link>
                  <Link
                    to="/admin/site-visits"
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-[12.5px] font-medium text-[#172B42] hover:bg-[#F4F7FB]"
                  >
                    <span>Site Visit Requests</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#708198]" />
                  </Link>
                  <Link
                    to="/admin/settings"
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-[12.5px] font-medium text-[#172B42] hover:bg-[#F4F7FB]"
                  >
                    <span>Activity Audit Log</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#708198]" />
                  </Link>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-[#E4EAF1] bg-[#F4F7FB]/85 pl-2 pr-3 py-1.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#12345A] to-[#1677C8] text-white text-[11px] font-bold">
                {initials}
              </span>
              <div className="hidden md:block leading-tight">
                <p className="text-[12px] font-semibold text-[#172B42] truncate max-w-[140px]">
                  {user.name}
                </p>
                <p className="text-[10.5px] text-[#708198] truncate max-w-[140px]">{user.email}</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#1677C8]/12 px-2 py-0.5 text-[10.5px] font-semibold text-[#12345A]">
                <Shield className="w-3 h-3 text-[#1677C8]" />
                {user.role}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1460px] w-full mx-auto">
          <AppErrorBoundary fallbackTitle="Admin View Interrupted">
            <Outlet />
          </AppErrorBoundary>
        </main>
      </div>
    </div>
  );
}
