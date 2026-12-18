import { useId } from 'react';
import { Tag } from 'lucide-react';

interface CloudOfferTagProps {
  label: string;
  size?: 'xs' | 'sm' | 'md';
  uppercase?: boolean;
  showIcon?: boolean;
  className?: string;
}

/**
 * Miniature volumetric sky-cloud offer tag badge using a unique SVG gradient ID,
 * matching the signature Offer Cloud silhouette across property cards and highlights.
 */
export function CloudOfferTag({
  label,
  size = 'sm',
  uppercase = true,
  showIcon = true,
  className = '',
}: CloudOfferTagProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `cloud-offer-tag-grad-${uid}`;

  const paddingCls =
    size === 'xs'
      ? 'px-3.5 pt-2 pb-1.5 text-[10px]'
      : size === 'md'
        ? 'px-5 pt-3 pb-2 text-[12px]'
        : 'px-4 pt-2.5 pb-1.5 text-[10.5px] sm:text-[11px]';

  const iconCls = size === 'xs' ? 'h-2.5 w-2.5' : size === 'md' ? 'h-3.5 w-3.5' : 'h-3 w-3';
  const positionCls = /\b(absolute|fixed|sticky|static)\b/.test(className) ? '' : 'relative';

  return (
    <span
      title={label}
      className={`${positionCls} inline-flex max-w-full items-center justify-center ${paddingCls} ${className}`.trim()}
    >
      <svg
        viewBox="0 0 600 240"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_6px_14px_rgba(18,100,160,0.22)]"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="68%" stopColor="#F5FAFF" />
            <stop offset="100%" stopColor="#E6F3FE" />
          </linearGradient>
        </defs>
        <path
          d="M118 206 C64 206 24 176 24 134 C24 98 52 71 92 67 C106 32 146 12 192 16 C220 4 256 2 292 14 C324 2 372 4 402 22 C442 18 480 42 488 74 C538 78 576 106 576 142 C576 180 536 206 476 206 C446 214 404 214 374 206 C334 216 276 216 236 206 C198 216 150 214 118 206 Z"
          fill={`url(#${gradId})`}
          stroke="#BAE6FD"
          strokeWidth="6"
          strokeLinejoin="round"
        />
      </svg>

      <span
        className={`relative z-10 inline-flex max-w-[165px] items-center gap-1 font-heading font-bold tracking-[0.06em] text-[#172B42] ${
          uppercase ? 'uppercase' : ''
        }`}
      >
        {showIcon && <Tag className={`${iconCls} shrink-0 text-[#C25E00]`} />}
        <span className="truncate">{label}</span>
      </span>
    </span>
  );
}
