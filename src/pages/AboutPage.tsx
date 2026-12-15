import { Link } from 'react-router-dom';
import { ArrowRight, Compass, ShieldCheck, Layers, Users, Info } from 'lucide-react';
import { usePageMeta } from '../utils/usePageMeta';
import { SectionHeading } from '../components/SectionHeading';
import { ScrollReveal } from '../components/ScrollReveal';
import { CtaBand } from '../components/CtaBand';
import { siteConfig } from '../config/siteConfig';
import { useSiteData } from '../context/SiteDataContext';

const coreValues = [
  {
    code: '01',
    title: 'Clarity Before Commitment',
    description:
      'Every buyer deserves clear layout drawings, honest plot measurements, and verified approval status before making a decision.',
  },
  {
    code: '02',
    title: 'Site-First Engineering Discipline',
    description:
      'Careful grading, internal road widths, kerb demarcation, and drainage considerations shape usable, lasting communities.',
  },
  {
    code: '03',
    title: 'Respect for Visakhapatnam’s Context',
    description:
      'We evaluate corridors across Visakhapatnam with attention to real road connectivity, topography, and residential suitability.',
  },
  {
    code: '04',
    title: 'Direct, Accountable Relationships',
    description:
      'Straightforward enquiries, guided site visits, and clear point-of-contact communication from first inspection onward.',
  },
];

