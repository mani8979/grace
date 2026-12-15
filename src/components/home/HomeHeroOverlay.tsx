import { ChevronDown } from 'lucide-react';
import { HERO_SCROLL_PROGRESS } from './homeJourneyConfig';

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
 * - Dissolves smoothly through soft atmospheric cloud transition into Cesium Global Earth
 */
export function HomeHeroOverlay({
  scrollProgress,
  heroVisibility,
  heroImageUrl = '/images/hero-landscape.jpg',
  tagline = 'Building Better Tomorrow',
  onScrollToExplore,
}: HomeHeroOverlayProps) {
  const pullbackT = Math.max(0, Math.min(1, (scrollProgress - HERO_SCROLL_PROGRESS) / 0.14));
  const photoOpacity = Math.max(0, Math.min(1, 1 - Math.pow(pullbackT, 1.45)));
  const photoScale = 1.0 + pullbackT * 0.16;
  const cloudPassOpacity = Math.sin(pullbackT * Math.PI) * 0.42;

  if (photoOpacity <= 0.01 && heroVisibility <= 0.01) return null;

  return (
    <>
      {photoOpacity > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          style={{ opacity: photoOpacity }}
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

          {/* Seamless drifting clouds strictly clipped to the Hero background image */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[52%] overflow-hidden opacity-55"
            aria-hidden="true"
          >
            <div className="hero-cloud-upper absolute inset-y-0 left-0 w-[200%]" />
          </div>
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[54%] overflow-hidden opacity-65 mix-blend-screen"
            aria-hidden="true"
          >
            <div className="hero-cloud-valley absolute inset-y-0 left-0 w-[200%]" />
          </div>

          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(5,10,20,0.34) 0%, rgba(5,10,20,0.08) 28%, rgba(5,10,20,0.08) 62%, rgba(5,10,20,0.52) 100%)',
            }}
          />

          {cloudPassOpacity > 0.01 && (
            <div
              className="absolute inset-0"
              style={{
                opacity: cloudPassOpacity,
                background:
                  'radial-gradient(ellipse 95% 75% at 50% 50%, rgba(255,255,255,0.9) 0%, rgba(226,242,255,0.5) 55%, rgba(255,255,255,0) 100%)',
              }}
            />
          )}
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
