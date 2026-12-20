import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, AlertCircle, ArrowRight } from 'lucide-react';
import { siteConfig, type SocialLinkConfig } from '../config/siteConfig';
import { useSiteData } from '../context/SiteDataContext';
import { useWhatsApp } from './WhatsAppWidget';

export type SocialChannelId = 'WhatsApp' | 'LinkedIn' | 'YouTube' | 'Facebook' | 'Instagram';

const ORDERED_SOCIAL_PLATFORMS: readonly SocialLinkConfig['platform'][] = [
  'LinkedIn',
  'YouTube',
  'Facebook',
  'Instagram',
];

export function WhatsAppBrandIcon({
  className = 'h-5 w-5',
  monochrome = false,
}: {
  className?: string;
  monochrome?: boolean;
}) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect width="24" height="24" rx="6" fill={monochrome ? '#FFFFFF' : '#25D366'} />
      <path
        fill={monochrome ? '#0B0F14' : '#FFFFFF'}
        d="M12.02 4.5A7.46 7.46 0 0 0 4.56 11.9c0 1.48.44 2.9 1.27 4.1L4.5 19.5l3.64-.95a7.5 7.5 0 0 0 3.88 1.07h.01a7.46 7.46 0 0 0 7.47-7.45A7.46 7.46 0 0 0 12.02 4.5Zm4.34 10.6c-.18.51-.91.93-1.49 1.05-.39.08-.91.15-2.64-.57-2.21-.92-3.64-3.17-3.75-3.32-.11-.14-.9-1.19-.9-2.27 0-1.08.56-1.61.77-1.83.2-.22.44-.27.58-.27.15 0 .29 0 .42.01.14.01.32-.05.5.38.18.44.63 1.54.68 1.65.06.11.09.24.02.38-.07.15-.11.24-.22.37-.11.13-.23.29-.33.39-.11.11-.22.23-.1.45.13.22.56.93 1.21 1.5.83.74 1.53.97 1.75 1.08.22.11.35.09.48-.05.13-.15.55-.64.7-.86.14-.22.29-.18.49-.11.2.07 1.28.6 1.5.71.22.11.36.17.42.26.05.09.05.53-.13 1.04Z"
      />
    </svg>
  );
}

function LinkedInBrandIcon({
  className = 'h-5 w-5',
  monochrome = false,
}: {
  className?: string;
  monochrome?: boolean;
}) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect width="24" height="24" rx="5" fill={monochrome ? '#FFFFFF' : '#0A66C2'} />
      <path
        fill={monochrome ? '#0B0F14' : '#FFFFFF'}
        d="M7.53 9.75H4.97v8.28h2.56V9.75ZM6.25 5.64a1.48 1.48 0 1 0 0 2.97 1.48 1.48 0 0 0 0-2.97Zm12.78 7.56c0-2.42-1.29-3.65-3.17-3.65-1.46 0-2.12.8-2.49 1.37v-1.17h-2.55c.03.75 0 8.28 0 8.28h2.55v-4.63c0-.25.02-.5.09-.67.2-.5.66-1.01 1.43-1.01 1.01 0 1.41.76 1.41 1.88v4.43h2.56l.17-4.83Z"
      />
    </svg>
  );
}

function YouTubeBrandIcon({
  className = 'h-5 w-5',
  monochrome = false,
}: {
  className?: string;
  monochrome?: boolean;
}) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect width="24" height="24" rx="6" fill={monochrome ? '#FFFFFF' : '#FF0000'} />
      <path
        fill={monochrome ? '#0B0F14' : '#FFFFFF'}
        d="M18.67 8.43a1.76 1.76 0 0 0-1.24-1.25C16.34 6.88 12 6.88 12 6.88s-4.34 0-5.43.3a1.76 1.76 0 0 0-1.24 1.25c-.29 1.1-.29 3.4-.29 3.4s0 2.3.29 3.4c.16.61.63 1.08 1.24 1.25 1.09.29 5.43.29 5.43.29s4.34 0 5.43-.29c.61-.17 1.08-.64 1.24-1.25.29-1.1.29-3.4.29-3.4s0-2.3-.29-3.4Zm-8.06 5.51V9.73l3.68 2.11-3.68 2.1Z"
      />
    </svg>
  );
}

