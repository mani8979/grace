import { MapPin, Quote, Star } from 'lucide-react';
import { useSiteData } from '../../context/SiteDataContext';
import { getExternalImageCrossOrigin } from '../../utils/responsiveImage';

/**
 * Displays Admin-approved customer testimonials (managed in /admin/testimonials)
 * directly below Visakhapatnam Land Showcase, with generous bottom clearance for the #contact divider.
 */
export function CustomerReviewsSection() {
  const { testimonials } = useSiteData();

  if (!testimonials || testimonials.length === 0) {
    return (
      <div
        aria-hidden="true"
        className="h-36 sm:h-40 lg:h-44 bg-[#F7F9FB] border-t border-[#E2E8EF]"
      />
    );
  }

  return (
    <section
      id="customer-reviews"
      aria-label="Customer Reviews"
      className="relative border-t border-[#E2E8EF] bg-[#F7F9FB] pt-16 pb-56 sm:pt-20 sm:pb-64 lg:pt-20 lg:pb-64"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 space-y-10">
        {/* Section Heading */}
        <div className="space-y-2.5 max-w-2xl">
          <div className="flex items-center gap-3">
            <span className="h-[2px] w-6 bg-[#20B7D5]" aria-hidden="true" />
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0] sm:text-[12px]">
              Customer Voices · Grace SRK
            </p>
          </div>
          <h2 className="font-heading text-2xl font-bold tracking-[-0.02em] text-[#1C2733] sm:text-3xl lg:text-[34px]">
            Customer Reviews
          </h2>
          <p className="text-[13.5px] leading-relaxed text-[#55565A] sm:text-[14.5px]">
            Verified feedback from plot owners, families, and landowners across our Visakhapatnam developments.
          </p>
        </div>

        {/* Review Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {testimonials.map((item) => {
            const initials = item.customerName
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part[0]?.toUpperCase() || '')
              .join('');

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-5 rounded-2xl border border-[#DCE6F2] bg-white p-6 shadow-xs transition-all hover:border-[#1264A0]/45 hover:shadow-md"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4FD] text-[#1264A0]">
                      <Quote className="w-4 h-4" />
                    </span>
                    <div className="flex items-center gap-0.5 text-[#F59E0B]" aria-hidden="true">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <Star className="w-3.5 h-3.5 fill-current" />
                    </div>
                  </div>

                  <p className="text-[14.5px] leading-[1.7] text-[#2D3748]">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                </div>

                <div className="flex items-center gap-3 border-t border-[#F0F4F8] pt-4">
                  {item.imageUrl ? (
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-[#DCE6F2] bg-[#F4F7FB] flex items-center justify-center">
                      <img
                        src={item.imageUrl}
                        alt={item.customerName}
                        crossOrigin={getExternalImageCrossOrigin(item.imageUrl)}
                        loading="lazy"
                        className="h-full w-full object-contain"
                      />
                    </div>
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#12345A] to-[#1677C8] text-[13px] font-bold text-white">
                      {initials || 'GS'}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="font-heading text-[14.5px] font-bold text-[#1C2733] truncate">
                      {item.customerName}
                    </p>
                    <p className="inline-flex items-center gap-1 text-[12px] text-[#55565A] truncate max-w-full">
                      <MapPin className="w-3 h-3 shrink-0 text-[#1264A0]" />
                      <span className="truncate">
                        {[item.projectTitle, item.location].filter(Boolean).join(' · ')}
                      </span>
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
