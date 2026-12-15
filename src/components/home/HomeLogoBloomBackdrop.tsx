interface HomeLogoBloomBackdropProps {
  intensity?: number;
}

/**
 * Pure CSS GPU-composited radial white bloom strictly localized behind the GRACE SRK logo on #000000.
 */
export function HomeLogoBloomBackdrop({ intensity = 1 }: HomeLogoBloomBackdropProps) {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden bg-[#000000]">
      <div
        className="h-[420px] w-[460px] max-w-[90vw] rounded-full"
        style={{
          opacity: intensity,
          background:
            'radial-gradient(ellipse 50% 46% at 50% 50%, rgba(255,255,255,0.58) 0%, rgba(255,255,255,0.30) 32%, rgba(240,248,255,0.09) 60%, rgba(0,0,0,0) 85%)',
          filter: 'blur(20px)',
        }}
      />
    </div>
  );
}
