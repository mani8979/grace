import { memo } from 'react';
import { ChevronDown } from 'lucide-react';
import { ResponsivePicture } from '../ResponsivePicture';
import { CLOUD_WIPE_END_P, CLOUD_WIPE_START_P, getCloudWipeCutVh } from './homeJourneyConfig';

interface HomeHeroOverlayProps {
  scrollProgress: number;
  heroVisibility: number;
  heroImageUrl?: string;
  tagline?: string;
  scrollLabel?: string;
  cloudsActive?: boolean;
  onScrollToExplore: () => void;
}

interface AmbientCloudBand {
  id: string;
  texClass: string;
  wrapperClass: string;
  trackClass: string;
  maskImage: string;
  animationDelay?: string;
  flipY?: boolean;
}

const HERO_AMBIENT_CLOUD_BANDS: AmbientCloudBand[] = [
  {
    id: 'upper-sky',
    texClass: 'cloud-tex-cumulus-veil',
    wrapperClass:
      'inset-x-0 top-[-2%] h-[32%] mix-blend-screen opacity-[0.24] sm:h-[36%] sm:opacity-[0.28]',
    trackClass: 'hero-ambient-sky-drift',
    maskImage:
      'linear-gradient(to bottom, rgba(0,0,0,0.4) 0%, #000 32%, rgba(0,0,0,0.65) 74%, transparent 100%)',
  },
  {
    id: 'valley-ridge',
    texClass: 'cloud-tex-valley-mist',
    wrapperClass:
      'inset-x-0 bottom-[22%] h-[34%] mix-blend-screen opacity-[0.28] sm:bottom-[20%] sm:h-[38%] sm:opacity-[0.32]',
    trackClass: 'hero-ambient-mist-a',
    maskImage:
      'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.75) 30%, #000 58%, rgba(0,0,0,0.65) 80%, transparent 100%)',
  },
  {
    id: 'lower-valley',
    texClass: 'cloud-tex-valley-mist',
    wrapperClass:
      'inset-x-0 bottom-[0%] h-[30%] mix-blend-screen opacity-[0.22] sm:bottom-[-2%] sm:h-[34%] sm:opacity-[0.24]',
    trackClass: 'hero-ambient-mist-b',
    maskImage:
      'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.65) 30%, #000 58%, rgba(0,0,0,0.4) 85%, transparent 100%)',
    animationDelay: '-14s',
    flipY: true,
  },
];

