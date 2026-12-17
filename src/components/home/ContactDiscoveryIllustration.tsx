import { useEffect, useRef, useState } from 'react';

/**
 * Minimal architectural editorial illustration for the Contact / Enquiries & Site Visits section.
 * Features a single professional seated on a minimal concrete ledge looking down through a
 * magnifying glass toward the enquiry form, anchored by a left-to-right cyan/blue architectural line.
 * Zero layout shift (explicit aspect ratio), lightweight CSS motion, respects prefers-reduced-motion.
 */
export function ContactDiscoveryIllustration() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' }
    );
    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full select-none overflow-hidden"
      aria-hidden="true"
    >
      {/* Fixed aspect-ratio artwork wrapper prevents layout shift while entering viewport */}
      <div
        className={`relative z-10 w-[165%] max-w-[700px] transition-all duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transform-none motion-reduce:opacity-100 motion-reduce:transition-none sm:w-[130%] md:w-full md:max-w-none ${
          inView ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
        }`}
      >
        <div className="relative aspect-[2049/678] w-full">
          <img
            src="/images/contact-architectural-inspector.webp"
            alt=""
            width={2049}
            height={678}
            loading="eager"
            decoding="async"
            onLoad={() => setImgLoaded(true)}
            className="h-full w-full object-contain object-left-bottom mix-blend-multiply"
          />

          {/* Subtle optical shimmer strictly clipped inside the right-facing magnifying glass lens */}
          {imgLoaded && (
            <div
              className="contact-lens-glint pointer-events-none absolute overflow-hidden rounded-full"
              style={{
                left: '18.1%',
                top: '22.8%',
                width: '2.87%',
                height: '11.4%',
                transform: 'rotate(28deg)',
              }}
            >
              <div className="contact-lens-sweep h-full w-full" />
            </div>
          )}
        </div>
      </div>

      {/* Thin horizontal architectural line extending flush from the wall bottom edge (94.1% down) */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-[5.9%] z-20 h-[2px] origin-left rounded-full transition-transform duration-[1000ms] delay-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:scale-x-100 motion-reduce:transition-none ${
          inView ? 'scale-x-100' : 'scale-x-0'
        }`}
        style={{
          background:
            'linear-gradient(90deg, #164B78 0%, #1264A0 42%, #20B7D5 78%, rgba(32,183,213,0.18) 95%, rgba(32,183,213,0) 100%)',
        }}
      />
    </div>
  );
}
