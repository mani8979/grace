import { lazy, memo, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, ExternalLink, Loader2, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { siteConfig } from '../../config/siteConfig';
import { useSiteData } from '../../context/SiteDataContext';
import { LandMarqueeShowcase } from '../LandMarqueeShowcase';
import { CustomerReviewsSection } from './CustomerReviewsSection';
import { useWhatsApp } from '../WhatsAppWidget';
import { cleanPublicText } from '../../utils/cleanPublicCopy';
import { ResponsivePicture } from '../ResponsivePicture';
import { isValidGoogleMapsUrl } from '../../../lib/propertyMediaValidation';
import { buildTelHref, formatIndianPhoneDisplay } from '../../../lib/phoneUtils';

const VizagOfficeMap = lazy(() => import('./VizagOfficeMap'));

const DUMMY_VIZAG_ADDRESS =
  'Sample Desk Address: 3rd Floor, MVP Double Road, Sector 4, MVP Colony, Visakhapatnam — 530017, Andhra Pradesh';
const DUMMY_VIZAG_DIRECTIONS_URL =
  'https://www.google.com/maps/search/?api=1&query=17.7413,83.3324';

/**
 * Home lower band:
 * 1. Visakhapatnam Land Showcase (synced dynamically with live Properties section listings)
 * 2. Visakhapatnam Location Map + Office & Direct Desk
 * 3. Minimal Dark Footer featuring Hero transparent lockup and monochrome social channels
 */
export const HomeEditorialSections = memo(function HomeEditorialSections() {
  const { settings } = useSiteData();
  const { openWhatsApp } = useWhatsApp();
  const mapHostRef = useRef<HTMLDivElement | null>(null);
  const [mapActive, setMapActive] = useState(false);

  const homeCms = settings?.home;
  const contactInfo = settings?.contact;
  const phone = contactInfo?.phone || siteConfig.contact.phone;
  const phoneHref = buildTelHref(phone);
  const phoneDisplay = formatIndianPhoneDisplay(phone);
  const email = contactInfo?.email || siteConfig.contact.email;
  const officeAddress =
    contactInfo?.officeAddress || siteConfig.contact.officeAddress || DUMMY_VIZAG_ADDRESS;
  const officeHours =
    cleanPublicText(contactInfo?.officeHours || siteConfig.contact.officeHours) ||
    'By appointment — Visakhapatnam';
  const whatsappDefault =
    contactInfo?.whatsappDefaultMessage || siteConfig.whatsapp.defaultMessage;

  const customEmbedUrl =
    contactInfo?.googleMapsEmbedUrl && isValidGoogleMapsUrl(contactInfo.googleMapsEmbedUrl)
      ? contactInfo.googleMapsEmbedUrl
      : null;
  const customDirectionsUrl =
    contactInfo?.googleMapsDirectionsUrl &&
    isValidGoogleMapsUrl(contactInfo.googleMapsDirectionsUrl)
      ? contactInfo.googleMapsDirectionsUrl
      : null;
  const activeDirectionsUrl = customDirectionsUrl || DUMMY_VIZAG_DIRECTIONS_URL;
  const isDummyMap = !customEmbedUrl;

  useEffect(() => {
    const el = mapHostRef.current;
    if (!el || mapActive) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setMapActive(true);
          io.disconnect();
        }
      },
      { rootMargin: '420px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [mapActive]);

  return (
    <div className="relative z-10 bg-white">
      {/* 1. Visakhapatnam Land Showcase */}
      <div id="showcase" className="relative bg-[#05080D]">
        <LandMarqueeShowcase />
      </div>

      {/* 1b. Customer Reviews Directly Under Visakhapatnam Land Showcase */}
      <CustomerReviewsSection />

      {/* 2. Query & Enquiry Section (AFTER Visakhapatnam Land Showcase — matching Contact page) */}
      <section
        id="contact"
        className="relative bg-white pt-20 pb-10 text-[#050505] sm:pt-36 sm:pb-24"
      >
        {/* Architectural separation line + 'FIND US' figure seated flush along the divider */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[4px] -translate-y-1/2 bg-[#036E8E] sm:h-[4.5px] lg:h-[5px]"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ResponsivePicture
            src="/images/contact-find-us.webp"
            alt="Property advisor looking ahead holding a Find Us sign on the enquiries section divider"
            sizes="(max-width: 640px) 104px, (max-width: 1024px) 172px, 196px"
            width={337}
            height={525}
            loading="lazy"
            decoding="async"
            className="w-[104px] -translate-y-[60.1%] select-none sm:ml-4 sm:w-[172px] lg:ml-0 lg:w-[196px]"
          />
        </div>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-stretch gap-4 sm:gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Representative Visakhapatnam Location Card (before Office & Direct Desk) */}
            <div className="flex flex-col justify-between gap-3.5 rounded-2xl border border-[#E2E8EF] bg-white p-4 shadow-sm sm:gap-5 sm:p-8 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3">
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#1264A0] sm:text-[11px]">
                    {homeCms?.officeEyebrow || 'Visakhapatnam Presence'}
                  </p>
                  <h2 className="mt-1 font-heading text-[20px] font-bold tracking-[-0.02em] text-[#1C2733] sm:text-[26px]">
                    {homeCms?.officeHeading || 'Visakhapatnam Office Location'}
                  </h2>
                </div>
                {isDummyMap && (
                  <span className="rounded-full border border-[#1264A0]/25 bg-[#F7F9FB] px-2.5 py-0.5 font-heading text-[10.5px] font-semibold text-[#1264A0] sm:px-3 sm:py-1 sm:text-[11px]">
                    {homeCms?.officeBadgeLabel || 'Sample Vizag Pin'}
                  </span>
                )}
              </div>

              <div ref={mapHostRef} className="min-h-[210px] w-full flex-1 sm:min-h-[340px]">
                {customEmbedUrl ? (
                  <div className="h-full min-h-[210px] w-full overflow-hidden rounded-xl border border-[#E2E8EF] bg-[#F5F7FA] sm:min-h-[340px]">
                    <iframe
                      title="Grace SRK Builders & Developers — Visakhapatnam Location Map"
                      src={customEmbedUrl}
                      className="h-full min-h-[210px] w-full border-0 sm:min-h-[340px]"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                ) : mapActive ? (
                  <Suspense
                    fallback={
                      <div className="flex h-full min-h-[210px] w-full items-center justify-center gap-2 rounded-xl border border-[#E2E8EF] bg-[#EEF3F8] text-[13px] text-[#173B70] sm:min-h-[340px]">
                        <Loader2 className="h-4 w-4 animate-spin text-[#176BA0]" />
                        <span>Loading Visakhapatnam Map...</span>
                      </div>
                    }
                  >
                    <VizagOfficeMap />
                  </Suspense>
                ) : (
                  <div className="flex h-full min-h-[210px] w-full items-center justify-center rounded-xl border border-[#E2E8EF] bg-[#EEF3F8] text-[13px] text-[#55565A] sm:min-h-[340px]">
                    Visakhapatnam Office Map
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#E2E8EF] bg-[#F7F9FB] px-3 py-2.5 text-[12px] sm:gap-3 sm:px-4 sm:py-3 sm:text-[13px]">
                <div className="flex items-start gap-2 text-[#55565A]">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1264A0] sm:h-4 sm:w-4" />
                  <span>{officeAddress}</span>
                </div>
                <a
                  href={activeDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 font-heading text-[12px] font-semibold text-[#1264A0] hover:text-[#164B78] hover:underline sm:text-[12.5px]"
                >
                  <span>Open in Google Maps</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {/* Direct Contact Summary Card */}
            <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-[#E2E8EF] bg-[#F7F9FB] p-4 sm:space-y-6 sm:p-8 lg:col-span-5">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#1264A0] sm:text-[11px]">
                  {contactInfo?.deskEyebrow || 'Office & Direct Desk'}
                </p>
                <h3 className="mt-1 font-heading text-[20px] font-bold tracking-[-0.015em] text-[#1C2733] sm:text-2xl">
                  {contactInfo?.deskHeading || 'Grace SRK Contact Information'}
                </h3>
              </div>

              <div className="space-y-3.5 text-[13px] sm:space-y-5 sm:text-[14px]">
                <div className="flex items-start gap-2.5 sm:gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#1264A0] sm:mt-1" />
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#55565A] sm:text-[11px]">
                      Business Telephone
                    </p>
                    {phoneHref ? (
                      <a
                        href={phoneHref}
                        className="mt-0.5 block font-medium text-[#1C2733] hover:text-[#1264A0]"
                      >
                        {phoneDisplay}
                      </a>
                    ) : (
                      <p className="mt-0.5 text-[#55565A]">
                        Available via the enquiry form
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2.5 sm:gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#1264A0] sm:mt-1" />
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#55565A] sm:text-[11px]">
                      Official Email
                    </p>
                    {email ? (
                      <a
                        href={`mailto:${email}`}
                        className="mt-0.5 block font-medium text-[#1C2733] hover:text-[#1264A0]"
                      >
                        {email}
                      </a>
                    ) : (
                      <p className="mt-0.5 text-[#55565A]">
                        Available upon enquiry request
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2.5 sm:gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1264A0] sm:mt-1" />
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#55565A] sm:text-[11px]">
                      Office Address
                    </p>
                    <p className="mt-0.5 leading-relaxed text-[#1C2733]">
                      {officeAddress}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 sm:gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#1264A0] sm:mt-1" />
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#55565A] sm:text-[11px]">
                      Consultation Hours
                    </p>
                    <p className="mt-0.5 text-[#55565A]">{officeHours}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 border-t border-[#E2E8EF] pt-3.5 sm:space-y-3 sm:pt-4">
                <button
                  type="button"
                  onClick={() => openWhatsApp(whatsappDefault, 'Home Page WhatsApp Enquiry')}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#164B78] px-5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#1264A0] sm:py-3 sm:text-[14px]"
                >
                  <MessageCircle className="h-4 w-4 text-[#20B7D5]" />
                  Connect via WhatsApp
                </button>
                <Link
                  to="/contact"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#1264A0]/30 bg-white px-5 py-2 text-[12.5px] font-semibold text-[#1264A0] transition-colors hover:border-[#1264A0] hover:bg-[#F4F6F8] sm:py-2.5 sm:text-[13px]"
                >
                  Open Full Contact Page
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
});
