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
  // Cloud-immersion transition directly from Hero sunrise photo into Visakhapatnam lands (no global pullback)
  const enterT = Math.max(0, Math.min(1, (scrollProgress - HERO_SCROLL_PROGRESS) / 0.48));
  const exitT = Math.max(0, Math.min(1, (scrollProgress - 0.5) / 0.4));

  // Hero photo stays visible while clouds rush in, then swaps cleanly to Visakhapatnam behind the thick cloud peak
  const photoOpacity =
    scrollProgress <= 0.48
      ? Math.max(0, 1 - Math.pow(enterT, 2.2) * 0.85)
      : Math.max(0, 0.15 * (1 - exitT * 2.5));
  const photoScale = 1.0 + Math.min(1, scrollProgress / 0.55) * 0.28;

  // Volumetric cloud canopy peaks smoothly around p = 0.44..0.54, then parts outward revealing the lands
  const smoothstep = (x: number) => {
    const t = Math.max(0, Math.min(1, x));
    return t * t * (3 - 2 * t);
  };
  const cloudIn = smoothstep((scrollProgress - 0.04) / 0.38);
  const cloudOut = smoothstep((scrollProgress - 0.52) / 0.36);
  const cloudDensity = Math.max(0, Math.min(1, cloudIn * (1 - cloudOut)));
  const cloudScale = 1.0 + enterT * 0.24 + exitT * 0.55;
  const cloudPartLeftX = -exitT * 38;
  const cloudPartRightX = exitT * 38;

  if (photoOpacity <= 0.01 && heroVisibility <= 0.01 && cloudDensity <= 0.01) return null;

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
        </div>
      )}

      {/* Full-viewport sunlit cloud immersion veil bridging Hero directly into Visakhapatnam lands */}
      {cloudDensity > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0 z-[15] overflow-hidden"
          style={{ opacity: cloudDensity }}
          aria-hidden="true"
        >
          {/* Solid atmospheric cloud core so the map swap beneath is completely seamless */}
          <div
            className="absolute inset-0"
            style={{
              opacity: Math.max(0, Math.min(1, Math.pow(cloudDensity, 1.35))),
              background:
                'linear-gradient(180deg, rgba(226,238,252,0.96) 0%, rgba(246,248,252,0.99) 42%, rgba(252,243,234,0.98) 72%, rgba(220,232,246,0.95) 100%)',
            }}
          />

          {/* Left parting sunlit cloud bank */}
          <div
            className="absolute -inset-x-[15%] -top-[10%] h-[78%] will-change-transform"
            style={{
              transform: `translate3d(${cloudPartLeftX.toFixed(1)}%, ${(exitT * -14).toFixed(1)}%, 0) scale(${cloudScale.toFixed(3)})`,
              background:
                'radial-gradient(ellipse 68% 58% at 32% 48%, rgba(255,255,255,0.98) 0%, rgba(240,246,255,0.88) 42%, rgba(215,230,248,0.45) 72%, rgba(215,230,248,0) 100%)',
            }}
          />

          {/* Right parting warm-horizon cloud bank */}
          <div
            className="absolute -inset-x-[15%] -bottom-[10%] h-[80%] will-change-transform"
            style={{
              transform: `translate3d(${cloudPartRightX.toFixed(1)}%, ${(exitT * 16).toFixed(1)}%, 0) scale(${cloudScale.toFixed(3)})`,
              background:
                'radial-gradient(ellipse 72% 60% at 68% 56%, rgba(255,252,246,0.98) 0%, rgba(252,239,226,0.86) 44%, rgba(226,236,248,0.42) 74%, rgba(226,236,248,0) 100%)',
            }}
          />

          {/* Textured drifting fBM cloud wisps sweeping across the lens */}
          <div
            className="absolute inset-x-0 top-[6%] h-[58%] opacity-80 will-change-transform"
            style={{
              transform: `scale(${(1.0 + enterT * 0.25 + exitT * 0.35).toFixed(3)})`,
            }}
          >
            <div className="hero-cloud-upper absolute inset-y-0 left-0 w-[200%]" />
          </div>
          <div
            className="absolute inset-x-0 bottom-[2%] h-[62%] opacity-85 will-change-transform"
            style={{
              transform: `scale(${(1.0 + enterT * 0.22 + exitT * 0.4).toFixed(3)})`,
            }}
          >
            <div className="hero-cloud-valley absolute inset-y-0 left-0 w-[200%]" />
          </div>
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
