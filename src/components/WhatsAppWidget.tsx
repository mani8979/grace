import React, { createContext, useContext, useEffect, useState } from 'react';
import { MessageCircle, PhoneOff, X, Copy, Check, ArrowRight, AlertCircle, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buildWhatsAppHref, siteConfig } from '../config/siteConfig';
import { useSiteData } from '../context/SiteDataContext';
import { formatDirectWhatsAppHref } from '../utils/whatsappOfferMessage';
import { normalizeWhatsAppDigits } from '../../lib/phoneUtils';
import { DEFAULT_WEBSITE_SETTINGS } from '../../lib/websiteContentDefaults';

interface WhatsAppContextValue {
  openWhatsApp: (customMessage?: string, contextLabel?: string) => void;
  getDirectWhatsAppHref: (customMessage?: string) => string;
  openCallDisabledNotice: (contextLabel?: string, customWhatsappMsg?: string) => void;
}

const WhatsAppContext = createContext<WhatsAppContextValue | null>(null);

export function useOptionalWhatsApp(): WhatsAppContextValue | null {
  return useContext(WhatsAppContext);
}

export function useWhatsApp() {
  const ctx = useContext(WhatsAppContext);
  if (!ctx) {
    throw new Error('useWhatsApp must be used inside WhatsAppProvider');
  }
  return ctx;
}

