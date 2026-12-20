import { Link } from 'react-router-dom';
import { Calendar, ArrowRight } from 'lucide-react';
import { ScrollReveal } from './ScrollReveal';

interface CtaBandProps {
  headline?: string;
  body?: string;
}

export function CtaBand({
  headline = 'Looking for the Right Plot?',
  body = 'Connect with Grace SRK to explore our developments and find out more about available plots in Visakhapatnam.',
}: CtaBandProps) {
  return (
    <section className="bg-[#1264A0] text-white relative overflow-hidden">
      <div className="h-[3px] w-full bg-[#20B7D5]" aria-hidden="true" />

      <ScrollReveal>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-center">
            <div className="lg:col-span-7 space-y-2.5 sm:space-y-4">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <span className="w-5 sm:w-6 h-[2px] bg-[#20B7D5]" aria-hidden="true" />
                <span className="text-[10.5px] sm:text-[12px] font-semibold uppercase tracking-[0.14em] text-[#20B7D5]">
                  Visakhapatnam Enquiries
                </span>
              </div>
              <h2 className="font-heading text-[21px] sm:text-3xl lg:text-[38px] font-bold tracking-[-0.02em] text-white leading-[1.16]">
                {headline}
              </h2>
              <p className="text-[13.5px] sm:text-[16px] text-white/85 leading-relaxed max-w-xl">
                {body}
              </p>
            </div>

            <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-2.5 sm:gap-3.5">
              <Link
                to="/contact?intent=enquiry"
                className="group inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3.5 bg-white text-[#164B78] hover:bg-[#F7F9FB] active:scale-[0.98] text-[13px] sm:text-[14px] font-semibold rounded-full transition-all duration-200"
              >
                <span>Enquire Now</span>
                <ArrowRight className="w-4 h-4 text-[#1264A0] transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
              <Link
                to="/contact?intent=site-visit"
                className="group inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3.5 border border-white/60 hover:border-[#20B7D5] text-white hover:bg-[#164B78] active:scale-[0.98] text-[13px] sm:text-[14px] font-semibold rounded-full transition-all duration-200"
              >
                <Calendar className="w-4 h-4 text-[#20B7D5] transition-transform duration-200 group-hover:-translate-y-0.5" />
                <span>Schedule a Site Visit</span>
              </Link>
            </div>
          </div>
        </div>
      </ScrollReveal>
    </section>
  );
}
