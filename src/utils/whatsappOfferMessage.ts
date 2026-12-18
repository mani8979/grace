/**
 * Helpers for formatting pre-filled WhatsApp enquiry URLs and messages
 * for Grace SRK properties and individual plot offers.
 */

import { normalizeWhatsAppDigits } from '../../lib/phoneUtils';

export function formatOfferSummary(
  offerTag?: string | null,
  offerDetails?: string | null
): string {
  const tag = String(offerTag || '').trim();
  const details = String(offerDetails || '').trim();
  if (tag && details) {
    return tag.toLowerCase() === 'offer' ? details : `${tag} — ${details}`;
  }
  return details || tag || 'Special Offer';
}

export function formatDirectWhatsAppHref(
  whatsappNumber: string | null | undefined,
  message: string
): string {
  const cleanDigits = normalizeWhatsAppDigits(whatsappNumber);
  const encoded = encodeURIComponent(message);
  return cleanDigits
    ? `https://wa.me/${cleanDigits}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildPropertyOfferWhatsAppMessage(params: {
  title: string;
  location?: string | null;
  offerTag?: string | null;
  offerDetails?: string | null;
  pageUrl?: string;
}): string {
  const loc = params.location ? ` (${params.location})` : '';
  const offerSummary = formatOfferSummary(params.offerTag, params.offerDetails);
  return [
    `Hello Grace SRK Builders & Developers, I would like to enquire about the offer on "${params.title}"${loc}.`,
    `Offer: ${offerSummary}`,
    params.pageUrl ? `Property link: ${params.pageUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildPlotOfferWhatsAppMessage(params: {
  ventureTitle?: string | null;
  plotNumber: string;
  areaLabel?: string | null;
  dimensions?: string | null;
  facing?: string | null;
  offerTag?: string | null;
  offerDetails?: string | null;
  pageUrl?: string;
}): string {
  const specs = [
    params.areaLabel,
    params.dimensions,
    params.facing ? `${params.facing} Facing` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const offerSummary = formatOfferSummary(params.offerTag, params.offerDetails);
  const projectLabel = params.ventureTitle ? ` at "${params.ventureTitle}"` : '';
  return [
    `Hello Grace SRK Builders & Developers, I would like to enquire about Plot ${params.plotNumber}${projectLabel}.`,
    specs ? `Plot Specs: ${specs}` : '',
    `Plot Offer: ${offerSummary}`,
    params.pageUrl ? `Property link: ${params.pageUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
