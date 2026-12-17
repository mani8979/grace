import { memo } from 'react';
import { ChevronDown } from 'lucide-react';
import { ResponsivePicture } from '../ResponsivePicture';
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
export const HomeHeroOverlay = memo(function HomeHeroOverlay({
  scrollProgress,
  heroVisibility,
  heroImageUrl = '/images/hero-sunrise-clouds.jpg',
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
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden bg-[#0c131d]"
          style={
            maskGradient
              ? {
                  WebkitMaskImage: maskGradient,
                  maskImage: maskGradient,
                }
              : undefined
          }
        >
          {/* High-priority preload trigger for exact CSS background asset */}
          <img
            src={heroImageUrl}
            alt=""
            fetchPriority="high"
            decoding="async"
            aria-hidden="true"
            className="pointer-events-none absolute h-px w-px opacity-0"
          />

          <div className="hero-sunrise-scale h-full w-full will-change-transform">
            <div
              role="img"
              aria-label="Sunrise above clouds and forested mountain ridges"
              className="hero-sunrise-bg h-full w-full will-change-transform"
              style={{
                backgroundImage: `url("${heroImageUrl}")`,
                transform: `scale(${photoScale.toFixed(4)})`,
              }}
            />
          </div>

          {/* Subtle edge-only contrast scrims preserving full sunrise light, clouds, and mountain colors */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(8,14,26,0.16) 0%, rgba(8,14,26,0) 24%, rgba(8,14,26,0) 74%, rgba(5,10,20,0.24) 100%)',
            }}
          />
        </div>
      )}

      {heroVisibility > 0.01 && (
        <div
          className={`pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-between px-6 pb-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[70px] text-center sm:pb-9 sm:pt-[68px] ${
            scrollProgress < 0.01 ? 'hero-brand-reveal' : ''
          }`}
          style={{
            opacity: heroVisibility,
            transform: `translateY(${((1 - heroVisibility) * -22).toFixed(1)}px)`,
          }}
        >
          {/* Upper Sky Transparent Brand Logo floating high above horizon ridge */}
          <div className="relative mt-0.5 flex flex-col items-center sm:mt-1">
            <div
              className="pointer-events-none absolute -inset-x-12 -inset-y-5 -z-10 rounded-full"
              style={{
                background:
                  'radial-gradient(ellipse 58% 54% at 50% 52%, rgba(7,16,34,0.22) 0%, rgba(7,16,34,0.08) 52%, rgba(7,16,34,0) 80%)',
              }}
              aria-hidden="true"
            />
            <ResponsivePicture
              src="/brand/grace-srk-logo-transparent.png"
              alt="GRACE SRK Builders & Developers"
              sizes="(max-width: 640px) 70vw, (max-width: 1024px) 34vw, 325px"
              fetchPriority="high"
              className="h-auto max-h-[24vh] w-[min(70vw,275px)] object-contain drop-shadow-[0_8px_24px_rgba(0,0,0,0.52)] sm:max-h-[26vh] sm:w-[min(34vw,320px)] lg:max-h-[27vh] lg:w-[min(25vw,325px)]"
            />

            <div className="mt-2 h-px w-20 bg-gradient-to-r from-transparent via-white/85 to-transparent sm:w-24" />

            <p className="mt-1.5 font-display text-lg font-medium italic tracking-wide text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.88)] sm:text-2xl">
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
});
