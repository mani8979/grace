import React, { useEffect, useRef } from 'react';
import { useInView } from '../utils/useInView';

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  /** Delay in seconds (e.g. 0.12) */
  delay?: number;
  y?: number;
  clipImage?: boolean;
  /** Subtle restrained desktop parallax on large imagery */
  parallax?: boolean;
  /** Render immediately visible for above-the-fold blocks on page arrival */
  eager?: boolean;
}

export function ScrollReveal({
  children,
  className = '',
  delay = 0,
  y,
  clipImage = false,
  parallax = false,
  eager = false,
}: ScrollRevealProps) {
  const { ref, inView } = useInView<HTMLDivElement>({ eager });
  const parallaxInnerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!parallax) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const outer = ref.current;
    const inner = parallaxInnerRef.current;
    if (!outer || !inner) return;

    let cancelled = false;
    let cleanup: (() => void) | null = null;

    void Promise.all([import('gsap'), import('../utils/gsapSetup')]).then(
      ([{ default: gsap }, { ensureGsapPlugins }]) => {
        if (cancelled) return;
        ensureGsapPlugins();
        const mm = gsap.matchMedia();
        const ctx = gsap.context(() => {
          mm.add('(min-width: 1024px)', () => {
            gsap.fromTo(
              inner,
              { y: -12 },
              {
                y: 12,
                ease: 'none',
                scrollTrigger: {
                  trigger: outer,
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: true,
                },
              }
            );
          });
        }, ref);
        cleanup = () => {
          mm.revert();
          ctx.revert();
        };
      }
    );

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [parallax, ref]);

  const delayMs = Math.round(delay * 1000);
  const customStyle: React.CSSProperties = {
    transitionDelay: `${delayMs}ms`,
    ...(y !== undefined && !inView ? { transform: `translate3d(0, ${y}px, 0)` } : {}),
  };

  return (
    <div
      ref={ref}
      style={customStyle}
      className={`${clipImage ? 'reveal-clip' : 'reveal-base'} ${
        inView ? 'is-visible' : ''
      } ${className}`}
    >
      {parallax ? <div ref={parallaxInnerRef}>{children}</div> : children}
    </div>
  );
}

interface ClipPathBadgeProps {
  text: string;
  className?: string;
}

/**
 * Architectural horizontal clip-path highlight strip styled in Royal Blue / Cyan.
 */
export function ClipPathHighlight({ text, className = '' }: ClipPathBadgeProps) {
  const { ref, inView } = useInView<HTMLDivElement>();

  return (
    <div
      ref={ref}
      style={{
        clipPath: inView
          ? 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)'
          : 'polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)',
        transition: 'clip-path 850ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`inline-block bg-[#1264A0] text-white px-4 py-1.5 border-l-4 border-[#20B7D5] ${className}`}
    >
      <span className="font-heading text-xl sm:text-2xl lg:text-[26px] font-semibold tracking-[-0.015em]">
        {text}
      </span>
    </div>
  );
}
