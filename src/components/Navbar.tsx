import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

export type HomeNavTarget =
  | 'home'
  | 'venture'
  | 'about'
  | 'showcase'
  | 'projects'
  | 'locations'
  | 'contact';

export interface HomeNavState {
  visible: boolean;
  isLightSection: boolean;
  activeSection: string;
  onNavigate?: (target: HomeNavTarget) => void;
  onReplayIntro?: () => void;
}

interface NavbarBridgeContextValue {
  homeNav: HomeNavState;
  setHomeNav: (next: HomeNavState) => void;
}

const DEFAULT_HOME_NAV: HomeNavState = {
  visible: true,
  isLightSection: true,
  activeSection: 'home',
};

const NavbarBridgeContext = createContext<NavbarBridgeContextValue>({
  homeNav: DEFAULT_HOME_NAV,
  setHomeNav: () => {},
});

export function NavbarBridgeProvider({ children }: { children: React.ReactNode }) {
  const [homeNav, setHomeNavState] = useState<HomeNavState>(DEFAULT_HOME_NAV);
  const setHomeNav = useCallback((next: HomeNavState) => {
    setHomeNavState(next);
  }, []);
  const value = useMemo(() => ({ homeNav, setHomeNav }), [homeNav, setHomeNav]);

  return (
    <NavbarBridgeContext.Provider value={value}>{children}</NavbarBridgeContext.Provider>
  );
}

export function useNavbarBridge() {
  return useContext(NavbarBridgeContext);
}

const NAV_ITEMS: Array<{
  id: 'home' | 'about' | 'projects' | 'locations' | 'contact';
  label: string;
  to: string;
}> = [
  { id: 'home', label: 'Home', to: '/' },
  { id: 'about', label: 'About', to: '/about' },
  { id: 'projects', label: 'Projects', to: '/projects' },
  { id: 'locations', label: 'Locations', to: '/locations' },
  { id: 'contact', label: 'Contact', to: '/contact' },
];

export function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { homeNav } = useNavbarBridge();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isHomeRoute = location.pathname === '/';
  const visible = isHomeRoute ? homeNav.visible : true;
  const isLightSection = isHomeRoute ? homeNav.isLightSection : true;

  const activeSection = useMemo(() => {
    const p = location.pathname;
    if (p === '/') return 'home';
    if (p.startsWith('/projects') || p.startsWith('/properties')) return 'projects';
    if (p.startsWith('/locations')) return 'locations';
    if (p === '/about' || p === '/land-development' || p === '/gallery' || p === '/join') {
      return 'about';
    }
    if (p === '/contact') return 'contact';
    return 'home';
  }, [location.pathname]);

  if (!visible) return null;

  const handleAction = (target: HomeNavTarget) => {
    setMobileOpen(false);
    if (target === 'home') {
      if (isHomeRoute && homeNav.onNavigate) {
        homeNav.onNavigate('home');
      } else {
        navigate('/');
      }
      return;
    }
    if (target === 'about') {
      navigate('/about');
      return;
    }
    if (target === 'projects') {
      navigate('/projects');
      return;
    }
    if (target === 'locations' || target === 'venture') {
      navigate('/locations');
      return;
    }
    if (target === 'contact') {
      navigate('/contact');
      return;
    }
  };

  return (
    <header className="home-cinematic-shell pointer-events-none fixed inset-x-0 top-0 z-40 px-4 pt-3 sm:px-8 sm:pt-4">
      <nav
        aria-label="Primary Navigation"
        className={`pointer-events-auto mx-auto flex max-w-7xl items-center justify-between gap-4 rounded-2xl border px-3.5 py-2 backdrop-blur-xl transition-all duration-500 ${
          isLightSection
            ? 'border-[#142F80]/12 bg-white/92 text-[#050505] shadow-[0_10px_40px_rgba(5,5,5,0.08)]'
            : 'border-white/15 text-white shadow-[0_12px_36px_rgba(0,0,0,0.35)]'
        }`}
        style={
          !isLightSection
            ? { backgroundColor: 'rgba(10, 12, 18, 0.48)' }
            : undefined
        }
      >
        {/* Left: Compact Original Colored Brand Lockup */}
        <button
          type="button"
          onClick={() => handleAction('home')}
          className="flex shrink-0 items-center rounded-xl bg-white/95 px-2.5 py-1 shadow-sm transition hover:bg-white focus:outline-none"
          aria-label="GRACE SRK Builders & Developers Home"
        >
          <img
            src="/brand/logo-horizontal-color.png"
            alt="GRACE SRK Builders & Developers"
            className="h-7 w-auto object-contain sm:h-8"
          />
        </button>

        {/* Top Right: Clean 5-Item Navigation Links Only */}
        <div className="ml-auto hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleAction(item.id)}
                className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium tracking-wide transition-colors ${
                  isLightSection
                    ? isActive
                      ? 'bg-[#142F80] text-white'
                      : 'text-[#050505]/75 hover:bg-[#F4F6F8] hover:text-[#142F80]'
                    : isActive
                    ? 'bg-white/15 text-[#31C6E8]'
                    : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className={`inline-flex items-center justify-center rounded-xl p-2 md:hidden ${
            isLightSection ? 'text-[#050505] hover:bg-[#F4F6F8]' : 'text-white hover:bg-white/10'
          }`}
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>

      {mobileOpen && (
        <div
          className={`pointer-events-auto ml-auto mt-2 w-full max-w-xs rounded-2xl border p-3 backdrop-blur-xl md:hidden ${
            isLightSection
              ? 'border-[#142F80]/15 bg-white/95 text-[#050505]'
              : 'border-white/15 bg-[#050505]/90 text-white'
          }`}
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleAction(item.id)}
                  className={`rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                    isLightSection
                      ? isActive
                        ? 'bg-[#142F80] text-white'
                        : 'hover:bg-[#F4F6F8] hover:text-[#142F80]'
                      : isActive
                      ? 'bg-white/15 text-[#31C6E8]'
                      : 'hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
