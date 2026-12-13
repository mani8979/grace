import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowRight, CheckCircle2 } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/all';
import { ensureGsapPlugins, prefersReducedMotion } from '../utils/gsapSetup';

interface ProcessStage {
  step: string;
  shortTitle: string;
  title: string;
  description: string;
  deliverables: string[];
  image: string;
  imageCaption: string;
}

const STAGES: ProcessStage[] = [
  {
    step: '01',
    shortTitle: 'Land Identification',
    title: '01 — Land Identification',
    description:
      'Evaluating contiguous land parcels along Visakhapatnam’s expanding residential corridors with attention to road connectivity, surroundings, and terrain.',
    deliverables: [
      'Regional corridor growth & access review',
      'Preliminary boundary & parcel continuity check',
      'Surrounding civic infrastructure mapping',
    ],
    image: '/images/vizag-corridor-aerial.jpg',
    imageCaption: 'Illustrative Visual · Corridor evaluation near Visakhapatnam coastal hills',
  },
  {
    step: '02',
    shortTitle: 'Planning & Feasibility',
    title: '02 — Planning and Feasibility',
    description:
      'Conducting title diligence, total-station topographical contour surveying, and statutory guideline alignment prior to layout design.',
    deliverables: [
      'Precision ground level & contour surveying',
      'Document & boundary verification review',
      'Statutory land-use feasibility checks',
    ],
    image: '/images/land-surveying.jpg',
    imageCaption: 'Verified Reference Photograph · Total station field surveying (CC BY 4.0)',
  },
  {
    step: '03',
    shortTitle: 'Layout Planning',
    title: '03 — Layout Planning',
    description:
      'Structuring internal road networks, practical residential plot proportions, setback zones, and landscaped open-space reservations.',
    deliverables: [
      'Internal street width & intersection hierarchy',
      'Balanced plot dimension & orientation grid',
      'Park & civic open-space allocation',
    ],
    image: '/images/hero-plotted-layout.jpg',
    imageCaption: 'Illustrative Visual · Organized plotted layout & central community park',
  },
  {
    step: '04',
    shortTitle: 'Infrastructure Dev.',
    title: '04 — Infrastructure Development',
    description:
      'Translating layout drawings onto the site through sub-base grading, kerbstone setting, internal avenue construction, and corner demarcation.',
    deliverables: [
      'Compacted road formation & kerbstones',
      'Plot corner marker stone installation',
      'Drainage & utility corridor execution',
    ],
    image: '/images/site-progress-earthworks.jpg',
    imageCaption: 'Illustrative Visual · Road sub-base earthworks, kerbs, and boundary pegs',
  },
  {
    step: '05',
    shortTitle: 'Project Presentation',
    title: '05 — Project Presentation',
    description:
      'Publishing verified layout details, exact plot measurements, approved reference numbers where issued, and transparent pricing structures.',
    deliverables: [
      'Verified plot dimensions & master plan dossier',
      'Clear regulatory approval disclosure',
      'Transparent pricing & availability updates',
    ],
    image: '/images/layout-internal-avenue.jpg',
    imageCaption: 'Illustrative Visual · Completed internal concrete avenue & boundary stones',
  },
  {
    step: '06',
    shortTitle: 'Customer Site Visits',
    title: '06 — Customer Site Visits',
    description:
      'Hosting guided physical site inspections so buyers can walk the layout avenues, verify plot boundaries directly, and review paperwork calmly.',
    deliverables: [
      'Scheduled on-site layout walkthroughs',
      'Physical plot boundary verification on ground',
      'Direct documentation & enquiry support',
    ],
    image: '/images/layout-entrance-portal.jpg',
    imageCaption: 'Illustrative Visual · Architectural entrance portal welcoming site visitors',
  },
];

