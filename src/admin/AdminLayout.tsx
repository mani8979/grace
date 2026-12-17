import { useState } from 'react';
import { NavLink, Outlet, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  MessageSquareText,
  CalendarClock,
  Quote,
  FileEdit,
  Image as ImageIcon,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Loader2,
  Shield,
} from 'lucide-react';
import { useAdminAuth } from './AdminAuthContext';

const MENU_ITEMS = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Properties / Lands', to: '/admin/properties', icon: Building2 },
  { label: 'Enquiries', to: '/admin/enquiries', icon: MessageSquareText },
  { label: 'Site Visit Requests', to: '/admin/site-visits', icon: CalendarClock },
  { label: 'Testimonials', to: '/admin/testimonials', icon: Quote },
  { label: 'Website Content', to: '/admin/content', icon: FileEdit },
  { label: 'Media Library', to: '/admin/media', icon: ImageIcon },
  { label: 'Admin Users', to: '/admin/users', icon: Users, roles: ['Super Admin', 'Admin'] },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
];

export function AdminLayout() {
  const { user, loading, logout } = useAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F9FB]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#1264A0]" />
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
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

  const visibleMenu = MENU_ITEMS.filter(
    (item) => !item.roles || item.roles.includes(user.role)
  );

  const currentTitle = /^\/admin\/properties\/[^/]+\/plots/.test(location.pathname)
    ? 'Land Plot Inventory'
    : /^\/admin\/properties\/new/.test(location.pathname)
      ? 'Add New Property'
      : /^\/admin\/properties\/[^/]+\/edit/.test(location.pathname)
        ? 'Edit Property'
        : visibleMenu.find((m) => location.pathname.startsWith(m.to))?.label || 'Admin Console';

  const SidebarBody = () => (
    <div className="flex flex-col h-full bg-[#164B78] text-white">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between gap-2 bg-white">
        <Link to="/admin/dashboard" className="flex items-center gap-2">
          <img
            src="/brand/responsive/logo-horizontal-483w.webp"
            alt="Grace SRK"
            width={483}
            height={164}
            className="h-9 w-auto object-contain"
          />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 text-[#1C2733] cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-5 py-3 bg-[#1264A0]/45 border-b border-white/10">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#20B7D5]">
          Land Operations Portal
        </p>
        <p className="text-[13px] font-medium truncate mt-0.5">{user.name}</p>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-1" aria-label="Admin Navigation">
        {visibleMenu.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 text-[13px] font-medium rounded-[2px] transition-colors ${
                  isActive
                    ? 'bg-[#1264A0] text-white border-l-2 border-[#20B7D5]'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-1.5">
        <Link
          to="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between px-3.5 py-2 text-[12px] text-white/80 hover:bg-white/10 hover:text-white rounded-[2px] transition-colors"
        >
          <span>Public Website</span>
          <ExternalLink className="w-3.5 h-3.5 text-[#20B7D5]" />
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 text-[13px] font-semibold text-white bg-white/10 hover:bg-red-600/80 rounded-[2px] transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="admin-shell min-h-screen bg-[#F7F9FB] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarBody />
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-68 h-full shadow-2xl">
            <SidebarBody />
          </div>
          <div
            className="flex-1 bg-[#1C2733]/60"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-[#E2E8EF] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 border border-[#E2E8EF] text-[#1C2733] rounded-[2px] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="admin-page-title text-xl sm:text-2xl text-[#1C2733] truncate">
                {currentTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#F7F9FB] border border-[#E2E8EF] text-[11px] font-semibold text-[#1264A0]">
              <Shield className="w-3.5 h-3.5 text-[#20B7D5]" />
              {user.role}
            </span>
            <span className="hidden md:inline text-[12px] text-[#55565A]">{user.email}</span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
