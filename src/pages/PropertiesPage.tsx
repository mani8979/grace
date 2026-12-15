import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, SlidersHorizontal, RotateCcw, Info, ArrowRight, X, AlertCircle } from 'lucide-react';
import gsap from 'gsap';
import {
  projectCategories,
  projectStatuses,
  plotSizeTiers,
  PropertyProject,
} from '../data/projects';
import { useSiteData } from '../context/SiteDataContext';
import { ProjectCard } from '../components/ProjectCard';
import { PublicLayoutExplorerDrawer } from '../components/PublicLayoutExplorerDrawer';
import { ScrollReveal } from '../components/ScrollReveal';
import { CtaBand } from '../components/CtaBand';
import { usePageMeta } from '../utils/usePageMeta';
import { ensureGsapPlugins, prefersReducedMotion } from '../utils/gsapSetup';

export function PropertiesPage() {
  const { properties, loading, error, refreshSiteData } = useSiteData();

  usePageMeta({
    title: 'Properties | Plotted Developments in Visakhapatnam — Grace SRK',
    description:
      'Discover residential plots, planned layouts, and land developments in Visakhapatnam (Vizag) by Grace SRK Builders & Developers. Filter by location, type, plot size, and status.',
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [selectedCorridor, setSelectedCorridor] = useState<string>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedPlotSize, setSelectedPlotSize] = useState<string>('All');
  const [layoutExplorerProject, setLayoutExplorerProject] = useState<PropertyProject | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const projectCorridors = useMemo(
    () => Array.from(new Set(properties.map((p) => p.corridorFilter).filter(Boolean))),
    [properties]
  );

  const filteredProjects = useMemo(() => {
    return properties.filter((project) => {
      if (selectedStatus !== 'All' && project.status !== selectedStatus) return false;
      if (selectedCorridor !== 'All' && project.corridorFilter !== selectedCorridor) return false;
      if (selectedCategory !== 'All' && project.category !== selectedCategory) return false;
      if (selectedPlotSize !== 'All' && project.plotSizeTier !== selectedPlotSize) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${project.title} ${project.location} ${project.corridorFilter} ${project.category} ${project.shortIntro}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [properties, searchQuery, selectedStatus, selectedCorridor, selectedCategory, selectedPlotSize]);

  useEffect(() => {
    ensureGsapPlugins();
    const el = gridRef.current;
    if (!el || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      const cards = el.children;
      if (!cards.length) return;
      gsap.fromTo(
        cards,
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.45, stagger: 0.06, ease: 'power2.out', clearProps: 'transform' }
      );
    }, gridRef);
    return () => ctx.revert();
  }, [filteredProjects]);

  const activeChips: { label: string; clear: () => void }[] = [
    selectedCorridor !== 'All' && {
      label: `Location: ${selectedCorridor}`,
      clear: () => setSelectedCorridor('All'),
    },
    selectedCategory !== 'All' && {
      label: `Type: ${selectedCategory}`,
      clear: () => setSelectedCategory('All'),
    },
    selectedPlotSize !== 'All' && {
      label: `Plot Size: ${selectedPlotSize}`,
      clear: () => setSelectedPlotSize('All'),
    },
    selectedStatus !== 'All' && {
      label: `Status: ${selectedStatus}`,
      clear: () => setSelectedStatus('All'),
    },
    searchQuery.trim() !== '' && {
      label: `Search: "${searchQuery.trim()}"`,
      clear: () => setSearchQuery(''),
    },
  ].filter(Boolean) as { label: string; clear: () => void }[];

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedStatus('All');
    setSelectedCorridor('All');
    setSelectedCategory('All');
    setSelectedPlotSize('All');
  };

  const selectStyle =
    'w-full px-3.5 py-2.5 bg-white border border-[#D4DDE7] text-[13px] text-[#1C2733] rounded-xl focus:outline-none focus:border-[#1264A0] transition-colors';

  return (
    <div>
      {/* Page Hero Header */}
      <section className="bg-[#F7F9FB] border-b border-[#E2E8EF] py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
            <span className="w-6 h-[2px] bg-[#20B7D5]" aria-hidden="true" />
            <span>Visakhapatnam Portfolio</span>
            <span aria-hidden="true">·</span>
            <span>Plots &amp; Planned Layouts</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8">
              <h1 className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.025em] text-[#1C2733] leading-[1.14]">
                Land &amp; Plotted Properties
              </h1>
              <p className="mt-4 text-[16px] leading-relaxed text-[#55565A] max-w-2xl">
                Explore residential plots, planned layouts, and upcoming land developments across
                Visakhapatnam growth corridors. Every project page houses layout specifications,
                plot availability schemas, and approval verification status.
              </p>
            </div>
            <div className="lg:col-span-4 flex lg:justify-end gap-3">
              <Link
                to="/land-development"
                className="group inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#D4DDE7] hover:border-[#1264A0] text-[#1C2733] text-[13px] font-semibold rounded-xl transition-colors"
              >
                <span>Development Standards</span>
                <ArrowRight className="w-4 h-4 text-[#1264A0] transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          {properties.some((p) => p.isSampleConcept) && (
            <div className="rounded-2xl bg-white border border-[#E2E8EF] border-l-4 border-l-[#20B7D5] p-4 flex items-start gap-3 text-[13px] text-[#55565A]">
              <Info className="w-4 h-4 text-[#1264A0] shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-[#1C2733]">Portfolio Notice: </span>
                Sample development concepts are included below and remain editable via the{' '}
                <strong className="text-[#1C2733]">Grace SRK Admin Dashboard</strong> until
                verified project names, plot dimensions, and statutory approvals are published.
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Filter & Discovery Controls */}
      <section className="bg-white border-b border-[#E2E8EF] py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#1C2733]">
              <SlidersHorizontal className="w-4 h-4 text-[#1264A0]" />
              <span>Filter Properties</span>
              <span className="text-[#55565A] font-normal ml-1">
                ({filteredProjects.length} {filteredProjects.length === 1 ? 'listing' : 'listings'})
              </span>
            </div>

            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1264A0] hover:text-[#164B78] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset All Filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#55565A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search locality or title..."
                aria-label="Search properties"
                className="w-full pl-9 pr-3 py-2.5 bg-white border border-[#D4DDE7] text-[13px] text-[#1C2733] rounded-xl focus:outline-none focus:border-[#1264A0]"
              />
            </div>

            <select
              aria-label="Filter by location corridor"
              value={selectedCorridor}
              onChange={(e) => setSelectedCorridor(e.target.value)}
              className={selectStyle}
            >
              <option value="All">All Visakhapatnam Locations</option>
              {projectCorridors.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by property type"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className={selectStyle}
            >
              <option value="All">All Property Types</option>
              {projectCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by plot size"
              value={selectedPlotSize}
              onChange={(e) => setSelectedPlotSize(e.target.value)}
              className={selectStyle}
            >
              <option value="All">All Plot Sizes</option>
              {plotSizeTiers.map((tier) => (
                <option key={tier} value={tier}>
                  {tier}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by development status"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className={selectStyle}
            >
              <option value="All">All Statuses</option>
              {projectStatuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          {activeChips.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {activeChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={chip.clear}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#F7F9FB] border border-[#1264A0]/30 text-[12px] font-medium text-[#164B78] hover:border-[#1264A0] rounded-full cursor-pointer"
                >
                  <span>{chip.label}</span>
                  <X className="w-3 h-3" />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Filtered Properties Grid */}
      <section className="bg-[#F7F9FB] py-14 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {[0, 1, 2].map((skeleton) => (
                <div
                  key={skeleton}
                  className="h-[540px] rounded-2xl bg-white border border-[#E2E8EF] animate-pulse"
                />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-8 text-center space-y-4">
              <AlertCircle className="w-6 h-6 text-red-700 mx-auto" />
              <p className="font-heading text-xl font-semibold text-red-900">
                Unable to load properties from database
              </p>
              <p className="text-[14px] text-red-800">{error}</p>
              <button
                type="button"
                onClick={refreshSiteData}
                className="px-5 py-2.5 bg-[#1264A0] text-white text-[13px] font-semibold rounded-xl cursor-pointer"
              >
                Retry Connection
              </button>
            </div>
          ) : filteredProjects.length > 0 ? (
            <div
              ref={gridRef}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 items-stretch"
            >
              {filteredProjects.map((project, idx) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  revealDelay={idx * 110}
                  onExploreLayout={(proj) => setLayoutExplorerProject(proj)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-[#E2E8EF] p-12 text-center space-y-4">
              <p className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#1C2733]">
                No properties match your current filters
              </p>
              <p className="text-[14px] text-[#55565A] max-w-md mx-auto">
                Adjust the location corridor, plot size, or development status filters, or contact
                our Visakhapatnam desk for upcoming land availability.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-5 py-2.5 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px] cursor-pointer"
              >
                Show All Properties
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Structured Comparison Summary Table */}
      <section className="bg-white border-t border-[#E2E8EF] py-14 sm:py-16">
        <ScrollReveal>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                Portfolio At A Glance
              </p>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1C2733] mt-1">
                Development Specifications Matrix
              </h2>
            </div>

            <div className="overflow-x-auto border border-[#E2E8EF]">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#F7F9FB] border-b border-[#E2E8EF] text-[#1C2733]">
                    <th className="py-3.5 px-4 font-semibold">Development Entry</th>
                    <th className="py-3.5 px-4 font-semibold">Corridor</th>
                    <th className="py-3.5 px-4 font-semibold">Type</th>
                    <th className="py-3.5 px-4 font-semibold">Plot Dimensions</th>
                    <th className="py-3.5 px-4 font-semibold">Status</th>
                    <th className="py-3.5 px-4 font-semibold">Approvals</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8EF]">
                  {properties.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F7F9FB]/60 transition-colors">
                      <td className="py-3.5 px-4 font-medium text-[#1C2733]">{p.title}</td>
                      <td className="py-3.5 px-4 text-[#55565A]">{p.corridorFilter}</td>
                      <td className="py-3.5 px-4 text-[#55565A]">{p.category}</td>
                      <td className="py-3.5 px-4 text-[#55565A]">{p.plotDimensionsSummary}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 bg-[#F7F9FB] border border-[#E2E8EF] text-[11px] font-semibold text-[#1264A0]">
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-[#55565A]">
                        {p.approvalDetails.verificationStatus}
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setLayoutExplorerProject(p)}
                          className="font-semibold text-[#164B78] hover:text-[#1264A0] hover:underline cursor-pointer"
                        >
                          Explore Layout
                        </button>
                        <Link
                          to={`/properties/${p.slug}`}
                          className="font-semibold text-[#1264A0] hover:underline"
                        >
                          Inspect →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </ScrollReveal>
      </section>

      <CtaBand
        headline="Need Guidance on Visakhapatnam Plot Options?"
        body="Speak directly with Grace SRK to request confirmed layout plans, site coordinates, and upcoming development schedules."
      />

      <PublicLayoutExplorerDrawer
        project={layoutExplorerProject}
        onClose={() => setLayoutExplorerProject(null)}
      />
    </div>
  );
}