export function ProcessTimeline() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [mobileReachedIdx, setMobileReachedIdx] = useState(0);

  const sectionRef = useRef<HTMLElement | null>(null);
  const desktopLineRef = useRef<HTMLDivElement | null>(null);
  const desktopStRef = useRef<ScrollTrigger | null>(null);

  const mobileListRef = useRef<HTMLDivElement | null>(null);
  const mobileLineRef = useRef<HTMLDivElement | null>(null);
  const mobileCardRefs = useRef<(HTMLDivElement | null)[]>([]);

  useLayoutEffect(() => {
    ensureGsapPlugins();
    const sectionEl = sectionRef.current;
    if (!sectionEl || prefersReducedMotion()) return;

    const mm = gsap.matchMedia();

    const ctx = gsap.context(() => {
      // Desktop (>= 1024px): Pin below sticky 66px navbar; scrub Cyan progress line 0 -> 1 across all 6 stages
      mm.add('(min-width: 1024px)', () => {
        const lineEl = desktopLineRef.current;
        if (!lineEl) return;

        gsap.set(lineEl, { scaleX: 0, transformOrigin: 'left center' });

        const st = ScrollTrigger.create({
          trigger: sectionEl,
          start: 'top 66px',
          end: '+=1800',
          pin: true,
          scrub: 0.4,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            gsap.set(lineEl, { scaleX: self.progress });
            const nextIdx = Math.min(
              STAGES.length - 1,
              Math.floor(self.progress * (STAGES.length - 1) + 0.05)
            );
            setActiveIdx((prev) => (prev === nextIdx ? prev : nextIdx));
          },
        });
        desktopStRef.current = st;

        return () => {
          desktopStRef.current = null;
          st.kill();
        };
      });

      // Mobile & Tablet (< 1024px): Natural vertical scroll fills the vertical Cyan line down through each stage
      mm.add('(max-width: 1023px)', () => {
        const mList = mobileListRef.current;
        const mLine = mobileLineRef.current;
        if (!mList || !mLine) return;

        gsap.set(mLine, { scaleY: 0, transformOrigin: 'top center' });

        const st = ScrollTrigger.create({
          trigger: mList,
          start: 'top 62%',
          end: 'bottom 68%',
          scrub: 0.35,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            gsap.set(mLine, { scaleY: self.progress });
            const reached = Math.min(
              STAGES.length - 1,
              Math.floor(self.progress * STAGES.length)
            );
            setMobileReachedIdx((prev) => (prev === reached ? prev : reached));
          },
        });

        return () => st.kill();
      });
    }, sectionRef);

    return () => {
      mm.revert();
      ctx.revert();
    };
  }, []);

  const handleDesktopSelect = (idx: number) => {
    setActiveIdx(idx);
    const st = desktopStRef.current;
    if (st && typeof window !== 'undefined') {
      const progressTarget = idx / (STAGES.length - 1);
      const targetY = st.start + progressTarget * (st.end - st.start);
      const startY = window.scrollY;
      const proxy = { y: startY };
      gsap.to(proxy, {
        y: targetY,
        duration: Math.abs(targetY - startY) > 1800 ? 0.65 : 0.42,
        ease: 'power2.inOut',
        onUpdate: () => window.scrollTo({ top: proxy.y, behavior: 'instant' as ScrollBehavior }),
      });
    } else if (desktopLineRef.current) {
      gsap.to(desktopLineRef.current, {
        scaleX: idx / (STAGES.length - 1),
        duration: 0.4,
        ease: 'power2.out',
      });
    }
  };

  const handleMobileJump = (idx: number) => {
    setMobileReachedIdx(idx);
    const targetCard = mobileCardRefs.current[idx];
    if (targetCard) {
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const current = STAGES[activeIdx];

  return (
    <section
      ref={sectionRef}
      className="process-timeline-section bg-white border-b border-[#E2E8EF] py-12 sm:py-16 lg:py-5 lg:h-[calc(100vh-66px)] flex flex-col justify-center overflow-hidden"
    >
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 space-y-8 lg:space-y-4">
        {/* Compact Header designed so entire pinned layout fits cleanly in 720p/768p laptops */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 lg:gap-6">
          <div>
            <div className="flex items-center gap-3">
              <span className="w-6 h-[2px] bg-[#20B7D5]" aria-hidden="true" />
              <p className="text-[11px] sm:text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                Development Process
              </p>
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl lg:text-[34px] xl:text-[36px] font-bold tracking-[-0.02em] text-[#1C2733] leading-[1.16] mt-1.5">
              From Land to Thoughtfully Planned Spaces.
            </h2>
            <p className="mt-1.5 text-[14px] sm:text-[15px] text-[#55565A]">
              Scroll to progress automatically across every stage—or select any step directly to
              inspect its scope.
            </p>
          </div>

          <Link
            to="/land-development"
            className="group inline-flex items-center gap-2 text-[13px] sm:text-[14px] font-semibold text-[#1264A0] hover:text-[#164B78] shrink-0"
          >
            <span>Full Engineering Standards</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* DESKTOP (>= 1024px): Scroll-Scrubbed Horizontal Timeline + Unclipped Detail Card */}
        <div className="hidden lg:block space-y-4">
          <div className="relative pt-1">
            {/* Base & Scroll-Driven Cyan Connecting Progress Line */}
            <div
              className="absolute top-[22px] left-[8.33%] right-[8.33%] h-[2px] bg-[#E2E8EF]"
              aria-hidden="true"
            />
            <div
              ref={desktopLineRef}
              className="process-desktop-line absolute top-[22px] left-[8.33%] w-[83.34%] h-[2px] bg-[#20B7D5]"
              aria-hidden="true"
            />

            <div className="grid grid-cols-6 gap-4 relative z-10">
              {STAGES.map((stage, idx) => {
                const isSelected = idx === activeIdx;
                const isCompleted = idx <= activeIdx;
                return (
                  <button
                    key={stage.step}
                    type="button"
                    onClick={() => handleDesktopSelect(idx)}
                    aria-current={isSelected ? 'step' : undefined}
                    className="group flex flex-col items-center text-center focus-visible:outline-2 cursor-pointer"
                  >
                    <span
                      className={`w-9 h-9 flex items-center justify-center text-[12px] font-semibold border transition-colors duration-200 ${
                        isSelected
                          ? 'bg-[#1264A0] text-white border-[#1264A0] shadow-sm'
                          : isCompleted
                            ? 'bg-[#F7F9FB] text-[#1264A0] border-[#20B7D5]'
                            : 'bg-white text-[#55565A] border-[#D4DDE7] group-hover:border-[#1264A0]'
                      }`}
                    >
                      {stage.step}
                    </span>
                    <span
                      className={`mt-1.5 text-[12px] font-semibold transition-colors ${
                        isSelected
                          ? 'text-[#1264A0]'
                          : isCompleted
                            ? 'text-[#1C2733]'
                            : 'text-[#55565A] group-hover:text-[#1C2733]'
                      }`}
                    >
                      {stage.shortTitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Stage Detail Showcase */}
          <div className="bg-[#F7F9FB] border border-[#E2E8EF] p-5 xl:p-7">
            <div className="grid grid-cols-12 gap-6 xl:gap-8 items-center">
              <div className="col-span-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 bg-[#1264A0] text-white text-[11px] font-semibold uppercase tracking-[0.12em]">
                    Stage {current.step} of 06
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleDesktopSelect((activeIdx - 1 + STAGES.length) % STAGES.length)
                      }
                      aria-label="Previous process step"
                      className="p-1.5 bg-white hover:bg-[#1264A0] text-[#1C2733] hover:text-white border border-[#E2E8EF] rounded-[2px] transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDesktopSelect((activeIdx + 1) % STAGES.length)}
                      aria-label="Next process step"
                      className="p-1.5 bg-white hover:bg-[#1264A0] text-[#1C2733] hover:text-white border border-[#E2E8EF] rounded-[2px] transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <h3 className="font-heading text-xl sm:text-2xl xl:text-[26px] font-bold tracking-[-0.015em] text-[#1C2733] leading-snug">
                  {current.title}
                </h3>

                <p className="text-[13.5px] xl:text-[14.5px] leading-relaxed text-[#55565A]">
                  {current.description}
                </p>

                <ul className="space-y-1.5 pt-2 border-t border-[#E2E8EF]">
                  {current.deliverables.map((d) => (
                    <li key={d} className="flex items-start gap-2 text-[13px] text-[#1C2733]">
                      <CheckCircle2 className="w-4 h-4 text-[#1264A0] shrink-0 mt-0.5" />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>

                <p className="text-[11px] text-[#55565A]/80 pt-0.5">
                  * Illustrative land-development workflow adapted to confirmed project parameters.
                </p>
              </div>

              <div className="col-span-7">
                <figure className="border border-[#E2E8EF] bg-white">
                  <div className="w-full h-[230px] xl:h-[300px] overflow-hidden relative">
                    <img
                      key={current.image}
                      src={current.image}
                      alt={current.title}
                      className="w-full h-full object-cover transition-opacity duration-500"
                    />
                  </div>
                  <figcaption className="px-4 py-2 text-[12px] text-[#55565A] border-t border-[#E2E8EF]">
                    {current.imageCaption}
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>
        </div>

        {/* MOBILE & TABLET (< 1024px): Vertical Auto-Filling Timeline with Inline Details Beneath Each Stage */}
        <div ref={mobileListRef} className="lg:hidden relative pl-7 space-y-6">
          <div
            className="absolute left-[9px] top-4 bottom-4 w-[2px] bg-[#E2E8EF]"
            aria-hidden="true"
          />
          <div
            ref={mobileLineRef}
            className="process-mobile-line absolute left-[9px] top-4 bottom-4 w-[2px] bg-[#20B7D5]"
            aria-hidden="true"
          />

          {STAGES.map((stage, idx) => {
            const isReached = idx <= mobileReachedIdx;
            const isCurrent = idx === mobileReachedIdx;

            return (
              <div
                key={stage.step}
                ref={(el) => {
                  mobileCardRefs.current[idx] = el;
                }}
                className={`relative border rounded-[2px] transition-all duration-300 ${
                  isCurrent
                    ? 'bg-[#F7F9FB] border-[#1264A0] shadow-xs'
                    : isReached
                      ? 'bg-white border-[#20B7D5]/60'
                      : 'bg-white border-[#E2E8EF]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleMobileJump(idx)}
                  aria-label={`Jump to ${stage.title}`}
                  className={`absolute -left-[29px] top-5 w-4 h-4 border-2 transition-colors duration-300 cursor-pointer ${
                    isCurrent
                      ? 'bg-[#1264A0] border-[#20B7D5] scale-110'
                      : isReached
                        ? 'bg-[#20B7D5] border-[#1264A0]'
                        : 'bg-white border-[#CBD6E2]'
                  }`}
                />

                <button
                  type="button"
                  onClick={() => handleMobileJump(idx)}
                  className="w-full text-left px-4 pt-4 pb-3 border-b border-[#E2E8EF] flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                      STAGE {stage.step}
                    </span>
                    <h3 className="font-heading text-xl font-semibold text-[#1C2733] mt-0.5">
                      {stage.shortTitle}
                    </h3>
                  </div>
                  <span
                    className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] ${
                      isReached
                        ? 'bg-[#1264A0] text-white'
                        : 'bg-[#F7F9FB] text-[#55565A] border border-[#E2E8EF]'
                    }`}
                  >
                    {stage.step} / 06
                  </span>
                </button>

                <div className="p-4 space-y-4">
                  <p className="text-[14px] leading-relaxed text-[#55565A]">{stage.description}</p>

                  <ul className="space-y-2 pt-2 border-t border-[#E2E8EF]/80">
                    {stage.deliverables.map((d) => (
                      <li key={d} className="flex items-start gap-2 text-[13px] text-[#1C2733]">
                        <CheckCircle2 className="w-4 h-4 text-[#1264A0] shrink-0 mt-0.5" />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>

                  <figure className="border border-[#E2E8EF] bg-white">
                    <div className="aspect-[16/10] overflow-hidden">
                      <img
                        src={stage.image}
                        alt={stage.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <figcaption className="px-3 py-2 text-[11px] text-[#55565A] border-t border-[#E2E8EF]">
                      {stage.imageCaption}
                    </figcaption>
                  </figure>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