export function AboutPage() {
  const { settings } = useSiteData();
  const about = settings?.about;
  const foundedNote = settings?.brand?.foundedYearNote || siteConfig.company.foundedYearNote;

  usePageMeta({
    title: 'About Us | Grace SRK Builders & Developers — Visakhapatnam',
    description:
      'Learn about Grace SRK Builders & Developers, our vision, mission, core values, and thoughtful approach to plotted developments and land planning in Visakhapatnam.',
  });

  return (
    <div>
      {/* Hero */}
      <section className="bg-white border-b border-[#E2E8EF] py-12 sm:py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <ScrollReveal delay={0}>
                <div className="space-y-6">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-[2px] bg-[#20B7D5]" aria-hidden="true" />
                    <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                      {about?.eyebrow || 'About Grace SRK'}
                    </p>
                  </div>

                  <h1 className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.025em] text-[#1C2733] leading-[1.14]">
                    {about?.headline || 'Developing Land With Vision and Purpose.'}
                  </h1>

                  <div className="brand-rule-pair w-24" aria-hidden="true">
                    <span />
                    <span />
                  </div>
                </div>
              </ScrollReveal>

              <ScrollReveal delay={0.1}>
                <div className="space-y-6">
                  <p className="text-[16px] leading-[1.75] text-[#55565A]">
                    {about?.introParagraph ||
                      'Grace SRK Builders & Developers is dedicated to plotted land developments and planned residential layouts across Visakhapatnam, Andhra Pradesh. Our work centers on transforming well-located land parcels into organized, accessible, and enduring residential environments.'}
                  </p>

                  <p className="text-[15px] leading-[1.75] text-[#55565A]">
                    {about?.secondaryParagraph ||
                      'Rather than relying on rushed marketing claims, we focus on thoughtful site planning, practical infrastructure design, and straightforward communication with landowners, homebuilders, and plot buyers.'}
                  </p>

                  <div className="flex flex-wrap gap-3 pt-1">
                    <Link
                      to="/properties"
                      className="inline-flex items-center gap-2 px-5 py-3 bg-[#1264A0] hover:bg-[#164B78] text-white text-[14px] font-semibold rounded-full transition-colors"
                    >
                      Explore Properties
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      to="/land-development"
                      className="inline-flex items-center gap-2 px-5 py-3 border border-[#1264A0] text-[#1264A0] hover:bg-[#F7F9FB] text-[14px] font-semibold rounded-full transition-colors"
                    >
                      Land Development Standards
                    </Link>
                  </div>
                </div>
              </ScrollReveal>
            </div>

            <div className="lg:col-span-6">
              <ScrollReveal clipImage parallax>
                <figure className="overflow-hidden rounded-2xl border border-[#E2E8EF] bg-[#F7F9FB] shadow-sm group">
                  <div className="aspect-[16/10] overflow-hidden">
                    <img
                      src={about?.heroImage || '/images/layout-entrance-portal.jpg'}
                      alt="Illustrative stone and concrete gated entrance portal for a planned residential layout"
                      className="w-full h-full object-cover editorial-image"
                    />
                  </div>
                  <figcaption className="px-4 py-2.5 text-[12px] text-[#55565A] border-t border-[#E2E8EF]">
                    {about?.heroImageCaption ||
                      'Illustrative Visual · Architectural perimeter and gated entrance concept'}
                  </figcaption>
                </figure>
              </ScrollReveal>
            </div>
          </div>
        </div>
      </section>

      {/* Vision & Mission */}
      <section className="bg-[#F7F9FB] border-b border-[#E2E8EF] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
            <ScrollReveal delay={0} className="flex">
              <div className="w-full rounded-2xl bg-white border border-[#E2E8EF] p-8 sm:p-10 space-y-4 shadow-sm">
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                  Our Vision
                </p>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1C2733]">
                  {about?.visionTitle || 'Trusted Plotted Foundations Across Visakhapatnam'}
                </h2>
                <p className="text-[15px] leading-[1.75] text-[#55565A]">
                  {about?.visionText ||
                    'To establish Grace SRK as a dependable, design-conscious name in land development—where organized layouts, enduring infrastructure, and transparent practices give families and property buyers clarity for generations.'}
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.12} className="flex">
              <div className="w-full rounded-2xl bg-white border border-[#E2E8EF] p-8 sm:p-10 space-y-4 shadow-sm">
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                  Our Mission
                </p>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1C2733]">
                  {about?.missionTitle || 'Disciplined Site Planning & Honest Execution'}
                </h2>
                <p className="text-[15px] leading-[1.75] text-[#55565A]">
                  {about?.missionText ||
                    'To identify promising residential corridors, execute well-structured layout planning with clear internal roads and open spaces, verify statutory documentation diligently, and support every enquiry with responsive, factual guidance.'}
                </p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Business Focus & Approach */}
      <section className="bg-white border-b border-[#E2E8EF] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <SectionHeading
            eyebrow="Business Focus"
            title="Focused Exclusively on Land & Planned Layouts."
            subtitle="Every site decision is shaped around how residents will eventually build, move, and live within the layout."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Compass,
                title: 'Corridor Evaluation',
                text: 'Studying road links, neighborhood development, and site topography in Visakhapatnam.',
              },
              {
                icon: Layers,
                title: 'Layout Geometry',
                text: 'Efficient plot proportions, usable dimensions, and clean avenue circulation.',
              },
              {
                icon: ShieldCheck,
                title: 'Documentation Clarity',
                text: 'Publishing verified approvals and clear site boundaries rather than vague assertions.',
              },
              {
                icon: Users,
                title: 'Customer Guidance',
                text: 'On-site layout walkthroughs and responsive enquiry coordination for plot buyers.',
              },
            ].map((item, idx) => (
              <ScrollReveal key={item.title} delay={idx * 0.1} className="flex">
                <div className="w-full rounded-2xl border border-[#E2E8EF] bg-[#F7F9FB] p-6 space-y-3 transition-all hover:border-[#1264A0]/40 hover:bg-white hover:shadow-sm">
                  <item.icon className="w-5 h-5 text-[#1264A0]" />
                  <h3 className="font-heading text-xl font-semibold text-[#1C2733]">{item.title}</h3>
                  <p className="text-[14px] leading-relaxed text-[#55565A]">{item.text}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="bg-[#F7F9FB] border-b border-[#E2E8EF] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-6">
              <SectionHeading
                eyebrow="Principles"
                title="Core Values & Customer Commitment"
                subtitle="Why discerning plot buyers consider Grace SRK when evaluating land in Vizag."
              />

              {/* Official Stacked Brand Lockup showcased on pure white */}
              <ScrollReveal delay={0.12}>
                <div className="rounded-2xl bg-white border border-[#E2E8EF] p-8 flex justify-center shadow-sm">
                  <img
                    src="/brand/logo-stacked.png"
                    alt="Grace SRK Builders & Developers Official Stacked Emblem"
                    width={1394}
                    height={1211}
                    className="max-h-52 w-auto object-contain"
                  />
                </div>
              </ScrollReveal>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#E2E8EF] rounded-2xl border border-[#E2E8EF] bg-white px-6 sm:px-8 shadow-sm">
              {coreValues.map((val, idx) => (
                <ScrollReveal key={val.code} delay={idx * 0.09} y={16}>
                  <div className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-3 items-baseline">
                    <span className="sm:col-span-2 text-[13px] font-semibold tracking-[0.12em] text-[#1264A0]">
                      {val.code}
                    </span>
                    <div className="sm:col-span-10 space-y-1.5">
                      <h3 className="font-heading text-xl font-semibold text-[#1C2733]">{val.title}</h3>
                      <p className="text-[14px] leading-relaxed text-[#55565A]">{val.description}</p>
                    </div>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Editable Company History / Leadership Placeholder Block */}
      <section className="bg-white py-14">
        <ScrollReveal>
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-[#F7F9FB] border border-[#E2E8EF] border-l-4 border-l-[#20B7D5] p-6 sm:p-8 flex items-start gap-4">
            <Info className="w-5 h-5 text-[#1264A0] shrink-0 mt-0.5" />
            <div className="space-y-2 text-[14px] text-[#55565A]">
                <p className="font-semibold text-[#1C2733]">
                  Company History, Leadership &amp; Milestones (Pending Confirmation)
                </p>
              <p className="leading-relaxed">
                To maintain complete accuracy, founding year, promoter biographies, completed acre
                counts, and corporate recognitions are intentionally omitted until verified copy is
                supplied by Grace SRK management ({foundedNote}).
              </p>
            </div>
          </div>
          </div>
        </ScrollReveal>
      </section>

      <CtaBand />
    </div>
  );
}
