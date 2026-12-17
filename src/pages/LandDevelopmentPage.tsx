import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { usePageMeta } from '../utils/usePageMeta';
import { ScrollReveal } from '../components/ScrollReveal';
import { CtaBand } from '../components/CtaBand';
import { ResponsivePicture } from '../components/ResponsivePicture';

const pillars = [
  {
    code: '01',
    title: 'Land Development Philosophy',
    description:
      'Well-planned land precedes durable homes. Our land development philosophy begins with respecting natural terrain, practical orientation, and long-term neighborhood usability rather than maximizing dense parcel count.',
    image: '/images/hero-plotted-layout.jpg',
    caption: 'Balanced avenue layout with integrated open space',
  },
  {
    code: '02',
    title: 'Location Selection & Surveying',
    description:
      'Every prospective site is evaluated for corridor access around Visakhapatnam, legal boundary clarity, and topographical contour lines through field surveying before layout design commences.',
    image: '/images/land-surveying.jpg',
    caption: 'Real Reference Photography · Total station coastal field surveying (CC BY 4.0)',
  },
  {
    code: '03',
    title: 'Layout Planning & Site Development',
    description:
      'Internal street widths, corner turning radii, plot proportions, and open park allocations are organized cleanly on paper and translated onto the ground through disciplined earthwork grading and kerbstones.',
    image: '/images/site-progress-earthworks.jpg',
    caption: 'Road sub-base grading, kerbs, and plot survey pegs',
  },
  {
    code: '04',
    title: 'Infrastructure & Execution',
    description:
      'Planned internal carriageways, roadside verges, perimeter walls, and stormwater drainage paths form the visible backbone of a finished plotted layout. Specific materials and widths are documented per project.',
    image: '/images/layout-internal-avenue.jpg',
    caption: 'Finished concrete internal avenue and demarcated plots',
  },
];

export function LandDevelopmentPage() {
  usePageMeta({
    title: 'Land Development Standards | Grace SRK Builders & Developers',
    description:
      'Explore Grace SRK’s land development philosophy, layout planning, surveying, infrastructure considerations, and site execution discipline in Visakhapatnam.',
  });

  return (
    <div>
      {/* Header */}
      <section className="bg-[#F7F9FB] border-b border-[#E2E8EF] py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex items-center gap-3">
            <span className="w-6 h-[2px] bg-[#20B7D5]" aria-hidden="true" />
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
              Land Development Practice
            </p>
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.025em] text-[#1C2733] leading-[1.14] max-w-3xl">
            Building the Foundation for Better Communities.
          </h1>
          <p className="text-[16px] leading-relaxed text-[#55565A] max-w-2xl">
            A structured overview of how Grace SRK approaches land identification, layout
            planning, site development, and customer transparency across Visakhapatnam projects.
          </p>
        </div>
      </section>

      {/* Alternating Editorial Pillars */}
      <section className="bg-white py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          {pillars.map((item, idx) => (
            <div
              key={item.code}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center border-b border-[#E2E8EF] pb-16 last:border-b-0 last:pb-0"
            >
              <div className={`lg:col-span-5 ${idx % 2 === 1 ? 'lg:order-2' : ''}`}>
                <ScrollReveal delay={0.08}>
                  <div className="space-y-4">
                    <span className="text-[12px] font-semibold tracking-[0.14em] text-[#1264A0] block">
                      STAGE {item.code}
                    </span>
                    <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1C2733]">{item.title}</h2>
                    <p className="text-[15px] leading-[1.75] text-[#55565A]">{item.description}</p>
                  </div>
                </ScrollReveal>
              </div>

              <div className={`lg:col-span-7 ${idx % 2 === 1 ? 'lg:order-1' : ''}`}>
                <ScrollReveal clipImage parallax>
                  <figure className="border border-[#E2E8EF] bg-[#F7F9FB] group">
                    <div className="aspect-[16/10] overflow-hidden">
                      <ResponsivePicture
                        src={item.image}
                        alt={item.title}
                        sizes="(max-width: 1024px) 100vw, 58vw"
                        loading="lazy"
                        className="w-full h-full object-cover editorial-image"
                      />
                    </div>
                    <figcaption className="px-4 py-2.5 text-[12px] text-[#55565A] border-t border-[#E2E8EF]">
                      {item.caption}
                    </figcaption>
                  </figure>
                </ScrollReveal>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Customer Experience & Gallery Link */}
      <section className="bg-[#F7F9FB] border-t border-[#E2E8EF] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1C2733]">
              Inspect Verified Project Specifications Directly
            </h2>
            <p className="text-[14px] text-[#55565A]">
              Exact engineering parameters, road widths, drainage drawings, and regulatory permits
              are published individually on each project page once confirmed.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/properties"
              className="inline-flex items-center gap-2 px-5 py-3 bg-[#1264A0] text-white text-[13px] font-semibold rounded-[2px]"
            >
              Browse Properties
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/gallery"
              className="inline-flex items-center gap-2 px-5 py-3 border border-[#1264A0] text-[#1264A0] bg-white text-[13px] font-semibold rounded-[2px]"
            >
              Open Visual Gallery
            </Link>
          </div>
        </div>
      </section>

      <CtaBand />
    </div>
  );
}