function AmbientCloudBandLayer({ band }: { band: AmbientCloudBand }) {
  const baseTransform = band.flipY ? 'scaleY(-1)' : undefined;
  const mirroredTransform = band.flipY ? 'scale(-1, -1)' : 'scaleX(-1)';

  return (
    <div
      className={`pointer-events-none absolute overflow-hidden ${band.wrapperClass}`}
      style={{
        WebkitMaskImage: band.maskImage,
        maskImage: band.maskImage,
      }}
      aria-hidden="true"
    >
      {/* Two identical half-tracks make linear translate3d(-50% <-> 0%) loops mathematically seamless */}
      <div
        className={`${band.trackClass} flex h-full w-[420%] items-center sm:w-[220%]`}
        style={band.animationDelay ? { animationDelay: band.animationDelay } : undefined}
      >
        {[0, 1].map((periodIdx) => (
          <div key={periodIdx} className="relative h-full w-1/2 shrink-0">
            <div
              aria-hidden="true"
              className={`absolute left-0 top-0 h-full w-[62%] max-w-none ${band.texClass}`}
              style={baseTransform ? { transform: baseTransform } : undefined}
            />
            <div
              aria-hidden="true"
              className={`absolute right-0 top-[6%] h-[92%] w-[62%] max-w-none opacity-90 ${band.texClass}`}
              style={{ transform: mirroredTransform }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Scene 2: Full-Screen Edge-to-Edge Sunrise Hero
 * - Single primary 16:9 sunrise aerial landscape image (object-cover)
 * - Soft ambient moving clouds activated smoothly once initial intro completes
 * - Wiped cleanly upward strictly inside the opaque belly of the moving cloud curtain
 */
export const HomeHeroOverlay = memo(function HomeHeroOverlay({
  scrollProgress,
  heroVisibility,
  heroImageUrl = '/images/hero-sunrise-clouds.jpg',
  tagline = 'Building Better Tomorrow',
  scrollLabel = 'Scroll to Explore',
  cloudsActive = false,
  onScrollToExplore,
}: HomeHeroOverlayProps) {
  const cutVh = getCloudWipeCutVh(scrollProgress);
  const heroCleared = scrollProgress >= CLOUD_WIPE_END_P || cutVh >= 112;
  const wiping = scrollProgress > CLOUD_WIPE_START_P && !heroCleared;
  const photoScale = 1.0 + Math.min(1, scrollProgress / CLOUD_WIPE_END_P) * 0.1;
  const isDefaultSunriseHero =
    heroImageUrl === '/images/hero-sunrise-clouds.jpg' ||
    heroImageUrl.endsWith('/images/hero-sunrise-clouds.jpg');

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
          <div className="hero-sunrise-scale h-full w-full will-change-transform">
            {isDefaultSunriseHero ? (
              <picture className="contents">
                <source
                  media="(max-width: 639px)"
                  type="image/avif"
                  srcSet="/images/responsive/hero-sunrise-clouds-mobile-480w.avif 480w, /images/responsive/hero-sunrise-clouds-mobile-720w.avif 720w"
                  sizes="100vw"
                />
                <source
                  media="(max-width: 639px)"
                  type="image/webp"
                  srcSet="/images/responsive/hero-sunrise-clouds-mobile-480w.webp 480w, /images/responsive/hero-sunrise-clouds-mobile-720w.webp 720w"
                  sizes="100vw"
                />
                <source
                  media="(min-width: 640px)"
                  type="image/avif"
                  srcSet="/images/responsive/hero-sunrise-clouds-800w.avif 800w, /images/responsive/hero-sunrise-clouds-1280w.avif 1280w, /images/responsive/hero-sunrise-clouds-1920w.avif 1920w"
                  sizes="100vw"
                />
                <source
                  media="(min-width: 640px)"
                  type="image/webp"
                  srcSet="/images/responsive/hero-sunrise-clouds-800w.webp 800w, /images/responsive/hero-sunrise-clouds-1280w.webp 1280w, /images/responsive/hero-sunrise-clouds-1920w.webp 1920w"
                  sizes="100vw"
                />
                <img
                  src="/images/hero-sunrise-clouds.jpg"
                  alt="Sunrise above clouds and forested mountain ridges"
                  width={2400}
                  height={897}
                  fetchPriority="high"
                  decoding="sync"
                  className="hero-sunrise-bg hero-sunrise-bg-portrait h-full w-full will-change-transform"
                  style={{
                    transform: `scale(${photoScale.toFixed(4)})`,
                  }}
                />
              </picture>
            ) : (
              <ResponsivePicture
                src={heroImageUrl}
                alt="Sunrise above clouds and forested mountain ridges"
                sizes="100vw"
                defaultWidth={2400}
                defaultHeight={897}
                fetchPriority="high"
                decoding="sync"
                className="hero-sunrise-bg h-full w-full will-change-transform"
                style={{
                  transform: `scale(${photoScale.toFixed(4)})`,
                }}
              />
            )}
          </div>

          {/* Subtle edge-only contrast scrims preserving full sunrise light, clouds, and mountain colors */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(8,14,26,0.16) 0%, rgba(8,14,26,0) 24%, rgba(8,14,26,0) 74%, rgba(5,10,20,0.24) 100%)',
            }}
          />

          {/* Ambient GPU-composited moving clouds activated once initial loading completes */}
          {cloudsActive && (
            <div className="hero-ambient-clouds-enter pointer-events-none absolute inset-0 overflow-hidden">
              {HERO_AMBIENT_CLOUD_BANDS.map((band) => (
                <AmbientCloudBandLayer key={band.id} band={band} />
              ))}
            </div>
          )}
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
              className="pointer-events-none absolute -inset-x-16 -inset-y-6 -z-10 rounded-full"
              style={{
                background:
                  'radial-gradient(ellipse 60% 56% at 50% 52%, rgba(7,16,34,0.24) 0%, rgba(7,16,34,0.09) 54%, rgba(7,16,34,0) 82%)',
              }}
              aria-hidden="true"
            />
            <ResponsivePicture
              src="/brand/grace-srk-logo-transparent.png"
              alt="GRACE SRK Builders & Developers"
              sizes="(max-width: 640px) 84vw, (max-width: 1024px) 52vw, 540px"
              fetchPriority="high"
              className="h-auto max-h-[34vh] w-[min(84vw,360px)] object-contain drop-shadow-[0_10px_28px_rgba(0,0,0,0.55)] sm:max-h-[36vh] sm:w-[min(52vw,440px)] lg:max-h-[38vh] lg:w-[min(37vw,490px)] xl:max-h-[40vh] xl:w-[min(34vw,540px)]"
            />

            <div
              aria-hidden="true"
              className="mt-2.5 h-[1.5px] w-28 bg-gradient-to-r from-transparent via-[#F5C542] to-transparent shadow-[0_0_10px_rgba(245,197,66,0.55)] sm:mt-3 sm:w-36 lg:w-44"
            />

            <p className="mt-2 font-display text-[23px] leading-snug font-medium italic tracking-wide text-white drop-shadow-[0_2px_14px_rgba(0,0,0,0.9)] sm:mt-2.5 sm:text-[31px] lg:text-[36px] xl:text-[42px]">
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
              {scrollLabel}
            </span>
          </button>
        </div>
      )}
    </>
  );
});
