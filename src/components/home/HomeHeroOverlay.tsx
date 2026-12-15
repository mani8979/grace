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
              alt="Aerial view of lush green mountains and winding river at golden sunrise"
              className="h-full w-full object-cover object-center will-change-transform"
              style={{
                transform: `scale(${photoScale.toFixed(4)})`,
              }}
            />
          </div>

          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(5,5,5,0.28) 0%, rgba(5,5,5,0.0) 24%, rgba(5,5,5,0.0) 64%, rgba(5,5,5,0.58) 100%)',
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
          className={`pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-between px-6 pb-8 pt-24 text-center sm:pb-10 sm:pt-28 ${
            scrollProgress < 0.01 ? 'hero-brand-reveal' : ''
          }`}
          style={{
            opacity: heroVisibility,
            transform: `translateY(${((1 - heroVisibility) * -22).toFixed(1)}px)`,
          }}
        >
          {/* Upper-Middle Original Colored Logo (transparent, subtle soft backlight glow only) */}
          <div className="mt-4 flex flex-col items-center sm:mt-8">
            <div className="relative flex items-center justify-center px-4 py-2">
              <div
                className="pointer-events-none absolute inset-0 -z-10 scale-125"
                style={{
                  background:
                    'radial-gradient(ellipse 52% 48% at 50% 50%, rgba(255,255,255,0.56) 0%, rgba(255,255,255,0.22) 45%, rgba(255,255,255,0) 76%)',
                  filter: 'blur(14px)',
                }}
              />
              <img
                src="/brand/logo-stacked-color.png"
                alt="GRACE SRK Builders & Developers"
                className="h-32 w-auto object-contain sm:h-40"
                style={{
                  filter: 'drop-shadow(0 4px 16px rgba(0, 0, 0, 0.28))',
                }}
              />
            </div>

            <div className="mt-5 h-px w-20 bg-gradient-to-r from-transparent via-white/85 to-transparent" />

            <p className="mt-3.5 font-display text-2xl font-medium italic tracking-wide text-white drop-shadow-[0_3px_14px_rgba(0,0,0,0.85)] sm:text-3xl">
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
