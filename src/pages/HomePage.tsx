import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import gsap from 'gsap';
import { SplitText } from 'gsap/all';
import { usePageMeta } from '../utils/usePageMeta';
import { ensureGsapPlugins, prefersReducedMotion } from '../utils/gsapSetup';
import { HeroShowcase } from '../components/HeroShowcase';
import { HomeDevelopmentsSection } from '../components/HomeDevelopmentsSection';
import { LandMarqueeShowcase } from '../components/LandMarqueeShowcase';
import { WhyChooseSection } from '../components/WhyChooseSection';
import { ProcessTimeline } from '../components/ProcessTimeline';
import { LocationExplorer } from '../components/LocationExplorer';
import { ClipPathHighlight, ScrollReveal } from '../components/ScrollReveal';
import { CtaBand } from '../components/CtaBand';
import { SectionHeading } from '../components/SectionHeading';
import { useSiteData } from '../context/SiteDataContext';

const FOCUS_POINTS = [
  'Plotted Developments',
  'Planned Residential Layouts',
  'Site Infrastructure Focus',
  'Transparent Documentation',
];

export function HomePage() {
  const { settings, testimonials } = useSiteData();
  const homeCms = settings?.home;

  usePageMeta({
    title: 'Grace SRK Builders & Developers | Plots & Land Development in Visakhapatnam',
    description:
      'Grace SRK Builders & Developers creates thoughtfully planned residential plots, layouts, and land developments in Visakhapatnam (Vizag), Andhra Pradesh.',
  });

  const introSectionRef = useRef<HTMLElement | null>(null);

  // Spylt-inspired progressive word-by-word scroll reveal on the Company Introduction headline
  useEffect(() => {
    ensureGsapPlugins();
    const el = introSectionRef.current;
    if (!el || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const introHeading = el.querySelector('.intro-scrub-heading');
      if (introHeading) {
        const split = SplitText.create(introHeading, { type: 'words' });
        gsap.fromTo(
          split.words,
          { color: '#9CA6B2' },
          {
            color: '#1C2733',
            stagger: 0.15,
            ease: 'power1.inOut',
            scrollTrigger: {
              trigger: el,
              start: 'top 78%',
              end: 'top 32%',
              scrub: true,
            },
          }
        );
      }

      const focusItems = el.querySelectorAll('.focus-chip');
      if (focusItems.length) {
        gsap.fromTo(
          focusItems,
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.45,
            stagger: 0.06,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: el.querySelector('.focus-grid'),
              start: 'top 86%',
              once: true,
            },
          }
        );
      }
    }, introSectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <div>
      {/* SECTION A: INTERACTIVE ARCHITECTURAL HERO (preserved IntroReveal hook) */}
      <HeroShowcase />

      {/* SECTION B: CONCISE COMPANY INTRODUCTION */}
      <section
        id="brand-intro"
        ref={introSectionRef}
        className="bg-[#F7F9FB] border-b border-[#E2E8EF] py-14 sm:py-16 lg:py-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-6 h-[2px] bg-[#20B7D5]" aria-hidden="true" />
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                  {homeCms?.companyIntroEyebrow || 'Grace SRK Builders & Developers'}
                </p>
              </div>
              <h2 className="intro-scrub-heading font-heading text-2xl sm:text-3xl lg:text-[36px] font-bold tracking-[-0.02em] text-[#1C2733] leading-[1.16]">
                {homeCms?.companyIntroHeading || 'Creating Better Spaces.'}
              </h2>
              <ClipPathHighlight text="Developing With Purpose." />
            </div>

            <div className="lg:col-span-7 space-y-5">
              <ScrollReveal>
                <p className="text-[16px] leading-[1.7] text-[#55565A] max-w-2xl">
                  {homeCms?.companyIntroText ||
                    'A Visakhapatnam land-development firm focused on organized residential plots, practical road geometry, and transparent documentation—built for lasting livability.'}
                </p>
              </ScrollReveal>

              <div className="focus-grid grid grid-cols-2 gap-y-3 gap-x-6 pt-4 border-t border-[#E2E8EF] text-[14px]">
                {FOCUS_POINTS.map((item) => (
                  <div
                    key={item}
                    className="focus-chip flex items-center gap-2.5 text-[#1C2733] font-medium"
                  >
                    <span className="w-1.5 h-1.5 bg-[#20B7D5] shrink-0" aria-hidden="true" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <div className="pt-1">
                <Link
                  to="/about"
                  className="group inline-flex items-center gap-2 text-[14px] font-semibold text-[#1264A0] hover:text-[#164B78]"
                >
                  <span>Read About Grace SRK</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION C: INTERACTIVE PROPERTY DISCOVERY ("Explore Our Developments.") */}
      <HomeDevelopmentsSection />

      {/* SECTION D: SPYLT-STYLE RIGHT-TO-LEFT 6-LAND PINNED SCROLL SHOWCASE (Before Why Grace SRK) */}
      <LandMarqueeShowcase />

      {/* SECTION E: INTERACTIVE EDITORIAL WHY CHOOSE GRACE SRK */}
      <WhyChooseSection />

      {/* SECTION F: INTERACTIVE DEVELOPMENT PROCESS TIMELINE */}
      <ProcessTimeline />

      {/* SECTION G: INTERACTIVE VISAKHAPATNAM LOCATION EXPLORER */}
      <LocationExplorer />

      {/* SECTION G2: VERIFIED TESTIMONIALS (Shown ONLY when active real records exist in MongoDB) */}
      {testimonials.length > 0 && (
        <section className="bg-white border-t border-[#E2E8EF] py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <SectionHeading
              eyebrow="Client Perspectives"
              title="Words From Plot Owners &amp; Partners."
              subtitle="Verified feedback published directly by Grace SRK Builders &amp; Developers."
            />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 items-stretch">
              {testimonials.map((t, idx) => (
                <ScrollReveal key={t.id} delay={idx * 0.08} className="flex">
                  <blockquote className="w-full bg-[#F7F9FB] border border-[#E2E8EF] p-7 flex flex-col justify-between space-y-5">
                    <p className="text-[15px] leading-[1.7] text-[#1C2733]">“{t.quote}”</p>
                    <footer className="flex items-center gap-3 pt-4 border-t border-[#E2E8EF]">
                      {t.imageUrl && (
                        <img
                          src={t.imageUrl}
                          alt={t.customerName}
                          className="w-10 h-10 object-cover border border-[#E2E8EF]"
                        />
                      )}
                      <div>
                        <p className="font-heading font-semibold text-[15px] text-[#1C2733]">
                          {t.customerName}
                        </p>
                        <p className="text-[12px] text-[#55565A]">
                          {[t.projectTitle, t.location].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    </footer>
                  </blockquote>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* SECTION H: ROYAL-BLUE CTA */}
      <CtaBand />
    </div>
  );
}
