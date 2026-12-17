import { memo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { siteConfig } from '../../config/siteConfig';
import { useSiteData } from '../../context/SiteDataContext';
import { EnquiryForm, type EnquiryType } from '../EnquiryForm';
import { LandMarqueeShowcase } from '../LandMarqueeShowcase';
import { useWhatsApp } from '../WhatsAppWidget';
import { cleanPublicText } from '../../utils/cleanPublicCopy';
import { ResponsivePicture } from '../ResponsivePicture';
import { SocialChannelButtons } from '../SocialChannelButtons';

/**
 * Home lower band:
 * 1. Visakhapatnam Land Showcase (synced dynamically with live Properties section listings)
 * 2. Enquiry / Query Form
 * 3. Minimal Dark Footer linking cleanly to /about, /properties, /join, /contact
 */
interface HomeEditorialSectionsProps {
  defaultEnquiryType?: EnquiryType;
}

export const HomeEditorialSections = memo(function HomeEditorialSections({
  defaultEnquiryType = 'Plot Enquiry',
}: HomeEditorialSectionsProps) {
  const { settings } = useSiteData();
  const { openWhatsApp } = useWhatsApp();

  const brand = settings?.brand;
  const contactInfo = settings?.contact;
  const phone = contactInfo?.phone || siteConfig.contact.phone;
  const email = contactInfo?.email || siteConfig.contact.email;
  const officeAddress = contactInfo?.officeAddress || siteConfig.contact.officeAddress;
  const officeHours =
    cleanPublicText(contactInfo?.officeHours || siteConfig.contact.officeHours) ||
    'By appointment — Visakhapatnam';
  const whatsappDefault =
    contactInfo?.whatsappDefaultMessage || siteConfig.whatsapp.defaultMessage;

  return (
    <div className="relative z-10 bg-white">
      {/* 1. Preserved Visakhapatnam Land Showcase */}
      <div id="showcase" className="relative bg-[#05080D]">
        <LandMarqueeShowcase />
      </div>

      {/* 2. Query & Enquiry Section (AFTER Visakhapatnam Land Showcase — matching Contact page) */}
      <section
        id="contact"
        className="relative bg-white pt-28 pb-16 text-[#050505] sm:pt-36 sm:pb-24"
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
            sizes="(max-width: 640px) 144px, (max-width: 1024px) 172px, 196px"
            width={337}
            height={525}
            loading="lazy"
            decoding="async"
            className="w-[144px] -translate-y-[60.1%] select-none sm:ml-4 sm:w-[172px] lg:ml-0 lg:w-[196px]"
          />
        </div>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 max-w-2xl space-y-3">
            <div className="flex items-center gap-3">
              <span className="h-[2px] w-6 bg-[#20B7D5]" aria-hidden="true" />
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                Enquiries &amp; Site Visits
              </p>
            </div>
            <h2 className="font-heading text-3xl font-bold tracking-[-0.025em] text-[#1C2733] sm:text-4xl">
              Have a Query? Reach Out to Us.
            </h2>
            <p className="text-sm leading-relaxed text-[#55565A] sm:text-[15px]">
              Ask about plot availability, dimensions, pricing details, documentation updates, or
              schedule a guided site visit in Visakhapatnam.
            </p>
          </div>

          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Enquiry Form Card */}
            <div
              id="contact-enquiry-card"
              className="rounded-2xl border border-[#E2E8EF] bg-white p-6 shadow-sm sm:p-8 lg:col-span-7 lg:p-10"
            >
              <EnquiryForm
                heading="Send an Enquiry or Site Visit Request"
                defaultEnquiryType={defaultEnquiryType}
              />
            </div>

            {/* Direct Contact Summary Card */}
            <div className="space-y-6 rounded-2xl border border-[#E2E8EF] bg-[#F7F9FB] p-6 sm:p-8 lg:col-span-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                  Office &amp; Direct Desk
                </p>
                <h3 className="mt-1 font-heading text-2xl font-bold tracking-[-0.015em] text-[#1C2733]">
                  Grace SRK Contact Information
                </h3>
              </div>

              <div className="space-y-5 text-[14px]">
                <div className="flex items-start gap-3">
                  <Phone className="mt-1 h-4 w-4 shrink-0 text-[#1264A0]" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#55565A]">
                      Business Telephone
                    </p>
                    {phone ? (
                      <a
                        href={`tel:${phone}`}
                        className="mt-0.5 block font-medium text-[#1C2733] hover:text-[#1264A0]"
                      >
                        {phone}
                      </a>
                    ) : (
                      <p className="mt-0.5 text-[#55565A]">
                        Available via the enquiry form
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="mt-1 h-4 w-4 shrink-0 text-[#1264A0]" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#55565A]">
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

                <div className="flex items-start gap-3">
                  <MapPin className="mt-1 h-4 w-4 shrink-0 text-[#1264A0]" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#55565A]">
                      Office Address
                    </p>
                    <p className="mt-0.5 leading-relaxed text-[#1C2733]">
                      {officeAddress || 'Visakhapatnam, Andhra Pradesh'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="mt-1 h-4 w-4 shrink-0 text-[#1264A0]" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#55565A]">
                      Consultation Hours
                    </p>
                    <p className="mt-0.5 text-[#55565A]">{officeHours}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3 border-t border-[#E2E8EF] pt-4">
                <button
                  type="button"
                  onClick={() => openWhatsApp(whatsappDefault, 'Home Page WhatsApp Enquiry')}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#164B78] px-5 py-3 text-[14px] font-semibold text-white transition-colors hover:bg-[#1264A0]"
                >
                  <MessageCircle className="h-4 w-4 text-[#20B7D5]" />
                  Connect via WhatsApp
                </button>
                <Link
                  to="/contact"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#1264A0]/30 bg-white px-5 py-2.5 text-[13px] font-semibold text-[#1264A0] transition-colors hover:border-[#1264A0] hover:bg-[#F4F6F8]"
                >
                  Open Full Contact Page
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Minimal Dark Footer */}
      <footer className="home-cinematic-shell border-t border-white/10 bg-[#050505] pt-14 pb-28 text-white md:py-14">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-6 sm:flex-row sm:items-center lg:px-10">
          <div>
            <div className="inline-block rounded-xl bg-white px-4 py-2 shadow-sm">
              <ResponsivePicture
                src="/brand/logo-horizontal-color.png"
                alt="GRACE SRK Builders & Developers"
                sizes="160px"
                loading="lazy"
                className="h-10 w-auto object-contain"
              />
            </div>
            <p className="mt-3 max-w-md text-xs text-white/55">
              {brand?.legalName || 'GRACE SRK Builders & Developers'} ·{' '}
              {brand?.primaryMarket || 'Visakhapatnam'}, {brand?.state || 'Andhra Pradesh'}.
              Geospatial 3D Real-Estate &amp; Survey-Led Residential Layouts.
            </p>
          </div>

          <div className="flex flex-col items-start gap-5 sm:items-end">
            <div className="flex flex-wrap gap-5 text-xs text-white/65">
              <Link to="/" className="hover:text-[#31C6E8]">
                Home
              </Link>
              <Link to="/about" className="hover:text-[#31C6E8]">
                About
              </Link>
              <Link to="/projects" className="hover:text-[#31C6E8]">
                Projects
              </Link>
              <Link to="/join" className="hover:text-[#31C6E8]">
                Join With Us
              </Link>
              <Link to="/contact" className="hover:text-[#31C6E8]">
                Contact
              </Link>
              <Link to="/land-development" className="hover:text-[#31C6E8]">
                Engineering
              </Link>
              <Link to="/gallery" className="hover:text-[#31C6E8]">
                Gallery
              </Link>
            </div>

            <SocialChannelButtons variant="dark" monochrome whatsappMessage={whatsappDefault} />
          </div>
        </div>
      </footer>
    </div>
  );
});
