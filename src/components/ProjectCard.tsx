import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Layers, MapPin } from 'lucide-react';
import { PropertyProject } from '../data/projects';
import { useInView } from '../utils/useInView';
import { ResponsivePicture } from './ResponsivePicture';
import {
  formatPropertyLocation,
  formatPropertyMainLocation,
  formatPropertyTitle,
} from '../utils/propertyDisplay';

interface ProjectCardProps {
  project: PropertyProject;
  revealDelay?: number;
  onExploreLayout?: (project: PropertyProject) => void;
}

const statusStyles: Record<PropertyProject['status'], string> = {
  Ongoing: 'bg-[#1264A0] text-white',
  Upcoming: 'bg-[#164B78] text-white',
  Completed: 'bg-[#F7F9FB] text-[#164B78] border border-[#1264A0]/30',
  'Sold Out': 'bg-[#55565A] text-white',
};

export function ProjectCard({
  project,
  revealDelay = 0,
  onExploreLayout,
}: ProjectCardProps) {
  const { ref, inView } = useInView<HTMLElement>();
  const displayLocation = formatPropertyLocation(project);
  const displayMainLocation = formatPropertyMainLocation(project);
  const displayTitle = formatPropertyTitle(project);

  return (
    <article
      ref={ref}
      style={{ transitionDelay: `${revealDelay}ms` }}
      className={`reveal-base ${inView ? 'is-visible' : ''} overflow-hidden rounded-2xl bg-white border border-[#E2E8EF] hover:border-[#1264A0]/55 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(22,75,120,0.08)] transition-all duration-300 flex flex-col h-full group`}
    >
      {/* 1. Project Image (gentle enter scale + subtle hover zoom) */}
      <Link
        to={`/properties/${project.slug}`}
        className="block relative aspect-[16/9] overflow-hidden bg-[#E8EEF5] shrink-0"
      >
        <ResponsivePicture
          src={project.heroImage}
          alt=""
          aria-hidden="true"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
          loading="lazy"
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-md"
        />
        <ResponsivePicture
          src={project.heroImage}
          alt={project.title}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
          loading="lazy"
          className={`relative z-10 w-full h-full object-contain transition-transform duration-700 ease-out group-hover:scale-[1.03] ${
            inView ? 'scale-100' : 'scale-[1.03]'
          }`}
        />
        <span
          className={`absolute top-3 left-3 z-20 px-3 py-1 rounded-full font-sans text-[11px] font-semibold uppercase tracking-[0.1em] ${statusStyles[project.status]}`}
        >
          {project.status}
        </span>
      </Link>

      {/* Card Body — strict vertical flex column for identical baseline alignment */}
      <div className="flex-1 flex flex-col p-6">
        {/* 2. Category Label & Verification Status */}
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E2E8EF] min-h-[28px]">
          <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.1em] text-[#1264A0] truncate">
            {project.category}
          </span>
          <span className="font-sans text-[11px] font-semibold text-[#55565A] shrink-0">
            {project.approvalDetails.verificationStatus}
          </span>
        </div>

        {/* 3. Main Location Highlighted First, Then Land, Then Full Location in small */}
        <div className="mt-4 space-y-2">
          <h3 className="flex items-center gap-1.5 font-heading font-semibold text-[20px] sm:text-[21px] leading-[1.25] tracking-[-0.015em] text-[#173B70]">
            <MapPin className="w-4 h-4 text-[#1264A0] shrink-0" />
            <Link
              to={`/properties/${project.slug}`}
              className="truncate hover:text-[#1264A0] transition-colors"
            >
              {displayMainLocation}
            </Link>
          </h3>
          <div>
            <Link
              to={`/properties/${project.slug}`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[#176BA0]/20 border-l-[3px] border-l-[#20B7D5] bg-[#F4F9FD] px-3 py-1 font-heading text-[14px] font-bold text-[#1C2733] hover:bg-[#EAF4FD] transition-colors"
            >
              <Layers className="w-3.5 h-3.5 text-[#1264A0] shrink-0" />
              <span className="truncate">{displayTitle}</span>
            </Link>
          </div>
          {displayLocation &&
            displayLocation.toLowerCase() !== displayMainLocation.toLowerCase() && (
              <p className="flex items-center gap-1.5 font-sans text-[12px] text-[#55565A]">
                <MapPin className="w-3.5 h-3.5 text-[#176BA0] shrink-0" />
                <span className="truncate">{displayLocation}</span>
              </p>
            )}
        </div>

        {/* 4. Project Description */}
        <p className="font-sans font-normal text-[14px] leading-[1.65] text-[#55565A] mt-3 flex-1 sm:min-h-[84px]">
          {project.shortIntro}
        </p>

        {/* 5. Consistent Metadata Ledger */}
        <dl className="mt-5 border-t border-[#E2E8EF] divide-y divide-[#F0F4F8] font-sans font-normal text-[13px] leading-[1.45]">
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-[#55565A] shrink-0">Land Name</dt>
            <dd className="text-[#1C2733] font-medium text-right truncate">{displayTitle}</dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-[#55565A] shrink-0">Location</dt>
            <dd className="text-[#1C2733] font-medium text-right truncate">{displayLocation}</dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-[#55565A] shrink-0">Plot Dimensions</dt>
            <dd className="text-[#55565A] text-right truncate">
              {project.plotDimensionsSummary}
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-[#55565A] shrink-0">Approval Details</dt>
            <dd className="text-[#55565A] text-right truncate">
              {project.approvalDetails.approvalNumber || 'Details Coming Soon'}
            </dd>
          </div>
        </dl>

        {/* 6 & 7. Interactive Layout + View Project + Enquire Now */}
        <div className="mt-auto pt-5 space-y-2.5">
          {onExploreLayout && (
            <button
              type="button"
              onClick={() => onExploreLayout(project)}
              className="w-full min-h-[44px] md:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F7F9FB] hover:bg-[#EBF3FA] border border-[#20B7D5]/60 hover:border-[#1264A0] text-[#164B78] font-sans text-[13px] font-semibold rounded-xl transition-all cursor-pointer"
            >
              <Compass className="w-4 h-4 text-[#1264A0]" />
              <span>Explore Interactive Layout</span>
            </button>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Link
              to={`/properties/${project.slug}`}
              className="group/btn min-h-[44px] md:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#1264A0] hover:bg-[#164B78] active:scale-[0.98] text-white font-sans text-[13px] font-semibold rounded-xl transition-all whitespace-nowrap"
            >
              <span>View Project</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/btn:translate-x-1" />
            </Link>
            <Link
              to={`/contact?project=${project.slug}&intent=enquiry`}
              className="min-h-[44px] md:min-h-0 inline-flex items-center justify-center px-4 py-2.5 border border-[#1264A0] text-[#1264A0] hover:bg-[#F7F9FB] active:scale-[0.98] font-sans text-[13px] font-semibold rounded-xl transition-all whitespace-nowrap"
            >
              Enquire Now
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
