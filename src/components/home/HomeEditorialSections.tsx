import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
} from 'lucide-react';
import { useSiteData } from '../../context/SiteDataContext';
import { dispatchEnquiryPayload, validateContactBasics } from '../../utils/enquirySubmission';
import { LandMarqueeShowcase } from '../LandMarqueeShowcase';
import type { HomeCorridorPin } from './homeJourneyConfig';

interface HomeEditorialSectionsProps {
  locations: HomeCorridorPin[];
  enquireContext: {
    plotNumber: string;
    propertyTitle: string;
    propertyId?: string;
  } | null;
  onOpenVentureMap: (locationId?: string) => void;
}

export function HomeEditorialSections({
  locations,
  enquireContext,
  onOpenVentureMap,
}: HomeEditorialSectionsProps) {
  const { settings, properties, loading } = useSiteData();

  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formMessage, setFormMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!enquireContext) return;
    setSubmitted(false);
    setSubmitError(null);
    setFieldErrors({});
    setFormMessage(
      `I would like official dimensions, tariff, and availability details for Plot ${enquireContext.plotNumber} in ${enquireContext.propertyTitle}.`
    );
  }, [enquireContext]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const errors = validateContactBasics({
      name: formName,
      phone: formPhone,
      email: formEmail,
      message: formMessage,
    });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await dispatchEnquiryPayload({
        name: formName.trim(),
        phone: formPhone.trim(),
        email: formEmail.trim(),
        message: formMessage.trim(),
        sourcePage: 'home',
        enquiryType: 'Property Enquiry',
        propertyId: enquireContext?.propertyId,
        projectTitle: enquireContext?.propertyTitle,
        plotNo: enquireContext?.plotNumber,
      });
      setSubmitted(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to record your enquiry right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const featuredCards = locations.slice(0, 3);
  const contact = settings?.contact;
  const homeCopy = settings?.home;
  const brand = settings?.brand;

  const whatsappDigits = contact?.whatsappNumber?.replace(/\D/g, '') || '';
  const whatsappUrl = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
        contact?.whatsappDefaultMessage ||
          'Hello Grace SRK Builders & Developers, I would like information about your residential plots in Visakhapatnam.'
      )}`
    : null;

  return (
    <div id="editorial-content" className="relative z-30 bg-white">
      {/* SECTION 2: ABOUT GRACE SRK */}
      <section
        id="about"
        className="home-cinematic-shell border-t border-[#142F80]/10 bg-white py-14 text-[#050505] sm:py-28"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 sm:gap-14 sm:px-6 lg:grid-cols-12 lg:px-10">
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-[#142F80]/10 bg-[#F4F6F8] p-7 sm:p-12">
              <img
                src="/brand/logo-stacked-color.png"
                alt="GRACE SRK Builders & Developers Official Crest"
                className="mx-auto max-h-48 w-auto object-contain sm:max-h-64"
              />
            </div>
          </div>

          <div className="lg:col-span-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#142F80] sm:text-xs sm:tracking-[0.26em]">
              {homeCopy?.companyIntroEyebrow || 'About GRACE SRK'}
            </p>
            <h2 className="mt-2 font-display text-[28px] font-medium leading-[1.16] tracking-tight text-[#050505] sm:mt-3 sm:text-5xl sm:font-semibold">
              {homeCopy?.companyIntroHeading ||
                'Grounded in real geography. Built for generations.'}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#050505]/75 sm:mt-6 sm:text-lg">
              {homeCopy?.companyIntroText ||
                'GRACE SRK Builders & Developers approaches real-estate development with architectural discipline and geospatial clarity. Rather than abstract brochures, we invite every landowner and investor to experience each venture from orbit down to the exact street width, facing, and plot boundary.'}
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#142F80]/10 bg-[#F4F6F8] p-5">
                <div className="text-2xl font-bold tracking-tight text-[#142F80] tabular-nums sm:text-3xl">
                  100%
                </div>
                <div className="mt-1.5 text-xs font-medium uppercase tracking-wider text-[#050505]/65">
                  Survey-Led Layouts
                </div>
              </div>
              <div className="rounded-2xl border border-[#142F80]/10 bg-[#F4F6F8] p-5">
                <div className="text-2xl font-bold tracking-tight text-[#142F80] tabular-nums sm:text-3xl">
                  3D + 2D
                </div>
                <div className="mt-1.5 text-xs font-medium uppercase tracking-wider text-[#050505]/65">
                  Live GeoJSON Inspection
                </div>
              </div>
              <div className="rounded-2xl border border-[#142F80]/10 bg-[#F4F6F8] p-5">
                <div className="text-2xl font-bold tracking-tight text-[#142F80] tabular-nums sm:text-3xl">
                  {properties.length > 0 ? properties.length : 'AP'}
                </div>
                <div className="mt-1.5 text-xs font-medium uppercase tracking-wider text-[#050505]/65">
                  {properties.length > 0
                    ? 'Active Vizag Developments'
                    : `${brand?.state || 'Andhra Pradesh'} Focus`}
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/about"
                className="inline-flex items-center gap-2 rounded-full border border-[#142F80]/20 bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#142F80] transition hover:border-[#142F80] hover:bg-[#F4F6F8]"
              >
                <span>Our Vision &amp; Engineering Standards</span>
                <ArrowUpRight className="h-4 w-4 text-[#31C6E8]" />
              </Link>
              <Link
                to="/land-development"
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#050505]/70 transition hover:text-[#142F80]"
              >
                <span>Development Standards</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* PRESERVED SECTION: VISAKHAPATNAM LAND SHOWCASE (UNCHANGED) */}
      <div id="showcase" className="border-t border-[#142F80]/10 bg-white text-[#55565A]">
        <LandMarqueeShowcase />
      </div>

      {/* SECTION 3: OUR DEVELOPMENTS */}
      <section id="projects" className="home-cinematic-shell bg-[#F4F6F8] py-14 text-[#050505] sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col justify-between gap-5 sm:gap-6 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#142F80] sm:text-xs sm:tracking-[0.26em]">
                Our Developments
              </p>
              <h2 className="mt-2 font-display text-[28px] font-medium leading-[1.16] tracking-tight text-[#050505] sm:mt-3 sm:text-5xl sm:font-semibold">
                Curated Residential &amp; Plotted Ventures
              </h2>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Link
                to="/properties"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#142F80]/20 bg-white px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#142F80] transition hover:border-[#142F80]"
              >
                View All Properties
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => onOpenVentureMap()}
                className="inline-flex items-center gap-2 rounded-full bg-[#142F80] px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-[#1a3da1]"
              >
                Launch 3D Venture View
                <ArrowUpRight className="h-4 w-4 text-[#31C6E8]" />
              </button>
            </div>
          </div>

          {loading && featuredCards.length === 0 ? (
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {[0, 1, 2].map((skeleton) => (
                <div
                  key={skeleton}
                  className="h-80 animate-pulse rounded-3xl border border-[#142F80]/10 bg-white/80 p-7"
                />
              ))}
            </div>
          ) : featuredCards.length === 0 ? (
            <div className="mt-12 rounded-3xl border border-[#142F80]/10 bg-white p-10 text-center">
              <h3 className="font-display text-2xl font-semibold text-[#050505]">
                New Visakhapatnam Developments Publishing Soon
              </h3>
              <p className="mt-2 text-sm text-[#050505]/70">
                Browse the properties catalog or submit an advisory enquiry below.
              </p>
              <Link
                to="/properties"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#142F80] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white"
              >
                Explore Properties Directory
                <ArrowUpRight className="h-4 w-4 text-[#31C6E8]" />
              </Link>
            </div>
          ) : (
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {featuredCards.map((loc, i) => {
                const fallbackImgs = [
                  '/images/layout-green-park.jpg',
                  '/images/vizag-corridor-aerial.jpg',
                  '/images/layout-internal-avenue.jpg',
                ];
                const cardImage =
                  loc.project?.heroImage ||
                  loc.project?.gallery?.[0]?.src ||
                  fallbackImgs[i % fallbackImgs.length];

                return (
                  <article
                    key={loc.id}
                    className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-[#142F80]/10 bg-white shadow-[0_14px_40px_rgba(5,5,5,0.04)] transition hover:-translate-y-1 hover:border-[#31C6E8]/60"
                  >
                    <Link
                      to={`/properties/${loc.slug}`}
                      className="relative block aspect-[16/10] w-full overflow-hidden bg-[#F4F6F8]"
                      aria-label={`View ${loc.ventureTitle}`}
                    >
                      <img
                        src={cardImage}
                        alt={loc.project?.heroImageCaption || loc.ventureTitle}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(5,5,5,0.05) 0%, rgba(5,5,5,0.0) 55%, rgba(5,5,5,0.28) 100%)',
                        }}
                      />
                      <span className="absolute left-4 top-4 rounded-full bg-white/95 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#142F80] shadow-sm backdrop-blur-sm">
                        {loc.code} · {loc.name}
                      </span>
                      <span
                        className={`absolute right-4 top-4 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider shadow-sm backdrop-blur-sm ${
                          loc.hasInteractiveLayout
                            ? 'bg-[#142F80] text-white'
                            : 'bg-white/95 text-[#050505]'
                        }`}
                      >
                        {loc.hasInteractiveLayout ? 'Interactive 3D Pin' : loc.status}
                      </span>
                    </Link>

                    <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
                      <div>
                        <h3 className="font-display text-2xl font-semibold text-[#050505] sm:text-3xl">
                          {loc.ventureTitle}
                        </h3>
                        <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#050505]/60">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#31C6E8]" />
                          {loc.subtitle}
                        </p>
                        <p className="mt-3.5 line-clamp-3 text-sm leading-relaxed text-[#050505]/75">
                          {loc.description}
                        </p>
                      </div>

                      <div className="mt-6 border-t border-[#142F80]/10 pt-5">
                        <div className="flex flex-wrap gap-2">
                          {loc.highlights.map((spec) => (
                            <span
                              key={spec}
                              className="rounded-lg bg-[#F4F6F8] px-2.5 py-1 text-[11px] font-medium text-[#050505]/75"
                            >
                              {spec}
                            </span>
                          ))}
                        </div>
                        <div className="mt-4 flex gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenVentureMap(loc.id)}
                            className="flex-1 rounded-xl bg-[#050505] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#142F80]"
                          >
                            Load 3D Property
                          </button>
                          <Link
                            to={`/properties/${loc.slug}`}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#142F80]/20 px-4 py-2.5 text-xs font-semibold text-[#142F80] transition hover:border-[#142F80] hover:bg-[#F4F6F8]"
                            aria-label={`View full details for ${loc.ventureTitle}`}
                            title="Open full property page"
                          >
                            <span>Details</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 4: CONTACT AND ENQUIRY */}
      <section id="contact" className="home-cinematic-shell bg-white py-14 text-[#050505] sm:py-28">
        <div className="mx-auto grid max-w-7xl gap-7 px-4 sm:gap-12 sm:px-6 lg:grid-cols-12 lg:px-10">
          <div className="lg:col-span-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#142F80] sm:text-xs sm:tracking-[0.26em]">
              Contact &amp; Enquiry
            </p>
            <h2 className="mt-2 font-display text-[28px] font-medium leading-[1.16] tracking-tight text-[#050505] sm:mt-3 sm:text-5xl sm:font-semibold">
              Schedule a Site Briefing or Request Official Survey Files
            </h2>
            <p className="mt-3 text-[13.5px] leading-relaxed text-[#050505]/70 sm:mt-4 sm:text-sm sm:text-[#050505]/75">
              Connect with the GRACE SRK advisory team in Visakhapatnam for verified plot
              availability, site visits, or layout documentation.
            </p>

            <div className="mt-5 space-y-3 text-[13px] text-[#050505]/80 sm:mt-8 sm:space-y-4 sm:text-sm">
              <div className="flex items-start gap-2.5 sm:gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#142F80]" />
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#050505]/50 sm:text-xs">
                    Advisory Desk
                  </div>
                  <div>
                    {contact?.phone ? (
                      <a href={`tel:${contact.phone.replace(/\s+/g, '')}`} className="hover:text-[#142F80]">
                        {contact.phone}
                      </a>
                    ) : (
                      'Request a call via the enquiry form'
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 sm:gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#142F80]" />
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#050505]/50 sm:text-xs">
                    Email
                  </div>
                  <div>
                    {contact?.email ? (
                      <a href={`mailto:${contact.email}`} className="hover:text-[#142F80]">
                        {contact.email}
                      </a>
                    ) : (
                      'Online Advisory Portal Active'
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 sm:gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#142F80]" />
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#050505]/50 sm:text-xs">
                    Office
                  </div>
                  <div>
                    {contact?.officeAddress ||
                      'Visakhapatnam, Andhra Pradesh — Appointments & Guided Site Visits'}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3 sm:mt-8">
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-emerald-600/30 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp Enquiry
                </a>
              )}
              <Link
                to="/contact"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#142F80]/20 px-4 py-2 text-xs font-semibold text-[#142F80] transition hover:bg-[#F4F6F8]"
              >
                Schedule Site Visit
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-2xl border border-[#142F80]/12 bg-[#F4F6F8] p-5 sm:rounded-3xl sm:p-10"
            >
              {submitted ? (
                <div className="flex flex-col items-center py-10 text-center">
                  <CheckCircle2 className="h-12 w-12 text-[#22C55E]" />
                  <h3 className="mt-4 font-display text-3xl font-semibold text-[#050505]">
                    Enquiry Received
                  </h3>
                  <p className="mt-2 max-w-md text-sm text-[#050505]/70">
                    Thank you{formName ? `, ${formName}` : ''}. Your enquiry has been recorded and
                    routed to the GRACE SRK advisory team.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setFormMessage('');
                    }}
                    className="mt-6 rounded-full bg-[#142F80] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-[#1a3ca1]"
                  >
                    Submit Another Enquiry
                  </button>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="home-enquiry-name"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#050505]/65"
                    >
                      Full Name
                    </label>
                    <input
                      id="home-enquiry-name"
                      type="text"
                      required
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Your name"
                      className="mt-1.5 w-full rounded-xl border border-[#142F80]/15 bg-white px-4 py-3 text-sm text-[#050505] focus:border-[#31C6E8] focus:outline-none"
                    />
                    {fieldErrors.name && (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="home-enquiry-phone"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#050505]/65"
                    >
                      Phone Number
                    </label>
                    <input
                      id="home-enquiry-phone"
                      type="tel"
                      required
                      value={formPhone}
                      onChange={(e) => setFormPhone(e.target.value)}
                      placeholder="+91 98XXX XXXXX"
                      className="mt-1.5 w-full rounded-xl border border-[#142F80]/15 bg-white px-4 py-3 text-sm text-[#050505] focus:border-[#31C6E8] focus:outline-none"
                    />
                    {fieldErrors.phone && (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.phone}</p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="home-enquiry-email"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#050505]/65"
                    >
                      Email Address
                    </label>
                    <input
                      id="home-enquiry-email"
                      type="email"
                      required
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="mt-1.5 w-full rounded-xl border border-[#142F80]/15 bg-white px-4 py-3 text-sm text-[#050505] focus:border-[#31C6E8] focus:outline-none"
                    />
                    {fieldErrors.email && (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="home-enquiry-message"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#050505]/65"
                    >
                      Plot / Project Enquiry
                    </label>
                    <textarea
                      id="home-enquiry-message"
                      rows={4}
                      required
                      value={formMessage}
                      onChange={(e) => setFormMessage(e.target.value)}
                      placeholder="Specify plot number, preferred dimensions, or site visit schedule..."
                      className="mt-1.5 w-full rounded-xl border border-[#142F80]/15 bg-white px-4 py-3 text-sm text-[#050505] focus:border-[#31C6E8] focus:outline-none"
                    />
                    {fieldErrors.message && (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.message}</p>
                    )}
                  </div>

                  {submitError && (
                    <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 sm:col-span-2">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#142F80] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-[#1a3ca1] disabled:opacity-60"
                    >
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#31C6E8]" />
                      ) : (
                        <Sparkles className="h-4 w-4 text-[#31C6E8]" />
                      )}
                      {submitting ? 'Submitting Enquiry...' : 'Request Property Consultation'}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      </section>

      {/* MINIMAL DARK FOOTER */}
      <footer className="home-cinematic-shell border-t border-white/10 bg-[#050505] py-14 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-6 sm:flex-row sm:items-center lg:px-10">
          <div>
            <div className="inline-block rounded-xl bg-white px-4 py-2 shadow-sm">
              <img
                src="/brand/logo-horizontal-color.png"
                alt="GRACE SRK Builders & Developers"
                className="h-10 w-auto object-contain"
              />
            </div>
            <p className="mt-3 max-w-md text-xs text-white/55">
              {brand?.legalName || 'GRACE SRK Builders & Developers'} ·{' '}
              {brand?.primaryMarket || 'Visakhapatnam'}, {brand?.state || 'Andhra Pradesh'}.
              Geospatial 3D Real-Estate &amp; Survey-Led Residential Layouts.
            </p>
          </div>

          <div className="flex flex-wrap gap-5 text-xs text-white/65">
            <button
              type="button"
              onClick={() => onOpenVentureMap()}
              className="hover:text-[#31C6E8]"
            >
              3D Venture Map
            </button>
            <a href="#about" className="hover:text-[#31C6E8]">
              About
            </a>
            <a href="#showcase" className="hover:text-[#31C6E8]">
              Vizag Horizons
            </a>
            <Link to="/properties" className="hover:text-[#31C6E8]">
              Properties
            </Link>
            <Link to="/land-development" className="hover:text-[#31C6E8]">
              Engineering
            </Link>
            <Link to="/gallery" className="hover:text-[#31C6E8]">
              Gallery
            </Link>
            <Link to="/join" className="hover:text-[#31C6E8]">
              Join Us
            </Link>
            <Link to="/contact" className="hover:text-[#31C6E8]">
              Contact
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
