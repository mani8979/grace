export interface SocialLinkConfig {
  platform: 'LinkedIn' | 'Instagram' | 'Facebook' | 'YouTube';
  url: string | null;
}

export interface SiteConfig {
  company: {
    legalName: string;
    shortName: string;
    tagline: string;
    primaryMarket: string;
    state: string;
    foundedYearNote: string;
  };
  contact: {
    phone: string | null;
    alternatePhone: string | null;
    email: string | null;
    officeAddress: string | null;
    officeHours: string;
    googleMapsEmbedUrl: string | null;
    googleMapsDirectionsUrl: string | null;
  };
  whatsapp: {
    /**
     * Digits only with country code (e.g. "9198XXXXXXXX").
     * Keep null until Grace SRK provides the official business WhatsApp number.
     */
    number: string | null;
    displayLabel: string;
    defaultMessage: string;
  };
  enquiryBackend: {
    /**
     * Configure a real API endpoint (e.g. Formspree, Webhook, or custom API route)
     * to enable live server submission. While null, forms validate inputs cleanly
     * and present an honest "Backend Integration Pending" enquiry summary.
     */
    endpointUrl: string | null;
    method: 'POST';
  };
  socialLinks: SocialLinkConfig[];
}

export const siteConfig: SiteConfig = {
  company: {
    legalName: 'Grace SRK Builders & Developers',
    shortName: 'GRACE SRK',
    tagline: 'Plots, Planned Layouts & Land Development',
    primaryMarket: 'Visakhapatnam (Vizag)',
    state: 'Andhra Pradesh, India',
    foundedYearNote: 'Details editable in siteConfig.ts once confirmed by Grace SRK.',
  },
  contact: {
    phone: null,
    alternatePhone: null,
    email: null,
    officeAddress: null,
    officeHours: 'By appointment — Visakhapatnam (Hours configurable)',
    googleMapsEmbedUrl: null,
    googleMapsDirectionsUrl: null,
  },
  whatsapp: {
    number: null,
    displayLabel: 'Official WhatsApp number pending configuration',
    defaultMessage:
      'Hello Grace SRK, I am interested in learning more about your plotted development projects in Vizag. Please share the details.',
  },
  enquiryBackend: {
    endpointUrl: null,
    method: 'POST',
  },
  socialLinks: [
    { platform: 'LinkedIn', url: null },
    { platform: 'Instagram', url: null },
    { platform: 'Facebook', url: null },
    { platform: 'YouTube', url: null },
  ],
};

export function buildWhatsAppHref(customMessage?: string): string | null {
  if (!siteConfig.whatsapp.number) return null;
  const cleanDigits = siteConfig.whatsapp.number.replace(/\D/g, '');
  if (!cleanDigits) return null;
  const msg = customMessage || siteConfig.whatsapp.defaultMessage;
  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(msg)}`;
}
