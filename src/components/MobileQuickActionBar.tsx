import { CalendarCheck, Phone } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { siteConfig } from '../config/siteConfig';
import { useSiteData } from '../context/SiteDataContext';
import { useWhatsApp } from './WhatsAppWidget';
import { WhatsAppBrandIcon } from './SocialChannelButtons';
import { buildTelHref, formatIndianPhoneDisplay } from '../../lib/phoneUtils';

interface MobileQuickActionBarProps {
  /** Controls animated visibility (always visible on inner pages; scroll-gated past cloud/globe on Home). */
  visible?: boolean;
  /** Optional custom handler when direct tel: phone number is unset (used by HomePage inline section scroll). */
  onCallFallback?: () => void;
  /** Optional custom handler for Book Visit (used by HomePage inline form scroll). */
  onBookVisit?: () => void;
}

/**
 * Shared fixed mobile bottom action bar (Call | WhatsApp | Book Visit).
 * Hidden above md (768px) and gated on Home during the cloud-scroll and 3D globe intro.
 */
export function MobileQuickActionBar({
  visible = true,
  onCallFallback,
  onBookVisit,
}: MobileQuickActionBarProps) {
  const { settings } = useSiteData();
  const { openWhatsApp, openCallDisabledNotice } = useWhatsApp();
  const location = useLocation();
  const navigate = useNavigate();

  const callEnabled = settings?.contact?.callEnabled !== false;
  const contactPhone = settings?.contact?.phone || siteConfig.contact.phone;
  const contactPhoneHref = callEnabled ? buildTelHref(contactPhone) : null;
  const contactPhoneDisplay = formatIndianPhoneDisplay(contactPhone);
  const whatsappDefault =
    settings?.contact?.whatsappDefaultMessage || siteConfig.whatsapp.defaultMessage;

  // Preserve active property slug when triggered from a Single Property Details route
  const propertySlugMatch = location.pathname.match(/^\/properties\/([^/]+)$/);
  const activePropertySlug = propertySlugMatch ? decodeURIComponent(propertySlugMatch[1]) : null;

  const navigateWithEnquiryIntent = (intent: 'plot-enquiry' | 'site-visit') => {
    const projectQuery = activePropertySlug
      ? `&project=${encodeURIComponent(activePropertySlug)}`
      : '';
    if (location.pathname === '/contact') {
      navigate(`/contact?intent=${intent}${projectQuery}`, { replace: true });
      requestAnimationFrame(() => {
        document
          .getElementById('contact-enquiry-card')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      return;
    }
    navigate(`/contact?intent=${intent}${projectQuery}`);
  };

  const handleCallFallback = () => {
    if (!callEnabled) {
      openCallDisabledNotice('Call Enquiry', whatsappDefault);
      return;
    }
    if (onCallFallback) {
      onCallFallback();
      return;
    }
    navigateWithEnquiryIntent('plot-enquiry');
  };

  const handleBookVisit = () => {
    if (onBookVisit) {
      onBookVisit();
      return;
    }
    navigateWithEnquiryIntent('site-visit');
  };

  return (
    <div
      aria-label="Mobile quick actions"
      aria-hidden={!visible}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-[#D4DDE7] bg-white/95 px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(22,75,120,0.14)] backdrop-blur-md transition-all duration-300 ease-out md:hidden ${
        visible
          ? 'translate-y-0 opacity-100 pointer-events-auto'
          : 'translate-y-full opacity-0 pointer-events-none'
      }`}
    >
      <div className="mx-auto grid max-w-md grid-cols-3 gap-2">
        {contactPhoneHref ? (
          <a
            href={contactPhoneHref}
            data-testid="mobile-call-btn"
            tabIndex={visible ? 0 : -1}
            aria-label={contactPhoneDisplay ? `Call ${contactPhoneDisplay}` : 'Call Grace SRK (+91)'}
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#1264A0]/30 bg-[#F7F9FB] px-2.5 py-2 font-sans text-[12.5px] font-semibold text-[#164B78] transition-colors active:scale-[0.98]"
          >
            <Phone className="h-4 w-4 shrink-0 text-[#1264A0]" />
            <span>Call</span>
          </a>
        ) : (
          <button
            type="button"
            data-testid="mobile-call-btn"
            tabIndex={visible ? 0 : -1}
            onClick={handleCallFallback}
            className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#1264A0]/30 bg-[#F7F9FB] px-2.5 py-2 font-sans text-[12.5px] font-semibold text-[#164B78] transition-colors active:scale-[0.98]"
          >
            <Phone className="h-4 w-4 shrink-0 text-[#1264A0]" />
            <span>Call</span>
          </button>
        )}

        <button
          type="button"
          tabIndex={visible ? 0 : -1}
          onClick={() => openWhatsApp(whatsappDefault, 'Mobile Sticky Action Bar')}
          className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#25D366]/45 bg-[#F2FBF5] px-2.5 py-2 font-sans text-[12.5px] font-semibold text-[#125C2E] transition-colors active:scale-[0.98]"
        >
          <WhatsAppBrandIcon className="h-[18px] w-[18px] shrink-0" />
          <span>WhatsApp</span>
        </button>

        <button
          type="button"
          tabIndex={visible ? 0 : -1}
          onClick={handleBookVisit}
          className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#1264A0] px-2.5 py-2 font-sans text-[12.5px] font-semibold text-white shadow-sm transition-colors hover:bg-[#164B78] active:scale-[0.98]"
        >
          <CalendarCheck className="h-4 w-4 shrink-0" />
          <span>Book Visit</span>
        </button>
      </div>
    </div>
  );
}