export function WhatsAppProvider({
  children,
  hideFloatingButton = false,
}: {
  children: React.ReactNode;
  hideFloatingButton?: boolean;
}) {
  const { settings } = useSiteData();
  const [modalMessage, setModalMessage] = useState<string | null>(null);
  const [contextLabel, setContextLabel] = useState<string>('General Land Development Enquiry');
  const [callDisabledNotice, setCallDisabledNotice] = useState<{
    contextLabel: string;
    message: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const activeWhatsappNumber = settings?.contact?.whatsappNumber || siteConfig.whatsapp.number;
  const activeDefaultMessage =
    settings?.contact?.whatsappDefaultMessage || siteConfig.whatsapp.defaultMessage;
  const activeCallDisabledTitle =
    settings?.contact?.callDisabledTitle || DEFAULT_WEBSITE_SETTINGS.contact.callDisabledTitle;
  const activeCallDisabledMessage =
    settings?.contact?.callDisabledMessage || DEFAULT_WEBSITE_SETTINGS.contact.callDisabledMessage;

  useEffect(() => {
    if (!callDisabledNotice && !modalMessage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCallDisabledNotice(null);
        setModalMessage(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [callDisabledNotice, modalMessage]);

  const openCallDisabledNotice = (label?: string, customWhatsappMsg?: string) => {
    setCallDisabledNotice({
      contextLabel: label || 'Call Enquiry',
      message: customWhatsappMsg || activeDefaultMessage,
    });
  };

  const getDirectWhatsAppHref = (customMessage?: string) => {
    const msg = customMessage || activeDefaultMessage;
    const cleanDigits = normalizeWhatsAppDigits(activeWhatsappNumber);
    if (cleanDigits) {
      return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(msg)}`;
    }
    return formatDirectWhatsAppHref(null, msg);
  };

  const openWhatsApp = (customMessage?: string, label?: string) => {
    const msg = customMessage || activeDefaultMessage;
    const cleanDigits = normalizeWhatsAppDigits(activeWhatsappNumber);
    const directHref = cleanDigits
      ? `https://wa.me/${cleanDigits}?text=${encodeURIComponent(msg)}`
      : buildWhatsAppHref(msg);
    if (directHref) {
      window.open(directHref, '_blank', 'noopener,noreferrer');
      return;
    }
    setContextLabel(label || 'Visakhapatnam Plotted Developments');
    setModalMessage(msg);
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!modalMessage) return;
    try {
      await navigator.clipboard.writeText(modalMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <WhatsAppContext.Provider
      value={{ openWhatsApp, getDirectWhatsAppHref, openCallDisabledNotice }}
    >
      {children}

      {/* Floating WhatsApp Action on desktop/tablet (mobile uses shared bottom Call/WhatsApp/Book Visit bar) */}
      {!hideFloatingButton && (
        <div className="hidden md:block fixed bottom-5 right-6 z-40 group">
          <div
            role="tooltip"
            className="pointer-events-none hidden sm:block absolute bottom-full right-0 mb-2.5 whitespace-nowrap bg-[#1C2733] text-white text-[12px] font-medium px-3 py-1.5 rounded-[2px] shadow-md opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200"
          >
            {activeWhatsappNumber
              ? 'Start WhatsApp chat with Grace SRK'
              : 'Prepare WhatsApp plot enquiry'}
          </div>

          <button
            type="button"
            onClick={() => openWhatsApp(activeDefaultMessage, 'Quick WhatsApp Enquiry')}
            aria-label="Contact Grace SRK on WhatsApp"
            className="flex items-center gap-2.5 bg-[#164B78] hover:bg-[#1264A0] active:scale-[0.97] text-white px-4 py-3 rounded-[2px] border border-[#20B7D5]/45 hover:border-[#20B7D5] shadow-[0_8px_24px_rgba(22,75,120,0.22)] transition-all duration-200 cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 text-[#20B7D5] shrink-0 transition-transform duration-200 group-hover:scale-110" />
            <span className="text-[13px] font-semibold tracking-wide hidden sm:inline">
              WhatsApp Enquiry
            </span>
          </button>
        </div>
      )}

      {/* Configuration-Aware WhatsApp Modal (when official number is pending configuration) */}
      {modalMessage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="whatsapp-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2733]/65 p-4"
        >
          <div className="w-full max-w-lg bg-white border border-[#E2E8EF] shadow-2xl">
            <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-[#E2E8EF]">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                  WhatsApp Lead Channel
                </p>
                <h3
                  id="whatsapp-modal-title"
                  className="font-heading text-xl font-semibold text-[#1C2733] mt-1"
                >
                  {contextLabel}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalMessage(null)}
                aria-label="Close WhatsApp dialog"
                className="p-1.5 text-[#55565A] hover:text-[#1C2733] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex items-start gap-3 bg-[#F7F9FB] border border-[#E2E8EF] p-4">
                <AlertCircle className="w-4 h-4 text-[#1264A0] shrink-0 mt-0.5" />
                <div className="text-[13px] leading-relaxed text-[#55565A]">
                  <p className="font-semibold text-[#1C2733]">
                    Direct WhatsApp line opening soon
                  </p>
                  <p className="mt-1">
                    Copy your prepared enquiry message below or share it through our Contact form
                    and our Visakhapatnam desk will respond shortly.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold uppercase tracking-[0.1em] text-[#55565A] mb-2">
                  Prepared Enquiry Message
                </label>
                <div className="bg-[#F7F9FB] border border-[#E2E8EF] p-4 text-[14px] leading-relaxed text-[#1C2733]">
                  {modalMessage}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
                <a
                  href={getDirectWhatsAppHref(modalMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setModalMessage(null)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px] transition-all"
                >
                  <MessageCircle className="w-4 h-4 text-[#20B7D5]" />
                  <span>Open in WhatsApp</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                </a>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#1264A0] text-[#1264A0] hover:bg-[#1264A0] hover:text-white active:scale-[0.98] text-[13px] font-semibold rounded-[2px] transition-all cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Message Copied' : 'Copy Message'}
                </button>

                <Link
                  to="/contact"
                  onClick={() => setModalMessage(null)}
                  className="group inline-flex items-center gap-2 px-4 py-2.5 border border-[#E2E8EF] bg-[#F7F9FB] hover:bg-slate-100 active:scale-[0.98] text-[#1C2733] text-[13px] font-semibold rounded-[2px] transition-all"
                >
                  <span>Contact Form</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Calling Temporarily Disabled Notice Modal */}
      {callDisabledNotice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="call-disabled-modal-title"
          data-testid="call-disabled-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B2545]/65 backdrop-blur-xs p-4"
          onClick={() => setCallDisabledNotice(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#DCE6F2] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#0B2545] via-[#12345A] to-[#1677C8] px-5 py-4 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15">
                  <PhoneOff className="w-4 h-4 text-[#9DE0FF]" />
                </span>
                <h3
                  id="call-disabled-modal-title"
                  className="font-heading text-[16px] font-bold !text-white truncate"
                >
                  Calling Unavailable
                </h3>
              </div>
              <button
                type="button"
                data-testid="call-disabled-close-btn"
                onClick={() => setCallDisabledNotice(null)}
                aria-label="Close calling notice"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50/75 px-4 py-3.5 text-[13.5px] leading-relaxed text-[#1C2733]">
                <p className="font-semibold text-[#12345A]">
                  {activeCallDisabledTitle}
                </p>
                <p className="mt-1 text-[#55565A]">
                  {activeCallDisabledMessage}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setCallDisabledNotice(null)}
                  className="px-4 py-2 rounded-xl border border-[#D4DDE7] bg-white text-[13px] font-semibold text-[#55565A] hover:bg-[#F5F7FA] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  data-testid="call-disabled-whatsapp-btn"
                  onClick={() => {
                    const notice = callDisabledNotice;
                    setCallDisabledNotice(null);
                    openWhatsApp(notice.message, notice.contextLabel);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold shadow-sm cursor-pointer transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#20B7D5]" />
                  <span>Send WhatsApp Message</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </WhatsAppContext.Provider>
  );
}
