import { useState } from 'react';
import {
  Compass,
  ShieldCheck,
  MapPin,
  FileCheck2,
  Handshake,
  TrendingUp,
  ChevronRight,
} from 'lucide-react';
import { ClipPathHighlight, ScrollReveal } from './ScrollReveal';
import { ResponsivePicture } from './ResponsivePicture';

const FEATURES = [
  {
    code: '01',
    title: 'Thoughtful Planning',
    shortNote: 'Organized internal avenues, usable plot geometry, and balanced open spaces.',
    detail:
      'Every residential layout begins with clear road widths, corner turning radii, and well-proportioned plots rather than maximizing dense parcel counts.',
    icon: Compass,
  },
  {
    code: '02',
    title: 'Quality Development',
    shortNote: 'Disciplined execution across site grading, kerbstones, and demarcation.',
    detail:
      'Consistent attention to field surveying benchmarks, road formation levels, drainage slope considerations, and durable granite corner boundary pillars.',
    icon: ShieldCheck,
  },
  {
    code: '03',
    title: 'Location Consideration',
    shortNote: 'Selecting Visakhapatnam corridors backed by practical connectivity.',
    detail:
      'Each parcel is assessed for approach road links, surrounding neighborhood activity, and long-term residential livability across Vizag growth corridors.',
    icon: MapPin,
  },
  {
    code: '04',
    title: 'Transparent Information',
    shortNote: 'Verified project records and clear dimensions without inflated promises.',
    detail:
      'Statutory approval references, exact plot measurements, and availability records are published clearly and accurately across every project.',
    icon: FileCheck2,
  },
  {
    code: '05',
    title: 'Customer Relationships',
    shortNote: 'Responsive enquiries, guided site inspections, and clear documentation.',
    detail:
      'Direct point-of-contact coordination from initial enquiry through on-site walkthroughs and registration guidance.',
    icon: Handshake,
  },
  {
    code: '06',
    title: 'Long-Term Perspective',
    shortNote: 'Land ownership shaped for enduring family use and generational stability.',
    detail:
      'We approach land development as a considered civic and lifestyle foundation rather than making speculative return projections.',
    icon: TrendingUp,
  },
];

export function WhyChooseSection() {
  const [activeIndex, setActiveIndex] = useState<number>(0);

  return (
    <section className="bg-[#F7F9FB] border-b border-[#E2E8EF] py-16 sm:py-20 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Sticky Editorial Header + Architectural Photography */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-6 h-[2px] bg-[#20B7D5]" aria-hidden="true" />
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                  Why Grace SRK
                </p>
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl lg:text-[36px] font-bold tracking-[-0.02em] text-[#1C2733] leading-[1.16]">
                Why Choose Grace SRK?
              </h2>
              <ClipPathHighlight text="Planned with Discipline" className="mt-1" />
              <p className="text-[15px] sm:text-[16px] leading-relaxed text-[#55565A]">
                Hover or select any principle to inspect how site discipline shapes every plotted
                development we deliver in Visakhapatnam.
              </p>
            </div>

            <ScrollReveal clipImage parallax>
              <figure className="border border-[#E2E8EF] bg-white">
                <div className="aspect-[16/10] overflow-hidden group">
                  <ResponsivePicture
                    src="/images/layout-green-park.jpg"
                    alt="Landscaped green park and pedestrian walkway inside a planned layout"
                    sizes="(max-width: 1024px) 100vw, 42vw"
                    loading="lazy"
                    className="w-full h-full object-cover editorial-image"
                  />
                </div>
                <figcaption className="px-4 py-2.5 text-[12px] text-[#55565A] border-t border-[#E2E8EF]">
                  Community open space &amp; walkway planning standard
                </figcaption>
              </figure>
            </ScrollReveal>
          </div>

          {/* Right Interactive Architectural Feature Rows */}
          <div className="lg:col-span-7 border-y border-[#E2E8EF] divide-y divide-[#E2E8EF]">
            {FEATURES.map((item, idx) => {
              const Icon = item.icon;
              const isActive = activeIndex === idx;

              return (
                <ScrollReveal key={item.code} delay={idx * 0.08} y={16}>
                  <div
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`group transition-colors duration-300 ${
                      isActive ? 'bg-white' : 'bg-transparent hover:bg-white/80'
                    }`}
                  >
                  <button
                    type="button"
                    aria-expanded={isActive}
                    onClick={() => setActiveIndex(idx)}
                    className="w-full text-left py-6 px-4 sm:px-6 flex items-start gap-4 sm:gap-6 cursor-pointer"
                  >
                    <div className="flex flex-col items-center gap-2 pt-1 shrink-0">
                      <Icon
                        className={`w-5 h-5 transition-all duration-300 ${
                          isActive
                            ? 'text-[#1264A0] scale-110'
                            : 'text-[#55565A] group-hover:text-[#1264A0] group-hover:-translate-y-0.5'
                        }`}
                      />
                      <span className="text-[11px] font-semibold tracking-[0.14em] text-[#55565A]">
                        {item.code}
                      </span>
                    </div>

                    <div className="flex-1 space-y-2">
                      <div className="flex items-center justify-between gap-4">
                        <h3 className="font-heading text-xl sm:text-2xl font-semibold tracking-[-0.015em] text-[#1C2733]">
                          {item.title}
                        </h3>
                        <ChevronRight
                          className={`w-4 h-4 text-[#1264A0] transition-transform duration-300 shrink-0 ${
                            isActive ? 'rotate-90' : 'group-hover:translate-x-0.5'
                          }`}
                        />
                      </div>

                      {/* Animated Cyan Accent Rule */}
                      <div
                        className={`h-[2px] transition-all duration-300 ${
                          isActive
                            ? 'w-20 bg-[#20B7D5]'
                            : 'w-8 bg-[#D4DDE7] group-hover:w-14 group-hover:bg-[#20B7D5]'
                        }`}
                        aria-hidden="true"
                      />

                      <p className="text-[14px] font-medium text-[#1C2733]/85">
                        {item.shortNote}
                      </p>

                      {/* Smooth Reveal Supporting Description */}
                      <div
                        className={`grid transition-all duration-300 ease-out ${
                          isActive ? 'grid-rows-[1fr] opacity-100 pt-1' : 'grid-rows-[0fr] opacity-0'
                        }`}
                      >
                        <p className="overflow-hidden text-[14px] leading-relaxed text-[#55565A]">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  </button>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