function FacebookBrandIcon({
  className = 'h-5 w-5',
  monochrome = false,
}: {
  className?: string;
  monochrome?: boolean;
}) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect width="24" height="24" rx="6" fill={monochrome ? '#FFFFFF' : '#1877F2'} />
      <path
        fill={monochrome ? '#0B0F14' : '#FFFFFF'}
        d="M15.12 12.92l.43-2.81h-2.7V8.28c0-.77.38-1.52 1.59-1.52h1.23V4.36s-1.11-.19-2.18-.19c-2.23 0-3.68 1.35-3.68 3.79v2.15H7.34v2.81h2.47V19.7h3.04v-6.78h2.27Z"
      />
    </svg>
  );
}

function InstagramBrandIcon({
  className = 'h-5 w-5',
  monochrome = false,
}: {
  className?: string;
  monochrome?: boolean;
}) {
  const gradId = useId();
  const fg = monochrome ? '#0B0F14' : '#FFFFFF';
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      {!monochrome && (
        <defs>
          <radialGradient id={gradId} cx="30%" cy="107%" r="150%">
            <stop offset="0%" stopColor="#FDF497" />
            <stop offset="5%" stopColor="#FDF497" />
            <stop offset="45%" stopColor="#FD5949" />
            <stop offset="60%" stopColor="#D6249F" />
            <stop offset="90%" stopColor="#285AEB" />
          </radialGradient>
        </defs>
      )}
      <rect width="24" height="24" rx="6" fill={monochrome ? '#FFFFFF' : `url(#${gradId})`} />
      <rect
        x="5.35"
        y="5.35"
        width="13.3"
        height="13.3"
        rx="3.8"
        fill="none"
        stroke={fg}
        strokeWidth="1.65"
      />
      <circle cx="12" cy="12" r="3.15" fill="none" stroke={fg} strokeWidth="1.65" />
      <circle cx="16.1" cy="7.9" r="1.05" fill={fg} />
    </svg>
  );
}

function renderBrandIcon(channel: SocialChannelId, monochrome = false, compact = false) {
  const sizeCls = compact ? 'h-[15px] w-[15px] shrink-0' : 'h-[18px] w-[18px] shrink-0';
  switch (channel) {
    case 'WhatsApp':
      return <WhatsAppBrandIcon className={sizeCls} monochrome={monochrome} />;
    case 'LinkedIn':
      return <LinkedInBrandIcon className={sizeCls} monochrome={monochrome} />;
    case 'YouTube':
      return <YouTubeBrandIcon className={sizeCls} monochrome={monochrome} />;
    case 'Facebook':
      return <FacebookBrandIcon className={sizeCls} monochrome={monochrome} />;
    case 'Instagram':
      return <InstagramBrandIcon className={sizeCls} monochrome={monochrome} />;
  }
}

function normalizeExternalSocialUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return trimmed.includes('.') ? `https://${trimmed}` : null;
}

interface SocialChannelButtonsProps {
  variant?: 'light' | 'dark';
  monochrome?: boolean;
  compact?: boolean;
  whatsappMessage?: string;
}

