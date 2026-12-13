import { useEffect, useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { Menu, X, MessageCircle, ArrowRight } from 'lucide-react';
import { useWhatsApp } from './WhatsAppWidget';
import { siteConfig } from '../config/siteConfig';

const navLinks = [
  { label: 'Home', to: '/' },
  { label: 'Properties', to: '/properties' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
  { label: 'Join', to: '/join' },
] as const;

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { openWhatsApp } = useWhatsApp();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-all duration-300 ${
        scrolled
          ? 'bg-white/95 backdrop-blur-sm border-[#D6E0EB] shadow-[0_4px_20px_rgba(22,75,120,0.06)]'
          : 'bg-white border-[#E2E8EF]'
      }`}
    >
      <div
        className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6 transition-[height] duration-300 ${
          scrolled ? 'h-[66px]' : 'h-[74px]'
        }`}
      >
        {/* Left: Official Grace SRK Horizontal Logo */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center shrink-0 focus-visible:outline-2 group"
          aria-label="Grace SRK Builders & Developers — Home"
        >
          <img
            src="/brand/logo-horizontal.png"
            alt="Grace SRK Builders & Developers"
            width={483}
            height={164}
            className={`w-auto object-contain transition-all duration-300 ${
              scrolled ? 'h-10 sm:h-11' : 'h-11 sm:h-12'
            }`}
          />
        </Link>

        {/* Right: Desktop 5-Link Navigation + Enquiry CTA */}
        <div className="hidden md:flex items-center gap-7">
          <nav aria-label="Primary Navigation" className="flex items-center gap-7">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `group relative py-2 text-[14px] lg:text-[15px] font-medium tracking-[0.005em] transition-colors duration-200 ${
                    isActive ? 'text-[#1264A0]' : 'text-[#55565A] hover:text-[#1264A0]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 right-0 -bottom-[2px] h-[2px] bg-[#20B7D5] origin-left transition-transform duration-300 ease-out ${
                        isActive
                          ? 'scale-x-100'
                          : 'scale-x-0 group-hover:scale-x-100'
                      }`}
                    />
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <span className="h-5 w-px bg-[#E2E8EF]" aria-hidden="true" />

          <Link
            to="/contact?intent=enquiry"
            className="group inline-flex items-center gap-2 px-5 py-2.5 bg-[#1264A0] hover:bg-[#164B78] active:scale-[0.98] text-white text-[13px] font-semibold tracking-[0.02em] rounded-[2px] transition-all duration-200"
          >
            <span>Enquire Now</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#20B7D5] transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden inline-flex items-center justify-center p-2 text-[#1C2733] hover:text-[#1264A0] border border-[#E2E8EF] rounded-[2px] transition-colors cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Smooth Mobile Drawer */}
      <div
        className={`md:hidden overflow-hidden transition-all duration-300 ease-out bg-white border-t border-[#E2E8EF] ${
          mobileOpen ? 'max-h-[420px] opacity-100 shadow-md' : 'max-h-0 opacity-0 border-t-0'
        }`}
      >
        <div className="px-4 py-5 space-y-1">
          <nav aria-label="Mobile Navigation" className="flex flex-col">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `py-3 px-2 border-b border-[#F7F9FB] text-[15px] font-medium flex items-center justify-between transition-colors ${
                    isActive ? 'text-[#1264A0]' : 'text-[#55565A] hover:text-[#1264A0]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && <span className="w-2 h-2 bg-[#20B7D5]" aria-hidden="true" />}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="pt-4 grid grid-cols-1 gap-2.5">
            <Link
              to="/contact?intent=enquiry"
              onClick={() => setMobileOpen(false)}
              className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#1264A0] hover:bg-[#164B78] active:scale-[0.99] text-white text-[14px] font-semibold rounded-[2px] transition-all"
            >
              <span>Enquire Now</span>
              <ArrowRight className="w-4 h-4 text-[#20B7D5]" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                openWhatsApp(siteConfig.whatsapp.defaultMessage, 'Mobile Menu WhatsApp Enquiry');
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-3 border border-[#1264A0] text-[#1264A0] hover:bg-[#F7F9FB] text-[14px] font-semibold rounded-[2px] transition-colors cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp Enquiry
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
