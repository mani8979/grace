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
  heroImageUrl = '/images/hero-vizag-panorama.webp',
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
            <ResponsivePicture
              src={heroImageUrl}
              alt="Aerial view of golden sunrise over misty coastal mountains and valleys"
              sizes="100vw"
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover object-center will-change-transform"
              style={{
                transform: `scale(${photoScale.toFixed(4)})`,
              }}
            />
          </div>

          {/* Subtle drifting low-valley mist keeping hills, road and coastal bay crisp */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-[-2%] h-[32%] overflow-hidden opacity-28 sm:bottom-[-3%] sm:h-[34%] sm:opacity-30"
            style={{
              WebkitMaskImage:
                'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.28) 38%, #000 78%, #000 100%)',
              maskImage:
                'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.28) 38%, #000 78%, #000 100%)',
            }}
            aria-hidden="true"
          >
            <div className="hero-ambient-mist-a flex h-full w-[420%] items-end sm:w-[200%]">
              <ResponsivePicture
                src="/images/valley-mist-warm.webp"
                alt=""
                sizes="(max-width: 640px) 100vw, 50vw"
                className="h-full w-1/2 object-contain object-bottom"
                decoding="async"
              />
              <ResponsivePicture
                src="/images/valley-mist-warm.webp"
                alt=""
                sizes="(max-width: 640px) 100vw, 50vw"
                className="h-full w-1/2 object-contain object-bottom"
                style={{ transform: 'scaleX(-1)' }}
                decoding="async"
              />
            </div>
          </div>
          <div
            className="pointer-events-none absolute inset-x-0 bottom-[-4%] h-[28%] overflow-hidden opacity-20 sm:bottom-[-5%] sm:h-[30%] sm:opacity-24"
            style={{
              WebkitMaskImage:
                'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.24) 42%, #000 82%, #000 100%)',
              maskImage:
                'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.24) 42%, #000 82%, #000 100%)',
            }}
            aria-hidden="true"
          >
            <div className="hero-ambient-mist-b flex h-full w-[420%] items-end sm:w-[200%]">
              <ResponsivePicture
                src="/images/valley-mist-warm.webp"
                alt=""
                sizes="(max-width: 640px) 100vw, 50vw"
                className="h-full w-1/2 object-contain object-bottom"
                style={{ transform: 'scaleX(-1)' }}
                decoding="async"
              />
              <ResponsivePicture
                src="/images/valley-mist-warm.webp"
                alt=""
                sizes="(max-width: 640px) 100vw, 50vw"
                className="h-full w-1/2 object-contain object-bottom"
                decoding="async"
              />
            </div>
          </div>

          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(6,13,26,0.22) 0%, rgba(6,13,26,0.04) 26%, rgba(6,13,26,0) 56%, rgba(5,10,20,0.44) 100%)',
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
                  'radial-gradient(ellipse 58% 54% at 50% 52%, rgba(7,16,34,0.34) 0%, rgba(7,16,34,0.14) 50%, rgba(7,16,34,0) 80%)',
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
