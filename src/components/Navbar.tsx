import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { notifyRouteLeaving, preloadRouteForPath } from '../utils/routePreload';

export type HomeNavTarget =
  | 'home'
  | 'venture'
  | 'about'
  | 'showcase'
  | 'projects'
  | 'locations'
  | 'join'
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
  id: 'home' | 'about' | 'projects' | 'join' | 'contact';
  label: string;
  to: string;
}> = [
  { id: 'home', label: 'Home', to: '/' },
  { id: 'projects', label: 'Properties', to: '/properties' },
  { id: 'about', label: 'About', to: '/about' },
  { id: 'contact', label: 'Contact Us', to: '/contact' },
  { id: 'join', label: 'Join With Us', to: '/join' },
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
    if (p.startsWith('/join')) return 'join';
    if (p === '/about' || p === '/gallery') {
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
        notifyRouteLeaving();
        navigate('/');
      }
      return;
    }
    if (target === 'about') {
      if (location.pathname !== '/about') notifyRouteLeaving();
      navigate('/about');
      return;
    }
    if (target === 'projects') {
      if (location.pathname !== '/properties') notifyRouteLeaving();
      navigate('/properties');
      return;
    }
    if (target === 'join') {
      if (location.pathname !== '/join') notifyRouteLeaving();
      navigate('/join');
      return;
    }
    if (target === 'contact') {
      if (location.pathname !== '/contact') notifyRouteLeaving();
      navigate('/contact');
      return;
    }
    if (target === 'locations' || target === 'venture') {
      if (isHomeRoute && homeNav.onNavigate) {
        homeNav.onNavigate('locations');
      } else {
        notifyRouteLeaving();
        navigate('/?section=locations');
      }
      return;
    }
  };

  return (
    <header className="home-cinematic-shell pointer-events-none fixed inset-x-0 top-0 z-40 px-4 pt-3 sm:px-8 sm:pt-4">
      <div className="mx-auto flex max-w-7xl justify-end">
        <nav
          aria-label="Primary Navigation"
          className={`pointer-events-auto flex w-fit items-center gap-1 rounded-full border px-2 py-1.5 backdrop-blur-xl transition-colors duration-200 ${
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
          {/* Top Right: Clean 5-Item Navigation Links Only */}
          <div className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => preloadRouteForPath(item.to)}
                  onFocus={() => preloadRouteForPath(item.to)}
                  onTouchStart={() => preloadRouteForPath(item.to)}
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
            onClick={() => {
              setMobileOpen((prev) => {
                const next = !prev;
                if (next) {
                  NAV_ITEMS.forEach((it) => preloadRouteForPath(it.to));
                }
                return next;
              });
            }}
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full p-2.5 md:hidden ${
              isLightSection ? 'text-[#050505] hover:bg-[#F4F6F8]' : 'text-white hover:bg-white/10'
            }`}
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </nav>
      </div>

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
                  onTouchStart={() => preloadRouteForPath(item.to)}
                  onMouseEnter={() => preloadRouteForPath(item.to)}
                  onClick={() => handleAction(item.id)}
                  className={`min-h-[44px] rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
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
