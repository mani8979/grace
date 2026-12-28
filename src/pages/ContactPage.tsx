import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapPin, Phone, Mail, Clock, MessageCircle, Compass, ExternalLink, Loader2 } from 'lucide-react';
import { EnquiryForm, EnquiryType } from '../components/EnquiryForm';
import { ScrollReveal } from '../components/ScrollReveal';
import { useWhatsApp } from '../components/WhatsAppWidget';
import { siteConfig } from '../config/siteConfig';
import { useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../utils/usePageMeta';
import { cleanPublicText } from '../utils/cleanPublicCopy';
import { buildTelHref, formatIndianPhoneDisplay } from '../../lib/phoneUtils';
import { resolveOfficeMapState } from '../../lib/officeLocation';

const VizagOfficeMap = lazy(() => import('../components/home/VizagOfficeMap'));

export function ContactPage() {
  usePageMeta({
    title: 'Contact & Plot Enquiries | Grace SRK Builders & Developers',
    description:
      'Contact Grace SRK Builders & Developers in Visakhapatnam for plot enquiries, project information, pricing updates, and site visits.',
  });

  const [searchParams] = useSearchParams();
  const { openWhatsApp, openCallDisabledNotice } = useWhatsApp();
  const { settings } = useSiteData();
  const contactInfo = settings?.contact;
  const callEnabled = contactInfo?.callEnabled !== false;
  const phone = contactInfo?.phone || siteConfig.contact.phone;
  const phoneHref = callEnabled ? buildTelHref(phone) : null;
  const phoneDisplay = formatIndianPhoneDisplay(phone);
  const altPhone = contactInfo?.alternatePhone || siteConfig.contact.alternatePhone;
  const altPhoneHref = callEnabled ? buildTelHref(altPhone) : null;
  const altPhoneDisplay = formatIndianPhoneDisplay(altPhone);
  const email = contactInfo?.email || siteConfig.contact.email;
  const officeAddress = contactInfo?.officeAddress || siteConfig.contact.officeAddress;
  const officeHours =
    cleanPublicText(contactInfo?.officeHours || siteConfig.contact.officeHours) ||
    'By appointment — Visakhapatnam';
  const officeMap = resolveOfficeMapState(contactInfo);
  const whatsappDefault =
    contactInfo?.whatsappDefaultMessage || siteConfig.whatsapp.defaultMessage;

  const intentParam = searchParams.get('intent');
  const projectParam = searchParams.get('project') || '';
  const plotParam = searchParams.get('plot') || '';

  const initialEnquiryType: EnquiryType =
    intentParam === 'site-visit' ? 'Site Visit' : 'Plot Enquiry';

  return (
    <div>
      {/* Header */}
      <section className="bg-[#F7F9FB] border-b border-[#E2E8EF] py-8 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-2.5 sm:space-y-4">
          <div className="flex items-center gap-2.5 pr-14 sm:gap-3 sm:pr-0">
            <span className="w-5 sm:w-6 h-[2px] bg-[#20B7D5]" aria-hidden="true" />
            <p className="text-[10.5px] sm:text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
              {contactInfo?.pageEyebrow || 'Enquiries & Site Visits'}
            </p>
          </div>
          <h1 className="font-heading text-[26px] sm:text-4xl lg:text-[42px] font-bold tracking-[-0.025em] text-[#1C2733] leading-[1.14]">
            {contactInfo?.pageHeading || "Let's Find the Right Opportunity Together."}
          </h1>
          <p className="text-[13.5px] sm:text-[16px] leading-relaxed text-[#55565A] max-w-2xl">
            {contactInfo?.pageSubtitle ||
              'Reach out for plot specifications, layout documentation updates, pricing requests, or to schedule a guided site visit across Visakhapatnam developments.'}
          </p>
        </div>
      </section>

      {/* Main Contact Grid */}
      <section className="bg-white py-8 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-10 lg:gap-12 items-start">
            {/* Form Column */}
            <ScrollReveal className="lg:col-span-7" delay={0} eager>
              <div
                id="contact-enquiry-card"
                className="rounded-2xl bg-white border border-[#E2E8EF] p-4 sm:p-8 lg:p-10 shadow-sm scroll-mt-24"
              >
                <EnquiryForm
                  heading={contactInfo?.formHeading || 'Send an Enquiry or Site Visit Request'}
                  defaultProjectSlug={projectParam}
                  defaultPlotNumber={plotParam}
                  defaultEnquiryType={initialEnquiryType}
                />
              </div>
            </ScrollReveal>

            {/* Direct Contact Details Column */}
            <ScrollReveal className="lg:col-span-5 space-y-4 sm:space-y-6" delay={0} eager>
              <div className="rounded-2xl bg-[#F7F9FB] border border-[#E2E8EF] p-4 sm:p-8 space-y-4 sm:space-y-6">
                <div>
                  <p className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                    {contactInfo?.deskEyebrow || 'Office & Direct Desk'}
                  </p>
                  <h2 className="font-heading text-[20px] sm:text-2xl font-bold tracking-[-0.015em] text-[#1C2733] mt-1">
                    {contactInfo?.deskHeading || 'Grace SRK Contact Information'}
                  </h2>
                </div>

                <div className="space-y-3.5 sm:space-y-5 text-[13px] sm:text-[14px]">
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-[#1264A0] shrink-0 mt-1" />
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#55565A]">
                        Business Telephone
                      </p>
                      {!callEnabled ? (
                        <button
                          type="button"
                          onClick={() => openCallDisabledNotice('Contact Page Call', whatsappDefault)}
                          className="mt-0.5 block font-medium text-[#1264A0] hover:underline text-left cursor-pointer"
                        >
                          Calling unavailable — Send WhatsApp message
                        </button>
                      ) : phoneHref ? (
                        <div className="mt-0.5 space-y-1">
                          <a
                            href={phoneHref}
                            className="text-[#1C2733] font-medium hover:text-[#1264A0] block"
                          >
                            {phoneDisplay}
                          </a>
                          {altPhoneHref && (
                            <a
                              href={altPhoneHref}
                              className="text-[#55565A] text-[13px] hover:text-[#1264A0] block"
                            >
                              {altPhoneDisplay}
                            </a>
                          )}
                          <p className="text-[11px] text-[#55565A]">
                            International (+91) dialing supported for NRI &amp; India callers
                          </p>
                        </div>
                      ) : (
                        <p className="text-[#55565A] mt-0.5">
                          Available via the enquiry form
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-[#1264A0] shrink-0 mt-1" />
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#55565A]">
                        Official Email
                      </p>
                      {email ? (
                        <a
                          href={`mailto:${email}`}
                          className="text-[#1C2733] font-medium hover:text-[#1264A0] mt-0.5 block"
                        >
                          {email}
                        </a>
                      ) : (
                        <p className="text-[#55565A] mt-0.5">
                          Available upon enquiry request
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#1264A0] shrink-0 mt-1" />
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#55565A]">
                        Office Address
                      </p>
                      <p className="text-[#1C2733] mt-0.5 leading-relaxed">
                        {officeAddress || 'Visakhapatnam, Andhra Pradesh'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Clock className="w-4 h-4 text-[#1264A0] shrink-0 mt-1" />
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#55565A]">
                        Consultation Hours
                      </p>
                      <p className="text-[#55565A] mt-0.5">{officeHours}</p>
                    </div>
                  </div>
                </div>

                {/* Call + WhatsApp CTAs */}
                <div className="pt-4 border-t border-[#E2E8EF] space-y-2.5">
                  {!callEnabled ? (
                    <button
                      type="button"
                      onClick={() => openCallDisabledNotice('Contact Page Call', whatsappDefault)}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 border border-[#1264A0] bg-white hover:bg-[#1264A0] text-[#164B78] hover:text-white text-[14px] font-semibold rounded-full transition-colors cursor-pointer"
                    >
                      <Phone className="w-4 h-4" />
                      <span>Call Desk</span>
                    </button>
                  ) : phoneHref ? (
                    <a
                      href={phoneHref}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 border border-[#1264A0] bg-white hover:bg-[#1264A0] text-[#164B78] hover:text-white text-[14px] font-semibold rounded-full transition-colors"
                    >
                      <Phone className="w-4 h-4" />
                      <span>Call {phoneDisplay}</span>
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={() =>
                      openWhatsApp(whatsappDefault, 'Contact Page WhatsApp Enquiry')
                    }
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#164B78] hover:bg-[#1264A0] text-white text-[14px] font-semibold rounded-full transition-colors cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4 text-[#20B7D5]" />
                    Connect via WhatsApp
                  </button>
                </div>
              </div>

              {/* Google Maps Integration Frame */}
              <div className="rounded-2xl bg-[#F7F9FB] border border-[#E2E8EF] p-4 sm:p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] font-semibold text-[#1C2733]">
                  <span className="inline-flex items-center gap-2">
                    <Compass className="w-4 h-4 text-[#1264A0]" />
                    <span>Office Location Map</span>
                  </span>
                  <a
                    href={officeMap.directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-heading text-[12px] font-semibold text-[#1264A0] hover:text-[#164B78] hover:underline"
                  >
                    <span>Open in Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                {officeMap.embedUrl ? (
                  <div className="aspect-[16/10] overflow-hidden rounded-xl border border-[#E2E8EF]">
                    <iframe
                      title="Grace SRK Office Location"
                      src={officeMap.embedUrl}
                      className="w-full h-full border-0"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                ) : (
                  <div className="h-[290px] sm:h-[340px] w-full">
                    <Suspense
                      fallback={
                        <div className="flex h-full w-full items-center justify-center gap-2 rounded-xl border border-[#E2E8EF] bg-[#EEF3F8] text-[13px] text-[#173B70]">
                          <Loader2 className="h-4 w-4 animate-spin text-[#176BA0]" />
                          <span>Loading Office Location Map...</span>
                        </div>
                      }
                    >
                      <VizagOfficeMap
                        lat={officeMap.lat}
                        lng={officeMap.lng}
                        zoom={officeMap.zoom}
                      />
                    </Suspense>
                  </div>
                )}
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>
    </div>
  );
}
