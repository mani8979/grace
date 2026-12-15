interface HomeLogoBloomBackdropProps {
  intensity?: number;
}

/**
 * Pure CSS GPU-composited deep blue/cyan radial aura localized behind the transparent GRACE SRK logo on #000000.
 */
export function HomeLogoBloomBackdrop({ intensity = 1 }: HomeLogoBloomBackdropProps) {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden bg-[#000000]">
      <div
        className="h-[460px] w-[620px] max-w-[92vw] rounded-full"
        style={{
          opacity: intensity,
          background:
            'radial-gradient(ellipse 52% 48% at 50% 50%, rgba(20,90,190,0.42) 0%, rgba(49,198,232,0.18) 38%, rgba(10,28,64,0.08) 64%, rgba(0,0,0,0) 86%)',
          filter: 'blur(26px)',
        }}
      />
    </div>
  );
}
