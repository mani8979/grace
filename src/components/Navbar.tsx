import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Compass, Menu, RotateCcw, X } from 'lucide-react';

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

const NAV_ITEMS: Array<{ id: 'home' | 'about' | 'projects' | 'locations' | 'contact'; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'projects', label: 'Projects' },
  { id: 'locations', label: 'Locations' },
  { id: 'contact', label: 'Contact' },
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
    if (isHomeRoute) return homeNav.activeSection || 'home';
    const p = location.pathname;
    if (p.startsWith('/properties')) return 'projects';
    if (p === '/about' || p === '/land-development' || p === '/gallery' || p === '/join') {
      return 'about';
    }
    if (p === '/contact') return 'contact';
    return 'home';
  }, [isHomeRoute, homeNav.activeSection, location.pathname]);

  if (!visible) return null;

  const handleAction = (target: HomeNavTarget) => {
    setMobileOpen(false);
    if (isHomeRoute && homeNav.onNavigate) {
      homeNav.onNavigate(target);
      return;
    }

    if (target === 'home') {
      navigate('/');
      return;
    }
    if (target === 'about') {
      navigate('/about');
      return;
    }
    if (target === 'projects') {
      navigate('/properties');
      return;
    }
    if (target === 'contact') {
      navigate('/contact');
      return;
    }
    if (target === 'locations' || target === 'venture') {
      navigate('/?section=locations');
      return;
    }
  };

  const handleReplayIntro = () => {
    setMobileOpen(false);
    if (isHomeRoute && homeNav.onReplayIntro) {
      homeNav.onReplayIntro();
      return;
    }
    navigate('/?replayIntro=1');
  };

  return (
    <header className="home-cinematic-shell pointer-events-none fixed inset-x-0 top-0 z-40 px-4 pt-3 sm:px-8 sm:pt-4">
      <nav
        aria-label="Primary Navigation"
        className={`pointer-events-auto mx-auto flex max-w-7xl items-center justify-between rounded-2xl border px-3.5 py-2 backdrop-blur-xl transition-all duration-500 ${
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
          className="flex items-center rounded-xl bg-white/95 px-2.5 py-1 shadow-sm transition hover:bg-white focus:outline-none"
          aria-label="GRACE SRK Builders & Developers Home"
        >
          <img
            src="/brand/logo-horizontal-color.png"
            alt="GRACE SRK Builders & Developers"
            className="h-7 w-auto object-contain sm:h-8"
          />
        </button>

        {/* Center: Clean 5-Item Navigation Links */}
        <div className="hidden items-center gap-1 md:flex">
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

        {/* Right: Intro & Explore Venture */}
        <div className="hidden items-center gap-2 md:flex">
          <button
            type="button"
            onClick={handleReplayIntro}
            title="Replay Brand Intro"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] transition ${
              isLightSection
                ? 'border-[#142F80]/15 text-[#142F80]/80 hover:border-[#142F80]/40 hover:text-[#142F80]'
                : 'border-white/20 text-white/80 hover:border-white/45 hover:text-white'
            }`}
          >
            <RotateCcw className="h-3 w-3" />
            Intro
          </button>

          <button
            type="button"
            onClick={() => handleAction('venture')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#142F80] px-4 py-1.5 text-xs font-semibold tracking-wide text-white shadow-sm transition hover:bg-[#1b3da3] focus:outline-none focus:ring-2 focus:ring-[#31C6E8]"
          >
            <Compass className="h-3.5 w-3.5 text-[#31C6E8]" />
            Explore Venture
          </button>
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
          className={`pointer-events-auto mt-2 rounded-2xl border p-4 backdrop-blur-xl md:hidden ${
            isLightSection
              ? 'border-[#142F80]/15 bg-white/95 text-[#050505]'
              : 'border-white/15 bg-[#050505]/90 text-white'
          }`}
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleAction(item.id)}
                className="rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-[#31C6E8]/15"
              >
                {item.label}
              </button>
            ))}
            <div className="my-1 border-t border-current/10" />
            <div className="grid grid-cols-2 gap-1">
              <Link
                to="/properties"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-medium hover:bg-[#31C6E8]/15"
              >
                Properties
              </Link>
              <Link
                to="/about"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-medium hover:bg-[#31C6E8]/15"
              >
                Company
              </Link>
              <Link
                to="/land-development"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-medium hover:bg-[#31C6E8]/15"
              >
                Engineering
              </Link>
              <Link
                to="/join"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-medium hover:bg-[#31C6E8]/15"
              >
                Join Us
              </Link>
            </div>
            <div className="mt-2 flex gap-2 border-t border-current/10 pt-3">
              <button
                type="button"
                onClick={handleReplayIntro}
                className="flex-1 rounded-xl border border-current/20 px-3 py-2 text-xs font-medium"
              >
                Replay Intro
              </button>
              <button
                type="button"
                onClick={() => handleAction('venture')}
                className="flex-1 rounded-xl bg-[#142F80] px-3 py-2 text-xs font-semibold text-white"
              >
                Explore Venture
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
