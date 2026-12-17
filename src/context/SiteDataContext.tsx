import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { PropertyProject } from '../data/projects';
import { JoinTrack } from '../data/joinOpportunities';
import { resolveApiUrl } from '../utils/apiBase';

export interface PublicTestimonial {
  id: string;
  customerName: string;
  location: string;
  projectTitle: string;
  quote: string;
  imageUrl: string | null;
}

export interface WebsiteSettingsData {
  home: {
    heroLocationLabel: string;
    heroHeadlineTe: string;
    heroHeadlineEn: string;
    heroSupportingText: string;
    heroBgImage: string;
    heroPrimaryCtaLabel: string;
    heroPrimaryCtaLink: string;
    heroSecondaryCtaLabel: string;
    heroSecondaryCtaLink: string;
    heroGallery: { url: string; alt: string; caption: string }[];
    featuredPropertyIds: string[];
    companyIntroEyebrow: string;
    companyIntroHeading: string;
    companyIntroText: string;
  };
  about: {
    eyebrow: string;
    headline: string;
    introParagraph: string;
    secondaryParagraph: string;
    heroImage: string;
    heroImageCaption: string;
    visionTitle: string;
    visionText: string;
    missionTitle: string;
    missionText: string;
  };
  contact: {
    phone: string | null;
    alternatePhone: string | null;
    email: string | null;
    officeAddress: string | null;
    officeHours: string;
    whatsappNumber: string | null;
    whatsappDefaultMessage: string;
    googleMapsEmbedUrl: string | null;
    googleMapsDirectionsUrl: string | null;
    socialLinks: {
      platform: 'LinkedIn' | 'Instagram' | 'Facebook' | 'YouTube';
      url: string | null;
    }[];
  };
  join: {
    eyebrow: string;
    headline: string;
    supportingText: string;
    isApplicationsOpen: boolean;
    tracks: JoinTrack[];
  };
  brand: {
    legalName: string;
    shortName: string;
    tagline: string;
    primaryMarket: string;
    state: string;
    foundedYearNote: string;
  };
}

interface SiteDataContextValue {
  properties: PropertyProject[];
  settings: WebsiteSettingsData | null;
  testimonials: PublicTestimonial[];
  loading: boolean;
  error: string | null;
  refreshSiteData: () => Promise<void>;
}

const SiteDataContext = createContext<SiteDataContextValue | null>(null);

export function useSiteData() {
  const ctx = useContext(SiteDataContext);
  if (!ctx) {
    throw new Error('useSiteData must be used inside SiteDataProvider');
  }
  return ctx;
}

export function SiteDataProvider({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const [properties, setProperties] = useState<PropertyProject[]>([]);
  const [settings, setSettings] = useState<WebsiteSettingsData | null>(null);
  const [testimonials, setTestimonials] = useState<PublicTestimonial[]>([]);
  const [loading, setLoading] = useState(!isAdminRoute);
  const [error, setError] = useState<string | null>(null);
  const hasFetchedRef = useRef(false);

  const refreshSiteData = useCallback(async () => {
    hasFetchedRef.current = true;
    try {
      setError(null);
      const res = await fetch(resolveApiUrl('/api/public/bootstrap'), { credentials: 'include' });
      if (!res.ok) {
        throw new Error(`Unable to fetch site records (${res.status})`);
      }
      const data = await res.json();
      setProperties(Array.isArray(data.properties) ? data.properties : []);
      setSettings(data.settings || null);
      setTestimonials(Array.isArray(data.testimonials) ? data.testimonials : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load website data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdminRoute && !hasFetchedRef.current) {
      void refreshSiteData();
    } else if (isAdminRoute && loading) {
      setLoading(false);
    }
  }, [isAdminRoute, loading, refreshSiteData]);

  return (
    <SiteDataContext.Provider
      value={{
        properties,
        settings,
        testimonials,
        loading,
        error,
        refreshSiteData,
      }}
    >
      {children}
    </SiteDataContext.Provider>
  );
}
