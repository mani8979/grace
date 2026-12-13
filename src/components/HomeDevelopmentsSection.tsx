import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Info, AlertCircle, RotateCcw } from 'lucide-react';
import gsap from 'gsap';
import { SectionHeading } from './SectionHeading';
import { ProjectCard } from './ProjectCard';
import { ensureGsapPlugins, prefersReducedMotion } from '../utils/gsapSetup';
import { useSiteData } from '../context/SiteDataContext';

type HomeFilterKey = 'All Projects' | 'Residential Plots' | 'Ongoing' | 'Upcoming' | 'Completed';

const HOME_FILTERS: { key: HomeFilterKey; label: string }[] = [
  { key: 'All Projects', label: 'All Projects' },
  { key: 'Residential Plots', label: 'Residential Plots' },
  { key: 'Ongoing', label: 'Ongoing Projects' },
  { key: 'Upcoming', label: 'Upcoming Projects' },
  { key: 'Completed', label: 'Completed Projects' },
];

export function HomeDevelopmentsSection() {
  const { properties, loading, error, refreshSiteData } = useSiteData();
  const [activeFilter, setActiveFilter] = useState<HomeFilterKey>('All Projects');
  const gridRef = useRef<HTMLDivElement | null>(null);

  const visibleProjects = useMemo(() => {
    const featuredOrAll = properties.filter((p) => p.featured);
    const pool = featuredOrAll.length > 0 ? featuredOrAll : properties;
    return pool.filter((p) => {
      if (activeFilter === 'All Projects') return true;
      if (activeFilter === 'Residential Plots') {
        return (
          p.category === 'Residential Plots' ||
          p.category === 'Gated Plotted Layout' ||
          p.category === 'Gated Plotted Layouts'
        );
      }
      return p.status === activeFilter;
    });
  }, [properties, activeFilter]);

  useEffect(() => {
    ensureGsapPlugins();
    const el = gridRef.current;
    if (!el || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const cards = el.children;
      if (!cards.length) return;
      gsap.fromTo(
        cards,
        { opacity: 0, y: 18 },
        {
          opacity: 1,
          y: 0,
          duration: 0.5,
          stagger: 0.08,
          ease: 'power2.out',
          clearProps: 'transform',
        }
      );
    }, gridRef);

    return () => ctx.revert();
  }, [activeFilter]);

  return (
    <section className="bg-white border-b border-[#E2E8EF] py-16 sm:py-20 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <SectionHeading
          eyebrow="Featured Developments"
          title="Explore Our Developments."
          subtitle="Discover thoughtfully planned plotted developments across Visakhapatnam."
          action={
            <Link
              to="/properties"
              className="group inline-flex items-center gap-2 px-5 py-2.5 border border-[#1264A0] text-[#1264A0] hover:bg-[#1264A0] hover:text-white active:scale-[0.98] text-[13px] font-semibold rounded-[2px] transition-all"
            >
              <span>View All Properties</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          }
        />

        {/* Interactive Filter Tabs + Sample Concept Notice */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-y border-[#E2E8EF] py-4">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter home property developments">
            {HOME_FILTERS.map((f) => {
              const isActive = f.key === activeFilter;
              return (
                <button
                  key={f.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveFilter(f.key)}
                  className={`px-4 py-2 text-[13px] font-semibold border rounded-[2px] transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-[#1264A0] text-white border-[#1264A0]'
                      : 'bg-[#F7F9FB] text-[#55565A] border-[#E2E8EF] hover:border-[#1264A0] hover:text-[#1264A0]'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {visibleProjects.some((p) => p.isSampleConcept) && (
            <div className="inline-flex items-center gap-2 text-[12px] text-[#55565A]">
              <Info className="w-4 h-4 text-[#1264A0] shrink-0" />
              <span>
                Sample development concepts shown until confirmed project records are published.
              </span>
            </div>
          )}
        </div>

        {/* Equal-Height CSS Grid of Unified Property Cards */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {[0, 1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="h-[540px] bg-[#F7F9FB] border border-[#E2E8EF] animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div className="border border-red-200 bg-red-50 p-6 flex flex-wrap items-center justify-between gap-4 text-[14px] text-red-800">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>Unable to load featured developments right now: {error}</span>
            </div>
            <button
              type="button"
              onClick={refreshSiteData}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-red-300 text-red-900 font-semibold text-[13px] rounded-[2px] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        ) : visibleProjects.length === 0 ? (
          <div className="border border-[#E2E8EF] bg-[#F7F9FB] p-10 text-center space-y-3">
            <p className="font-heading text-xl font-semibold text-[#1C2733]">
              No published properties under this filter
            </p>
            <p className="text-[14px] text-[#55565A]">
              Explore other filters or view our full properties portfolio.
            </p>
          </div>
        ) : (
          <div
            ref={gridRef}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 items-stretch"
          >
            {visibleProjects.map((project, idx) => (
              <ProjectCard key={project.id} project={project} revealDelay={idx * 120} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
