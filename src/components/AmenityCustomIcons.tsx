import { useId, type ReactNode } from 'react';

export interface AmenitySvgProps {
  className?: string;
}

function AmenitySvgShell({
  className,
  children,
}: AmenitySvgProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** Perspective CC / black-top avenue road flanked by 6 avenue trees. */
export function RoadAvenueSvg({ className }: AmenitySvgProps) {
  return (
    <AmenitySvgShell className={className}>
      {/* Road surface trapezoid & ground curbs */}
      <polygon points="9.2,5 14.8,5 19.2,20 4.8,20" strokeWidth={1.45} />
      <line x1="10.4" y1="5" x2="7.2" y2="20" strokeWidth={1.1} />
      <line x1="13.6" y1="5" x2="16.8" y2="20" strokeWidth={1.1} />
      {/* Center dashed lane divider */}
      <path d="M12 6.8v2.1M12 10.6v2.5M12 14.8v3.3" strokeWidth={1.4} />
      {/* Top avenue trees */}
      <circle cx="6.9" cy="5.5" r="1.15" fill="currentColor" stroke="none" />
      <line x1="6.9" y1="6.6" x2="6.9" y2="8.1" strokeWidth={1.05} />
      <circle cx="17.1" cy="5.5" r="1.15" fill="currentColor" stroke="none" />
      <line x1="17.1" y1="6.6" x2="17.1" y2="8.1" strokeWidth={1.05} />
      {/* Middle avenue trees */}
      <circle cx="5.1" cy="9.6" r="1.4" fill="currentColor" stroke="none" />
      <line x1="5.1" y1="11.0" x2="5.1" y2="12.9" strokeWidth={1.15} />
      <circle cx="18.9" cy="9.6" r="1.4" fill="currentColor" stroke="none" />
      <line x1="18.9" y1="11.0" x2="18.9" y2="12.9" strokeWidth={1.15} />
      {/* Foreground avenue trees */}
      <circle cx="3.1" cy="14.2" r="1.7" fill="currentColor" stroke="none" />
      <line x1="3.1" y1="15.8" x2="3.1" y2="18.3" strokeWidth={1.25} />
      <circle cx="20.9" cy="14.2" r="1.7" fill="currentColor" stroke="none" />
      <line x1="20.9" y1="15.8" x2="20.9" y2="18.3" strokeWidth={1.25} />
    </AmenitySvgShell>
  );
}

/** Multi-scalloped official approval / registration rosette seal with checkmark. */
export function ApprovalSealSvg({ className }: AmenitySvgProps) {
  return (
    <AmenitySvgShell className={className}>
      <path d="M12 2.4c.7 0 1.2.7 1.8.9s1.4-.2 2 .2.6 1.2 1.1 1.7 1.4.5 1.7 1.1-.1 1.4.2 2 .9 1.1.9 1.8-.6 1.2-.9 1.8.1 1.4-.2 2-1.1.7-1.7 1.1-.5 1.4-1.1 1.7-1.4-.1-2 .2-1.1.9-1.8.9-1.2-.6-1.8-.9-1.4.2-2-.2-.6-1.2-1.1-1.7-1.4-.5-1.7-1.1.1-1.4-.2-2-.9-1.1-.9-1.8.6-1.2.9-1.8-.1-1.4.2-2 1.1-.7 1.7-1.1.5-1.4 1.1-1.7 1.4.1 2-.2.9-.9 1.8-.9Z" />
      <circle cx="12" cy="12" r="5.3" strokeWidth={1.4} />
      <path d="M9.6 12.1l1.7 1.7 3.5-3.6" strokeWidth={1.75} />
    </AmenitySvgShell>
  );
}

/** 24x7 security guard officer bust with peaked cap and uniform collar. */
export function SecurityGuardSvg({ className }: AmenitySvgProps) {
  const capMaskId = useId();
  return (
    <AmenitySvgShell className={className}>
      <defs>
        <mask id={capMaskId}>
          <rect x="0" y="0" width="24" height="24" fill="white" />
          <rect x="11.2" y="5.1" width="1.6" height="1.2" rx="0.4" fill="black" />
        </mask>
      </defs>
      {/* Peaked cap & brim with true transparent emblem cutout */}
      <path
        d="M7.8 6.5c.8-2.3 7.6-2.3 8.4 0l-.5 1.6H8.3Z"
        fill="currentColor"
        stroke="none"
        mask={`url(#${capMaskId})`}
      />
      <path d="M7.6 8.1h8.8" strokeWidth={1.6} />
      {/* Face & sunglasses visor */}
      <path d="M9 8.8v2.1a3 3 0 0 0 6 0V8.8" strokeWidth={1.5} />
      <path d="M9.3 9.7h2.2v1.2H9.3zm3.2 0h2.2v1.2h-2.2z" fill="currentColor" stroke="none" />
      {/* Uniform shoulders, lapels & tie */}
      <path d="M4.8 20.5a7.2 5.4 0 0 1 14.4 0Z" strokeWidth={1.5} />
      <path d="M9.4 15.3 12 18.2l2.6-2.9" strokeWidth={1.3} />
      <path d="M12 16.7v3.6" strokeWidth={1.4} />
    </AmenitySvgShell>
  );
}

/** Designer heritage street lamp post on pedestal base. */
export function StreetLightSvg({ className }: AmenitySvgProps) {
  return (
    <AmenitySvgShell className={className}>
      <line x1="12" y1="2.2" x2="12" y2="3.4" strokeWidth={1.5} />
      <polygon points="8.6,5.5 15.4,5.5 13.7,3.6 10.3,3.6" fill="currentColor" stroke="none" />
      <polygon points="9.4,5.5 14.6,5.5 13.6,9.7 10.4,9.7" strokeWidth={1.5} />
      <line x1="12" y1="6.4" x2="12" y2="8.8" strokeWidth={1.1} />
      <line x1="10.2" y1="10.6" x2="13.8" y2="10.6" strokeWidth={1.4} />
      <line x1="12" y1="9.7" x2="12" y2="19.6" strokeWidth={1.75} />
      <path d="M9.2 19.6h5.6l.6 1.8H8.6Z" fill="currentColor" stroke="none" />
      <line x1="7.5" y1="21.4" x2="16.5" y2="21.4" strokeWidth={1.5} />
    </AmenitySvgShell>
  );
}

/** Grand arched double entrance gate with wrought-iron vertical bars and piers. */
export function EntranceGateSvg({ className }: AmenitySvgProps) {
  return (
    <AmenitySvgShell className={className}>
      {/* Left & right gate piers */}
      <rect x="2.5" y="10" width="2" height="10" rx="0.4" fill="currentColor" stroke="none" />
      <rect x="19.5" y="10" width="2" height="10" rx="0.4" fill="currentColor" stroke="none" />
      {/* Arched left gate wing */}
      <path d="M5.5 19.5v-8.8c1.9-3.6 4.4-4.2 5.9-3.2v12H5.5Z" strokeWidth={1.45} />
      <line x1="7.5" y1="8.7" x2="7.5" y2="19.5" strokeWidth={1.1} />
      <line x1="9.5" y1="7.4" x2="9.5" y2="19.5" strokeWidth={1.1} />
      {/* Arched right gate wing */}
      <path d="M12.6 19.5v-12c1.5-1 4-.4 5.9 3.2v8.8h-5.9Z" strokeWidth={1.45} />
      <line x1="14.5" y1="7.4" x2="14.5" y2="19.5" strokeWidth={1.1} />
      <line x1="16.5" y1="8.7" x2="16.5" y2="19.5" strokeWidth={1.1} />
      {/* Horizontal lock bars */}
      <line x1="5.5" y1="15.2" x2="11.4" y2="15.2" strokeWidth={1.2} />
      <line x1="12.6" y1="15.2" x2="18.5" y2="15.2" strokeWidth={1.2} />
      <line x1="2" y1="20" x2="22" y2="20" strokeWidth={1.5} />
    </AmenitySvgShell>
  );
}

/** Landscaped park & garden open spaces with canopy trees and park bench. */
export function ParkGardenSvg({ className }: AmenitySvgProps) {
  return (
    <AmenitySvgShell className={className}>
      {/* Main tall tree on left */}
      <path d="M7.5 11.8a3.2 3.2 0 1 1 3.4-5.2 2.7 2.7 0 0 1 1.1 5.2Z" fill="currentColor" stroke="none" />
      <line x1="7.8" y1="11.5" x2="7.8" y2="19.5" strokeWidth={1.5} />
      {/* Secondary canopy on right */}
      <circle cx="17.2" cy="8.8" r="2.3" fill="currentColor" stroke="none" />
      <line x1="17.2" y1="11" x2="17.2" y2="19.5" strokeWidth={1.35} />
      {/* Park bench */}
      <line x1="10.2" y1="14.8" x2="18.6" y2="14.8" strokeWidth={1.4} />
      <rect x="9.8" y="16.2" width="9.2" height="1.4" rx="0.4" fill="currentColor" stroke="none" />
      <line x1="10.8" y1="17.6" x2="10.8" y2="19.5" strokeWidth={1.25} />
      <line x1="18" y1="17.6" x2="18" y2="19.5" strokeWidth={1.25} />
      <line x1="3" y1="19.8" x2="21" y2="19.8" strokeWidth={1.5} />
    </AmenitySvgShell>
  );
}

/** Bold rainwater harvesting droplet with clean specular cutout crescent. */
export function RainWaterDropletSvg({ className }: AmenitySvgProps) {
  const dropMaskId = useId();
  return (
    <AmenitySvgShell className={className}>
      <defs>
        <mask id={dropMaskId}>
          <rect x="0" y="0" width="24" height="24" fill="white" />
          <path
            d="M9.6 14.8a2.8 2.8 0 0 0 2.6 2.7"
            stroke="black"
            strokeWidth={1.7}
            strokeLinecap="round"
            fill="none"
          />
        </mask>
      </defs>
      <path
        d="M12 2.8C12 2.8 18.4 10.2 18.4 14.7A6.4 6.4 0 1 1 5.6 14.7C5.6 10.2 12 2.8 12 2.8Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={1.2}
        mask={`url(#${dropMaskId})`}
      />
    </AmenitySvgShell>
  );
}

/** Fitness / space for GYM dumbbell icon. */
export function GymDumbbellSvg({ className }: AmenitySvgProps) {
  return (
    <AmenitySvgShell className={className}>
      <rect x="2.2" y="9.2" width="2.2" height="5.6" rx="0.9" fill="currentColor" stroke="none" />
      <rect x="5" y="7" width="2.8" height="10" rx="1.2" strokeWidth={1.65} />
      <line x1="7.8" y1="12" x2="16.2" y2="12" strokeWidth={2.2} />
      <rect x="16.2" y="7" width="2.8" height="10" rx="1.2" strokeWidth={1.65} />
      <rect x="19.6" y="9.2" width="2.2" height="5.6" rx="0.9" fill="currentColor" stroke="none" />
    </AmenitySvgShell>
  );
}

/** Underground / open drainage culvert pipe discharging over wavy water lines. */
export function DrainageSystemSvg({ className }: AmenitySvgProps) {
  return (
    <AmenitySvgShell className={className}>
      {/* Horizontal pipe & circular mouth */}
      <path d="M3 4.8h6.2a2.2 3.2 0 1 1 0 6.4H3" strokeWidth={1.5} />
      <ellipse cx="9.2" cy="8" rx="1.9" ry="3.1" strokeWidth={1.35} />
      {/* Flowing water arcs */}
      <path d="M10.2 8.2c2.5 0 3.7 1.8 3.8 5" strokeWidth={1.45} />
      <path d="M10.2 10.4c1.5.2 2.2 1.2 2.3 2.9" strokeWidth={1.25} strokeDasharray="1.8 1.8" />
      {/* Twin drainage waves */}
      <path d="M3.2 16.5c1.5-1.2 2.9-1.2 4.4 0s2.9 1.2 4.4 0 2.9-1.2 4.4 0 2.9 1.2 4.4 0" strokeWidth={1.55} />
      <path d="M3.2 19.8c1.5-1.2 2.9-1.2 4.4 0s2.9 1.2 4.4 0 2.9-1.2 4.4 0 2.9 1.2 4.4 0" strokeWidth={1.55} />
    </AmenitySvgShell>
  );
}

/** Underground / metered water supply faucet tap with water drop. */
export function WaterTapSvg({ className }: AmenitySvgProps) {
  return (
    <AmenitySvgShell className={className}>
      {/* Top valve T-handle */}
      <line x1="9" y1="4.2" x2="17" y2="4.2" strokeWidth={1.7} />
      <line x1="13" y1="4.2" x2="13" y2="7.5" strokeWidth={1.6} />
      {/* Mounting wall collar & faucet body */}
      <line x1="19.5" y1="7.5" x2="19.5" y2="14" strokeWidth={1.75} />
      <path d="M19.5 9.2h-8.2c-2.6 0-3.8 1.3-3.8 3.8v1" strokeWidth={1.6} />
      <path d="M19.5 12.4h-7.8c-.9 0-1.3.4-1.3 1.2v.4H7.5" strokeWidth={1.5} />
      <line x1="6.4" y1="14.2" x2="11.2" y2="14.2" strokeWidth={1.55} />
      {/* Water droplet */}
      <path
        d="M8.8 16.5s2.1 2.2 2.1 3.4a2.1 2.1 0 1 1-4.2 0c0-1.2 2.1-3.4 2.1-3.4Z"
        fill="currentColor"
        stroke="none"
      />
    </AmenitySvgShell>
  );
}

/** Precast concrete / brick perimeter compound wall with capped pillars. */
export function CompoundWallSvg({ className }: AmenitySvgProps) {
  return (
    <AmenitySvgShell className={className}>
      {/* Left, center, and right capped wall piers */}
      <rect x="2.8" y="6.5" width="3.2" height="12.5" rx="0.4" strokeWidth={1.5} />
      <line x1="2.2" y1="6.5" x2="6.6" y2="6.5" strokeWidth={1.6} />
      <rect x="10.4" y="6.5" width="3.2" height="12.5" rx="0.4" strokeWidth={1.5} />
      <line x1="9.8" y1="6.5" x2="14.2" y2="6.5" strokeWidth={1.6} />
      <rect x="18" y="6.5" width="3.2" height="12.5" rx="0.4" strokeWidth={1.5} />
      <line x1="17.4" y1="6.5" x2="21.8" y2="6.5" strokeWidth={1.6} />
      {/* Precast horizontal wall panels */}
      <line x1="6" y1="9.2" x2="10.4" y2="9.2" strokeWidth={1.5} />
      <line x1="6" y1="12.4" x2="10.4" y2="12.4" strokeWidth={1.2} />
      <line x1="6" y1="15.6" x2="10.4" y2="15.6" strokeWidth={1.2} />
      <line x1="13.6" y1="9.2" x2="18" y2="9.2" strokeWidth={1.5} />
      <line x1="13.6" y1="12.4" x2="18" y2="12.4" strokeWidth={1.2} />
      <line x1="13.6" y1="15.6" x2="18" y2="15.6" strokeWidth={1.2} />
      {/* Ground line */}
      <line x1="2" y1="19" x2="22" y2="19" strokeWidth={1.6} />
    </AmenitySvgShell>
  );
}
