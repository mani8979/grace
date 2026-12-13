import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, ArrowDown, Languages } from 'lucide-react';
import gsap from 'gsap';
import { useIntroReveal } from './IntroReveal';
import { ensureGsapPlugins, prefersReducedMotion } from '../utils/gsapSetup';
import { useSiteData } from '../context/SiteDataContext';

const DEFAULT_HERO_TE = 'మీకు Land కావాలా? మీ ఆశలకు సరైన స్థలం ఇక్కడే!';

export function HeroShowcase() {
  const { settings } = useSiteData();
  const { heroReadyToAnimate } = useIntroReveal();
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const bgParallaxRef = useRef<HTMLDivElement | null>(null);
  const headlineRef = useRef<HTMLHeadingElement | null>(null);
  const shouldAnimateOnRevealRef = useRef(!heroReadyToAnimate);
  const hasMountedLangRef = useRef(false);

  const [headlineLang, setHeadlineLang] = useState<'te' | 'en'>('te');

  const homeCms = settings?.home;
  const heroLocation = homeCms?.heroLocationLabel || 'Visakhapatnam, Andhra Pradesh';
  const heroHeadlineTe = homeCms?.heroHeadlineTe || DEFAULT_HERO_TE;
  const heroHeadlineEn =
    homeCms?.heroHeadlineEn || 'Looking for Land? Here is the right place for your dreams!';
  const heroSupporting =
    homeCms?.heroSupportingText ||
    'Discover thoughtfully planned plots and residential layouts in Visakhapatnam. Find the right space for your future with Grace SRK Builders & Developers.';
  const heroBgImage = homeCms?.heroBgImage || '/assets/hero-coastal-valley.png';
  const primaryCtaLabel = homeCms?.heroPrimaryCtaLabel || 'Explore Properties';
  const primaryCtaLink = homeCms?.heroPrimaryCtaLink || '/properties';
  const secondaryCtaLabel = homeCms?.heroSecondaryCtaLabel || 'Schedule a Site Visit';
  const secondaryCtaLink = homeCms?.heroSecondaryCtaLink || '/contact?intent=site-visit';
  const isCustomTeHeadline = heroHeadlineTe.trim() !== DEFAULT_HERO_TE;

  useEffect(() => {
    if (!heroReadyToAnimate) {
      shouldAnimateOnRevealRef.current = true;
    }
  }, [heroReadyToAnimate]);

  // Coordinated one-time Hero entrance synced cleanly with IntroReveal + restrained desktop parallax
  useLayoutEffect(() => {
    ensureGsapPlugins();
    const el = heroSectionRef.current;
    if (!el || prefersReducedMotion()) return;

    const mm = gsap.matchMedia();

    const ctx = gsap.context(() => {
      const words = el.querySelectorAll('.hero-slot-word');
      const rule = el.querySelector('.hero-rule-anim');
      const fades = el.querySelectorAll('.hero-fade-up');

      if (shouldAnimateOnRevealRef.current) {
        if (!heroReadyToAnimate) {
          gsap.set(words, { yPercent: 125 });
          gsap.set(rule, { scaleX: 0, transformOrigin: 'left center' });
          gsap.set(fades, { opacity: 0, y: 20 });
        } else {
          const tl = gsap.timeline({
            onComplete: () => {
              shouldAnimateOnRevealRef.current = false;
            },
          });

          tl.to(words, { yPercent: 0, duration: 0.78, stagger: 0.11, ease: 'power3.out' }, 0.08)
            .to(rule, { scaleX: 1, duration: 0.65, ease: 'power2.out' }, 0.28)
            .to(
              fades,
              {
                opacity: 1,
                y: 0,
                duration: 0.65,
                stagger: 0.11,
                ease: 'power3.out',
                clearProps: 'transform',
              },
              0.04
            );
        }
      }

      // Subtle desktop-only scroll parallax on hero background layer
      if (bgParallaxRef.current) {
        mm.add('(min-width: 1024px)', () => {
          gsap.fromTo(
            bgParallaxRef.current,
            { y: 0 },
            {
              y: 34,
              ease: 'none',
              scrollTrigger: {
                trigger: el,
                start: 'top top',
                end: 'bottom top',
                scrub: true,
              },
            }
          );
        });
      }
    }, heroSectionRef);

    return () => {
      mm.revert();
      ctx.revert();
    };
  }, [heroReadyToAnimate]);

  // Subtle transition when toggling headline between Telugu and English
  useEffect(() => {
    if (!hasMountedLangRef.current) {
      hasMountedLangRef.current = true;
      return;
    }
    const el = headlineRef.current;
    if (!el || prefersReducedMotion()) return;
    gsap.fromTo(
      el,
      { opacity: 0.25, y: 6 },
      { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out', clearProps: 'transform' }
    );
  }, [headlineLang]);

  const scrollToIntro = () => {
    const target = document.getElementById('brand-intro');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section
      ref={heroSectionRef}
      className="border-b border-[#E2E8EF] relative overflow-hidden bg-[#F7F9FB] min-h-[580px] lg:min-h-[82vh] flex flex-col justify-between"
    >
      {/* Dedicated Full-Width Background Layer with Gentle Reveal & Slow Ambient Zoom */}
      <div
        ref={bgParallaxRef}
        aria-hidden="true"
        className="absolute inset-0 z-0 pointer-events-none"
      >
        <div
          className="hero-section hero-bg-animate w-full h-full"
          style={
            heroBgImage !== '/assets/hero-coastal-valley.png'
              ? {
                  backgroundImage: `linear-gradient(105deg, rgba(255, 255, 255, 0.90) 0%, rgba(255, 255, 255, 0.80) 44%, rgba(255, 255, 255, 0.22) 100%), url('${heroBgImage}')`,
                }
              : undefined
          }
        />
      </div>

      <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-8 sm:pt-20 sm:pb-12 lg:pt-24 lg:pb-14 flex-1 flex items-center">
        {/* Left Editorial Content over Full-Width Coastal Valley Background */}
        <div className="max-w-2xl space-y-6">
          <div className="hero-fade-up inline-flex items-center gap-2.5 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
            <span className="w-2 h-2 rounded-full bg-[#20B7D5]" aria-hidden="true" />
            <span>{heroLocation}</span>
          </div>

          <div className="space-y-3">
            <h1
              ref={headlineRef}
              aria-label={headlineLang === 'te' ? heroHeadlineTe : heroHeadlineEn}
              className="text-[32px] sm:text-[42px] lg:text-[48px] xl:text-[52px] font-bold text-[#1C2733] leading-[1.34] sm:leading-[1.24] tracking-[-0.015em]"
            >
              {headlineLang === 'te' ? (
                isCustomTeHeadline ? (
                  <span className="hero-slot-word inline-block font-telugu font-bold">
                    {heroHeadlineTe}
                  </span>
                ) : (
                  <>
                    <span className="block overflow-hidden py-2 -my-2">
                      <span className="hero-slot-word inline-block">
                        <span lang="te" className="font-telugu font-bold">
                          మీకు
                        </span>{' '}
                        <span
                          lang="en"
                          className="font-heading font-bold text-[#1264A0] text-[1.02em] tracking-[-0.02em]"
                        >
                          Land
                        </span>{' '}
                        <span lang="te" className="font-telugu font-bold">
                          కావాలా?
                        </span>
                      </span>
                    </span>
                    <span className="block overflow-hidden py-2 -my-2 mt-1">
                      <span className="hero-slot-word inline-block">
                        <span lang="te" className="font-telugu font-bold">
                          మీ ఆశలకు సరైన స్థలం ఇక్కడే!
                        </span>
                      </span>
                    </span>
                  </>
                )
              ) : (
                <span className="block py-2 -my-2 font-heading font-bold tracking-[-0.025em]">
                  {heroHeadlineEn}
                </span>
              )}
            </h1>

            {/* Inline Telugu <-> English Headline Toggle */}
            <div className="hero-fade-up">
              <button
                type="button"
                onClick={() => setHeadlineLang((prev) => (prev === 'te' ? 'en' : 'te'))}
                aria-pressed={headlineLang === 'en'}
                className="inline-flex items-center gap-2 px-3 py-1.5 bg-white/90 hover:bg-white border border-[#D4DDE7] hover:border-[#1264A0] text-[12px] font-medium text-[#164B78] rounded-[2px] transition-colors cursor-pointer"
              >
                <Languages className="w-3.5 h-3.5 text-[#1264A0]" />
                <span>
                  {headlineLang === 'te' ? 'Translate to English' : 'Translate to Telugu'}
                </span>
              </button>
            </div>
          </div>

          {/* Signature animated cyan + lime underline */}
          <div className="brand-rule-pair hero-rule-anim w-28" aria-hidden="true">
            <span />
            <span />
          </div>

          <p className="hero-fade-up font-sans text-[16px] sm:text-[17px] leading-[1.7] text-[#1C2733] max-w-xl">
            {heroSupporting}
          </p>

          <div className="hero-fade-up flex flex-wrap items-center gap-3.5 pt-2">
            <Link
              to={primaryCtaLink}
              className="group inline-flex items-center gap-2 px-6 py-3.5 bg-[#1264A0] hover:bg-[#164B78] active:scale-[0.98] text-white text-[14px] font-semibold rounded-[2px] transition-all duration-200 shadow-sm"
            >
              <span>{primaryCtaLabel}</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <Link
              to={secondaryCtaLink}
              className="group inline-flex items-center gap-2 px-5 py-3.5 bg-white/90 hover:bg-white border border-[#1264A0] text-[#1264A0] active:scale-[0.98] text-[14px] font-semibold rounded-[2px] transition-all duration-200"
            >
              <Calendar className="w-4 h-4 transition-transform duration-200 group-hover:-translate-y-0.5" />
              <span>{secondaryCtaLabel}</span>
            </Link>
          </div>

          <div className="hero-fade-up pt-5 border-t border-[#1C2733]/15 grid grid-cols-2 gap-6 text-[13px] max-w-lg">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#164B78]">
                Primary Focus
              </p>
              <p className="text-[#1C2733] font-semibold mt-1">
                Residential Plots &amp; Planned Layouts
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#164B78]">
                Region
              </p>
              <p className="text-[#1C2733] font-semibold mt-1">
                Visakhapatnam &amp; Growth Corridors
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Scroll-Down Cue beneath Hero */}
      <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-8 sm:pb-6 flex justify-center">
        <button
          type="button"
          onClick={scrollToIntro}
          className="group inline-flex items-center gap-2.5 px-4 py-1.5 bg-white/80 hover:bg-white border border-[#E2E8EF] text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1C2733] hover:text-[#1264A0] rounded-[2px] transition-colors cursor-pointer"
        >
          <span>Scroll to Explore</span>
          <ArrowDown className="w-3.5 h-3.5 text-[#1264A0] transition-transform duration-300 group-hover:translate-y-1" />
        </button>
      </div>
    </section>
  );
}
