import React from 'react';
import { useInView } from '../utils/useInView';

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  light?: boolean;
  action?: React.ReactNode;
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  light = false,
  action,
}: SectionHeadingProps) {
  const { ref, inView } = useInView<HTMLDivElement>();
  const isCentered = align === 'center';

  return (
    <div
      ref={ref}
      className={`flex flex-col gap-3 sm:gap-4 ${
        isCentered
          ? 'items-center text-center max-w-3xl mx-auto'
          : 'md:flex-row md:items-end md:justify-between'
      }`}
    >
      <div className={isCentered ? 'w-full' : 'max-w-2xl'}>
        {/* Eyebrow */}
        <div
          style={{ transitionDelay: '0ms' }}
          className={`reveal-base ${inView ? 'is-visible' : ''} flex items-center gap-2.5 sm:gap-3 ${
            isCentered ? 'justify-center' : ''
          }`}
        >
          <span aria-hidden="true" className="w-5 sm:w-6 h-[2px] bg-[#20B7D5]" />
          <p
            className={`text-[10.5px] sm:text-[12px] font-semibold uppercase tracking-[0.14em] ${
              light ? 'text-[#20B7D5]' : 'text-[#1264A0]'
            }`}
          >
            {eyebrow}
          </p>
        </div>

        {/* Main Heading */}
        <h2
          style={{ transitionDelay: '100ms' }}
          className={`reveal-base ${inView ? 'is-visible' : ''} font-heading text-[22px] sm:text-3xl lg:text-[36px] font-bold tracking-[-0.02em] leading-[1.16] mt-2 sm:mt-3 ${
            light ? 'text-white' : 'text-[#1C2733]'
          }`}
        >
          {title}
        </h2>

        {/* Supporting Subheading */}
        {subtitle && (
          <p
            style={{ transitionDelay: '210ms' }}
            className={`reveal-base ${inView ? 'is-visible' : ''} mt-2.5 sm:mt-4 text-[13.5px] sm:text-[16px] leading-relaxed ${
              light ? 'text-white/85' : 'text-[#55565A]'
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>

      {action && (
        <div
          style={{ transitionDelay: '260ms' }}
          className={`reveal-base ${inView ? 'is-visible' : ''} shrink-0`}
        >
          {action}
        </div>
      )}
    </div>
  );
}
