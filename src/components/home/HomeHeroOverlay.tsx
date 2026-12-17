import { ChevronDown } from 'lucide-react';
import { CLOUD_WIPE_END_P, CLOUD_WIPE_START_P, getCloudWipeCutVh } from './homeJourneyConfig';

interface HomeHeroOverlayProps {
  scrollProgress: number;
  heroVisibility: number;
  heroImageUrl?: string;
  tagline?: string;
  onScrollToExplore: () => void;
}

/**
 * Scene 2: Full-Screen Edge-to-Edge Sunrise Hero
 * - Single primary 16:9 sunrise aerial landscape image (object-cover)
 * - Wiped cleanly upward strictly inside the opaque belly of the moving cloud curtain
 */
export function HomeHeroOverlay({
  scrollProgress,
  heroVisibility,
  heroImageUrl = '/images/hero-landscape.jpg',
  tagline = 'Building Better Tomorrow',
  onScrollToExplore,
}: HomeHeroOverlayProps) {
  const cutVh = getCloudWipeCutVh(scrollProgress);
  const heroCleared = scrollProgress >= CLOUD_WIPE_END_P || cutVh >= 112;
  const wiping = scrollProgress > CLOUD_WIPE_START_P && !heroCleared;
  const photoScale = 1.0 + Math.min(1, scrollProgress / CLOUD_WIPE_END_P) * 0.1;

  if (heroCleared && heroVisibility <= 0.01) return null;

  // Reveal Total Visakhapatnam cleanly from the BOTTOM up as clouds disappear from bottom and lift away
  const maskGradient = wiping
    ? `linear-gradient(to top, transparent 0%, transparent ${(cutVh - 7).toFixed(2)}%, #000 ${(cutVh + 7).toFixed(2)}%, #000 100%)`
    : undefined;

  return (
    <>
      {!heroCleared && (
        <div
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          style={
            maskGradient
              ? {
                  WebkitMaskImage: maskGradient,
                  maskImage: maskGradient,
                }
              : undefined
          }
        >
          <div className="hero-sunrise-scale h-full w-full will-change-transform">
            <img
              src={heroImageUrl}
              alt="Aerial view of golden sunrise over misty coastal mountains and valleys"
              className="h-full w-full object-cover object-center will-change-transform"
              style={{
                transform: `scale(${photoScale.toFixed(4)})`,
              }}
            />
          </div>

          {/* Light ambient valley clouds gently moving on page load (no scroll required) */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-[-2%] h-[52%] overflow-hidden opacity-55 sm:bottom-[-4%] sm:h-[58%] sm:opacity-60"
            style={{
              WebkitMaskImage:
                'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.35) 26%, #000 62%, #000 100%)',
              maskImage:
                'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.35) 26%, #000 62%, #000 100%)',
            }}
            aria-hidden="true"
          >
            <div className="hero-ambient-mist-a flex h-full w-[420%] items-end sm:w-[200%]">
              <img
                src="/images/valley-mist-warm.webp"
                alt=""
                className="h-full w-1/2 object-contain object-bottom"
                decoding="async"
              />
              <img
                src="/images/valley-mist-warm.webp"
                alt=""
                className="h-full w-1/2 object-contain object-bottom"
                style={{ transform: 'scaleX(-1)' }}
                decoding="async"
              />
            </div>
          </div>
          <div
            className="pointer-events-none absolute inset-x-0 bottom-[-5%] h-[46%] overflow-hidden opacity-45 sm:bottom-[-6%] sm:h-[50%] sm:opacity-50"
            style={{
              WebkitMaskImage:
                'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.32) 28%, #000 66%, #000 100%)',
              maskImage:
                'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.32) 28%, #000 66%, #000 100%)',
            }}
            aria-hidden="true"
          >
            <div className="hero-ambient-mist-b flex h-full w-[420%] items-end sm:w-[200%]">
              <img
                src="/images/valley-mist-warm.webp"
                alt=""
                className="h-full w-1/2 object-contain object-bottom"
                style={{ transform: 'scaleX(-1)' }}
                decoding="async"
              />
              <img
                src="/images/valley-mist-warm.webp"
                alt=""
                className="h-full w-1/2 object-contain object-bottom"
                decoding="async"
              />
            </div>
          </div>

          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(5,10,20,0.34) 0%, rgba(5,10,20,0.08) 28%, rgba(5,10,20,0.08) 62%, rgba(5,10,20,0.52) 100%)',
            }}
          />
        </div>
      )}

      {heroVisibility > 0.01 && (
        <div
          className={`pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-between px-6 pb-12 pb-[max(2.75rem,env(safe-area-inset-bottom))] pt-24 text-center sm:pb-10 sm:pt-28 ${
            scrollProgress < 0.01 ? 'hero-brand-reveal' : ''
          }`}
          style={{
            opacity: heroVisibility,
            transform: `translateY(${((1 - heroVisibility) * -22).toFixed(1)}px)`,
          }}
        >
          {/* Upper-Middle Transparent Brand Logo floating directly over sunrise landscape */}
          <div className="relative mt-4 flex flex-col items-center sm:mt-8">
            <div
              className="pointer-events-none absolute -inset-x-10 -inset-y-6 -z-10 rounded-full"
              style={{
                background:
                  'radial-gradient(ellipse 56% 52% at 50% 50%, rgba(5,10,20,0.48) 0%, rgba(5,10,20,0.2) 52%, rgba(5,10,20,0) 82%)',
              }}
              aria-hidden="true"
            />
            <img
              src="/brand/grace-srk-logo-transparent.png"
              alt="GRACE SRK Builders & Developers"
              className="h-auto w-[min(82vw,340px)] object-contain drop-shadow-[0_10px_28px_rgba(0,0,0,0.58)] sm:w-[min(46vw,430px)]"
            />

            <div className="mt-4 h-px w-24 bg-gradient-to-r from-transparent via-white/85 to-transparent" />

            <p className="mt-3 font-display text-2xl font-medium italic tracking-wide text-white drop-shadow-[0_3px_14px_rgba(0,0,0,0.9)] sm:text-3xl">
              &ldquo;{tagline}&rdquo;
            </p>
          </div>

          <button
            type="button"
            onClick={onScrollToExplore}
            className="pointer-events-auto group flex flex-col items-center gap-2.5 focus:outline-none"
            aria-label="Scroll to Explore"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/65 bg-black/30 text-white shadow-[0_8px_28px_rgba(0,0,0,0.45)] backdrop-blur-md transition duration-300 group-hover:scale-105 group-hover:border-[#31C6E8] group-hover:bg-[#142F80]/70">
              <ChevronDown className="h-5 w-5 animate-bounce text-white" />
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              Scroll to Explore
            </span>
          </button>
        </div>
      )}
    </>
  );
}