export function SocialChannelButtons({
  variant = 'light',
  monochrome = false,
  compact = false,
  whatsappMessage,
}: SocialChannelButtonsProps) {
  const { settings } = useSiteData();
  const { openWhatsApp } = useWhatsApp();
  const [pendingChannel, setPendingChannel] = useState<SocialLinkConfig['platform'] | null>(null);

  const socialSource = settings?.contact?.socialLinks || siteConfig.socialLinks;
  const activeWhatsappMsg =
    whatsappMessage ||
    settings?.contact?.whatsappDefaultMessage ||
    siteConfig.whatsapp.defaultMessage;

  const urlByPlatform = new Map<SocialLinkConfig['platform'], string | null>();
  for (const item of socialSource) {
    urlByPlatform.set(item.platform, normalizeExternalSocialUrl(item.url));
  }

  const pillCls =
    variant === 'dark'
      ? monochrome
        ? `inline-flex ${compact ? 'min-h-[30px] gap-1.5 px-2.5 py-1 text-[11px]' : 'min-h-[40px] gap-2 px-3 py-1.5 text-[12px] sm:min-h-[36px]'} items-center rounded-full border border-white/20 bg-white/[0.06] font-medium text-white/95 transition-all hover:border-white/50 hover:bg-white/15 hover:text-white active:scale-[0.98] cursor-pointer`
        : `inline-flex ${compact ? 'min-h-[30px] gap-1.5 px-2.5 py-1 text-[11px]' : 'min-h-[40px] gap-2 px-3 py-1.5 text-[12px] sm:min-h-[36px]'} items-center rounded-full border border-white/15 bg-white/[0.06] font-medium text-white/90 transition-all hover:border-[#31C6E8]/60 hover:bg-white/15 hover:text-white active:scale-[0.98] cursor-pointer`
      : `inline-flex ${compact ? 'min-h-[30px] gap-1.5 px-2.5 py-1 text-[11.5px]' : 'min-h-[40px] gap-2 px-3 py-1.5 text-[12.5px] sm:min-h-[36px]'} items-center rounded-full border border-[#E2E8EF] bg-[#F7F9FB] font-medium text-[#1C2733] transition-all hover:border-[#1264A0]/50 hover:bg-white hover:shadow-xs active:scale-[0.98] cursor-pointer`;

  return (
    <>
      <div className={`flex flex-wrap items-center ${compact ? 'gap-1.5' : 'gap-2'}`} role="group" aria-label="Social Media & Messaging Channels">
        <button
          type="button"
          onClick={() => openWhatsApp(activeWhatsappMsg, 'Footer WhatsApp Channel')}
          aria-label="WhatsApp"
          className={pillCls}
        >
          {renderBrandIcon('WhatsApp', monochrome, compact)}
          <span>WhatsApp</span>
        </button>

        {ORDERED_SOCIAL_PLATFORMS.map((platform) => {
          const href = urlByPlatform.get(platform) || null;
          if (href) {
            return (
              <a
                key={platform}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={platform}
                className={pillCls}
              >
                {renderBrandIcon(platform, monochrome, compact)}
                <span>{platform}</span>
              </a>
            );
          }

          return (
            <button
              key={platform}
              type="button"
              onClick={() => setPendingChannel(platform)}
              aria-label={platform}
              className={pillCls}
            >
              {renderBrandIcon(platform, monochrome, compact)}
              <span>{platform}</span>
            </button>
          );
        })}
      </div>

      {pendingChannel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="social-channel-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2733]/65 p-4"
          onClick={() => setPendingChannel(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#E2E8EF] bg-white text-[#1C2733] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E8EF] px-6 pt-5 pb-4">
              <div className="flex items-center gap-3">
                {renderBrandIcon(pendingChannel)}
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                    Official Channel
                  </p>
                  <h3
                    id="social-channel-dialog-title"
                    className="font-heading text-lg font-semibold text-[#1C2733]"
                  >
                    Grace SRK on {pendingChannel}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingChannel(null)}
                aria-label="Close social channel notice"
                className="cursor-pointer p-1.5 text-[#55565A] hover:text-[#1C2733]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <div className="flex items-start gap-3 rounded-lg border border-[#E2E8EF] bg-[#F7F9FB] p-4">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#1264A0]" />
                <p className="text-[13px] leading-relaxed text-[#55565A]">
                  Our official {pendingChannel} link is being connected in Website Content settings.
                  In the meantime, reach our Visakhapatnam team directly via WhatsApp or the Contact desk.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const msg = activeWhatsappMsg;
                    setPendingChannel(null);
                    openWhatsApp(msg, `Footer ${pendingChannel} Enquiry`);
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#1264A0] px-4 py-2 text-[13px] font-semibold text-[#1264A0] transition-colors hover:bg-[#1264A0] hover:text-white"
                >
                  <WhatsAppBrandIcon className="h-4 w-4" />
                  WhatsApp Desk
                </button>
                <Link
                  to="/contact"
                  onClick={() => setPendingChannel(null)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1264A0] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#164B78]"
                >
                  Contact Us
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
