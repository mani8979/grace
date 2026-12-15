import { Link, useNavigate, useLocation } from 'react-router-dom';
import { MapPin, Mail, Phone, MessageCircle, ArrowUpRight, RotateCcw } from 'lucide-react';
import { siteConfig } from '../config/siteConfig';
import { useSiteData } from '../context/SiteDataContext';
import { useWhatsApp } from './WhatsAppWidget';
import { useIntroReveal } from './IntroReveal';

export function Footer() {
  const { openWhatsApp } = useWhatsApp();
  const { replayIntro } = useIntroReveal();
  const { properties, settings } = useSiteData();
  const navigate = useNavigate();
  const location = useLocation();
  const socialSource = settings?.contact?.socialLinks || siteConfig.socialLinks;
  const configuredSocials = socialSource.filter((s) => Boolean(s.url));
  const legalName = settings?.brand?.legalName || siteConfig.company.legalName;
  const officeAddress =
    settings?.contact?.officeAddress ||
    siteConfig.contact.officeAddress ||
    'Visakhapatnam, Andhra Pradesh (Office address pending update)';
  const phone = settings?.contact?.phone || siteConfig.contact.phone;
  const email = settings?.contact?.email || siteConfig.contact.email;
  const whatsappDefault =
    settings?.contact?.whatsappDefaultMessage || siteConfig.whatsapp.defaultMessage;

  const handleReplayIntro = () => {
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => replayIntro(), 50);
    } else {
      replayIntro();
    }
  };

  return (
    <footer className="bg-white border-t border-[#E2E8EF]">
      {/* Subtle Cyan + Lime dual brand hairline echoing the official logo */}
      <div className="brand-rule-pair" aria-hidden="true">
        <span />
        <span />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-5">
            <Link to="/" aria-label="Grace SRK Builders & Developers">
              <img
                src="/brand/logo-horizontal.png"
                alt="Grace SRK Builders & Developers"
                width={483}
                height={164}
                className="h-12 w-auto object-contain"
              />
            </Link>
            <p className="text-[14px] leading-relaxed text-[#55565A] max-w-sm">
              Plotted developments, planned residential layouts, and disciplined land development
              focused on Visakhapatnam, Andhra Pradesh.
            </p>
            <div className="pt-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                Social Channels
              </p>
              {configuredSocials.length > 0 ? (
                <div className="flex flex-wrap gap-4 mt-2">
                  {configuredSocials.map((s) => (
                    <a
                      key={s.platform}
                      href={s.url!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[13px] font-medium text-[#55565A] hover:text-[#1264A0] inline-flex items-center gap-1"
                    >
                      {s.platform}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-[13px] text-[#55565A]/80 mt-1.5">
                  Official social profiles will be linked once confirmed in{' '}
                  <span className="font-medium text-[#1C2733]">siteConfig.ts</span>.
                </p>
              )}
            </div>
          </div>

          {/* Primary Navigation */}
          <div className="lg:col-span-2 space-y-4">
            <h4 className="font-sans text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1C2733]">
              Navigation
            </h4>
            <ul className="space-y-2.5 text-[14px]">
              <li>
                <Link to="/" className="text-[#55565A] hover:text-[#1264A0] transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/projects" className="text-[#55565A] hover:text-[#1264A0] transition-colors">
                  Projects
                </Link>
              </li>
              <li>
                <Link to="/locations" className="text-[#55565A] hover:text-[#1264A0] transition-colors">
                  Locations
                </Link>
              </li>
              <li>
                <Link to="/about" className="text-[#55565A] hover:text-[#1264A0] transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link to="/contact" className="text-[#55565A] hover:text-[#1264A0] transition-colors">
                  Contact
                </Link>
              </li>
              <li>
                <Link to="/join" className="text-[#55565A] hover:text-[#1264A0] transition-colors">
                  Join
                </Link>
              </li>
            </ul>
          </div>

          {/* Services & Portfolio Slots */}
          <div className="lg:col-span-3 space-y-4">
            <h4 className="font-sans text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1C2733]">
              Development &amp; Portfolio
            </h4>
            <ul className="space-y-2.5 text-[14px]">
              <li>
                <Link
                  to="/land-development"
                  className="text-[#55565A] hover:text-[#1264A0] transition-colors"
                >
                  Land Development Standards
                </Link>
              </li>
              <li>
                <Link to="/gallery" className="text-[#55565A] hover:text-[#1264A0] transition-colors">
                  Visual &amp; Site Gallery
                </Link>
              </li>
              {properties.slice(0, 4).map((proj) => (
                <li key={proj.id}>
                  <Link
                    to={`/properties/${proj.slug}`}
                    className="text-[#55565A] hover:text-[#1264A0] transition-colors line-clamp-1"
                  >
                    {proj.corridorFilter} ({proj.status})
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Details */}
          <div className="lg:col-span-3 space-y-4">
            <h4 className="font-sans text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1C2733]">
              Visakhapatnam Desk
            </h4>
            <ul className="space-y-3 text-[14px] text-[#55565A]">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#1264A0] shrink-0 mt-0.5" />
                <span>{officeAddress}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#1264A0] shrink-0 mt-0.5" />
                {phone ? (
                  <a
                    href={`tel:${phone}`}
                    className="hover:text-[#1264A0] transition-colors"
                  >
                    {phone}
                  </a>
                ) : (
                  <span>Official telephone pending configuration</span>
                )}
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#1264A0] shrink-0 mt-0.5" />
                {email ? (
                  <a
                    href={`mailto:${email}`}
                    className="hover:text-[#1264A0] transition-colors"
                  >
                    {email}
                  </a>
                ) : (
                  <span>Official email pending configuration</span>
                )}
              </li>
            </ul>

            <button
              type="button"
              onClick={() => openWhatsApp(whatsappDefault, 'Footer WhatsApp Enquiry')}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#1264A0] text-[#1264A0] hover:bg-[#1264A0] hover:text-white text-[13px] font-semibold rounded-[2px] transition-colors cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp Enquiry
            </button>
          </div>
        </div>
      </div>

      {/* Deep Blue Legal Copyright Strip */}
      <div className="bg-[#164B78] text-white/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[12px]">
          <p>
            © {new Date().getFullYear()} {legalName}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-4 text-white/75">
            <span>
              Visakhapatnam, Andhra Pradesh · Verified project details &amp; approvals published only upon confirmation.
            </span>
            <button
              type="button"
              onClick={handleReplayIntro}
              className="inline-flex items-center gap-1.5 text-[#20B7D5] hover:text-white transition-colors font-medium cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Replay Intro
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
