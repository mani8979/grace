import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Mail, Phone, MessageCircle, RotateCcw } from 'lucide-react';
import { siteConfig } from '../config/siteConfig';
import { useSiteData } from '../context/SiteDataContext';
import { useWhatsApp } from './WhatsAppWidget';
import { ResponsivePicture } from './ResponsivePicture';
import { SocialChannelButtons } from './SocialChannelButtons';
import { buildTelHref, formatIndianPhoneDisplay } from '../../lib/phoneUtils';
import { notifyRouteLeaving, preloadRouteForPath } from '../utils/routePreload';

export function Footer() {
  const { openWhatsApp, openCallDisabledNotice } = useWhatsApp();
  const { properties, settings } = useSiteData();
  const navigate = useNavigate();
  const legalName = settings?.brand?.legalName || siteConfig.company.legalName;
  const footerLightDescription =
    settings?.home?.footerLightDescription ||
    'Plotted developments, planned residential layouts, and disciplined land development focused on Visakhapatnam, Andhra Pradesh.';
  const footerComplianceNote =
    settings?.home?.footerComplianceNote ||
    'Visakhapatnam, Andhra Pradesh · Verified project details & approvals published only upon confirmation.';
  const officeAddress =
    settings?.contact?.officeAddress ||
    siteConfig.contact.officeAddress ||
    'Visakhapatnam, Andhra Pradesh';
  const callEnabled = settings?.contact?.callEnabled !== false;
  const phone = settings?.contact?.phone || siteConfig.contact.phone;
  const phoneHref = callEnabled ? buildTelHref(phone) : null;
  const phoneDisplay = formatIndianPhoneDisplay(phone);
  const email = settings?.contact?.email || siteConfig.contact.email;
  const whatsappDefault =
    settings?.contact?.whatsappDefaultMessage || siteConfig.whatsapp.defaultMessage;

  const handleReplayIntro = () => {
    navigate('/?replayIntro=1');
  };

  return (
    <footer className="bg-white text-[#55565A] border-t border-[#E2E8EF]">
      {/* Subtle Cyan + Lime dual brand hairline echoing the official logo */}
      <div className="brand-rule-pair" aria-hidden="true">
        <span />
        <span />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-9">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5 sm:gap-6 lg:gap-8">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-2.5 sm:space-y-3">
            <Link to="/" aria-label="Grace SRK Builders & Developers" className="inline-block">
              <ResponsivePicture
                src="/brand/logo-horizontal.png"
                alt="Grace SRK Builders & Developers"
                sizes="140px"
                width={483}
                height={164}
                loading="lazy"
                className="h-9 sm:h-10 w-auto object-contain"
              />
            </Link>
            <p className="text-[12px] sm:text-[13px] leading-snug sm:leading-relaxed text-[#55565A] max-w-sm">
              {footerLightDescription}
            </p>
            <div className="pt-0.5 space-y-1.5">
              <p className="text-[10px] sm:text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                Connect With Us
              </p>
              <SocialChannelButtons variant="light" compact whatsappMessage={whatsappDefault} />
            </div>
          </div>

          {/* Primary Navigation + Development & Portfolio side-by-side on mobile */}
          <div className="grid grid-cols-2 gap-4 md:contents">
            <div className="lg:col-span-2 space-y-2 sm:space-y-2.5">
              <h4 className="font-sans text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-[0.13em] text-[#1C2733]">
                Navigation
              </h4>
              <ul className="space-y-1.5 text-[12px] sm:text-[13px]">
                <li>
                  <Link to="/" onMouseEnter={() => preloadRouteForPath('/')} onTouchStart={() => preloadRouteForPath('/')} onClick={() => notifyRouteLeaving()} className="text-[#55565A] hover:text-[#1264A0] transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link to="/projects" onMouseEnter={() => preloadRouteForPath('/projects')} onTouchStart={() => preloadRouteForPath('/projects')} onClick={() => notifyRouteLeaving()} className="text-[#55565A] hover:text-[#1264A0] transition-colors">
                    Projects
                  </Link>
                </li>
                <li>
                  <Link to="/join" onMouseEnter={() => preloadRouteForPath('/join')} onTouchStart={() => preloadRouteForPath('/join')} onClick={() => notifyRouteLeaving()} className="text-[#55565A] hover:text-[#1264A0] transition-colors">
                    Join With Us
                  </Link>
                </li>
                <li>
                  <Link to="/about" onMouseEnter={() => preloadRouteForPath('/about')} onTouchStart={() => preloadRouteForPath('/about')} onClick={() => notifyRouteLeaving()} className="text-[#55565A] hover:text-[#1264A0] transition-colors">
                    About
                  </Link>
                </li>
                <li>
                  <Link to="/contact" onMouseEnter={() => preloadRouteForPath('/contact')} onTouchStart={() => preloadRouteForPath('/contact')} onClick={() => notifyRouteLeaving()} className="text-[#55565A] hover:text-[#1264A0] transition-colors">
                    Contact
                  </Link>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-2 sm:space-y-2.5">
              <h4 className="font-sans text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-[0.13em] text-[#1C2733]">
                Portfolio
              </h4>
              <ul className="space-y-1.5 text-[12px] sm:text-[13px]">
                {properties.length > 0 ? (
                  properties.slice(0, 4).map((proj) => (
                    <li key={proj.id}>
                      <Link
                        to={`/properties/${proj.slug}`}
                        onMouseEnter={() => preloadRouteForPath(`/properties/${proj.slug}`, { includeGisExplorer: true })}
                        onTouchStart={() => preloadRouteForPath(`/properties/${proj.slug}`, { includeGisExplorer: true })}
                        onClick={() => notifyRouteLeaving()}
                        className="text-[#55565A] hover:text-[#1264A0] transition-colors line-clamp-1"
                      >
                        {proj.corridorFilter} ({proj.status})
                      </Link>
                    </li>
                  ))
                ) : (
                  <li>
                    <Link
                      to="/properties"
                      onClick={() => notifyRouteLeaving()}
                      className="text-[#55565A] hover:text-[#1264A0] transition-colors"
                    >
                      View All Properties
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* Contact Details (desktop/tablet only; mobile uses bottom quick-action bar) */}
          <div className="hidden md:block lg:col-span-3 space-y-2 sm:space-y-2.5">
            <h4 className="font-sans text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-[0.13em] text-[#1C2733]">
              Visakhapatnam Desk
            </h4>
            <ul className="space-y-1.5 sm:space-y-2 text-[12px] sm:text-[13px] text-[#55565A]">
              <li className="flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#1264A0] shrink-0 mt-0.5" />
                <span className="leading-snug">{officeAddress}</span>
              </li>
              <li className="flex items-start gap-2">
                <Phone className="w-3.5 h-3.5 text-[#1264A0] shrink-0 mt-0.5" />
                {!callEnabled ? (
                  <button
                    type="button"
                    onClick={() => openCallDisabledNotice('Visakhapatnam Desk', whatsappDefault)}
                    className="text-left text-[#1264A0] hover:underline cursor-pointer"
                  >
                    Calling unavailable — WhatsApp
                  </button>
                ) : phoneHref ? (
                  <a
                    href={phoneHref}
                    className="hover:text-[#1264A0] transition-colors"
                  >
                    {phoneDisplay}
                  </a>
                ) : (
                  <span>Available via enquiry form</span>
                )}
              </li>
              <li className="flex items-start gap-2">
                <Mail className="w-3.5 h-3.5 text-[#1264A0] shrink-0 mt-0.5" />
                {email ? (
                  <a
                    href={`mailto:${email}`}
                    className="hover:text-[#1264A0] transition-colors break-all"
                  >
                    {email}
                  </a>
                ) : (
                  <span>Available upon enquiry</span>
                )}
              </li>
            </ul>

            <button
              type="button"
              onClick={() => openWhatsApp(whatsappDefault, 'Footer WhatsApp Enquiry')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-[#1264A0] text-[#1264A0] hover:bg-[#1264A0] hover:text-white text-[12px] font-semibold rounded-[2px] transition-colors cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp Enquiry
            </button>
          </div>
        </div>
      </div>

      {/* Deep Blue Legal Copyright Strip */}
      <div className="bg-[#164B78] text-white/90 pb-[72px] md:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1.5 text-[11px] sm:text-[11.5px]">
          <p>
            © {new Date().getFullYear()} {legalName}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-white/75">
            <span>{footerComplianceNote}</span>
            <button
              type="button"
              onClick={handleReplayIntro}
              className="inline-flex items-center gap-1 text-[#7CE7FA] hover:text-white transition-colors font-medium cursor-pointer"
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
