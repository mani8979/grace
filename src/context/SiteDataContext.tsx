import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { PropertyProject } from '../data/projects';
import { getLastAdminMutationAt, hasRecentAdminMutation, resolveApiUrl } from '../utils/apiBase';
import {
  mergeWebsiteSettings,
  WebsiteSettingsShape,
} from '../../lib/websiteContentDefaults';
import { sortPropertiesOfferFirst } from '../../lib/propertyOrder';

export interface PublicTestimonial {
  id: string;
  customerName: string;
  location: string;
  projectTitle: string;
  quote: string;
  imageUrl: string | null;
}

export type WebsiteSettingsData = WebsiteSettingsShape;

interface SiteDataContextValue {
  properties: PropertyProject[];
  settings: WebsiteSettingsData | null;
  testimonials: PublicTestimonial[];
  loading: boolean;
  error: string | null;
  refreshSiteData: (forceFresh?: unknown) => Promise<void>;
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
  const lastFetchedAtRef = useRef(0);
  const prevWasAdminRef = useRef(isAdminRoute);

  const refreshSiteData = useCallback(async (forceFresh?: unknown) => {
    hasFetchedRef.current = true;
    lastFetchedAtRef.current = Date.now();
    const isFresh = forceFresh === true || hasRecentAdminMutation();
    try {
      setError(null);
      const res = await fetch(
        resolveApiUrl(isFresh ? '/api/public/bootstrap?fresh=1' : '/api/public/bootstrap'),
        {
          credentials: isFresh ? 'include' : 'omit',
          cache: isFresh ? 'no-store' : 'default',
        }
      );
      if (!res.ok) {
        throw new Error(`Unable to fetch site records (${res.status})`);
      }
      const data = await res.json();
      setProperties(
        Array.isArray(data.properties) ? sortPropertiesOfferFirst(data.properties) : []
      );
      setSettings(mergeWebsiteSettings(data.settings || null));
      setTestimonials(Array.isArray(data.testimonials) ? data.testimonials : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load website data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cameFromAdmin = prevWasAdminRef.current && !isAdminRoute;
    prevWasAdminRef.current = isAdminRoute;

    if (!isAdminRoute && (!hasFetchedRef.current || cameFromAdmin)) {
      void refreshSiteData(cameFromAdmin);
    } else if (isAdminRoute && loading) {
      setLoading(false);
    }
  }, [isAdminRoute, loading, refreshSiteData]);

  useEffect(() => {
    if (isAdminRoute || typeof window === 'undefined') return;
    const syncIfMutated = () => {
      const latestMutation = getLastAdminMutationAt();
      if (latestMutation > lastFetchedAtRef.current) {
        void refreshSiteData(true);
      }
    };
    window.addEventListener('focus', syncIfMutated);
    window.addEventListener('storage', syncIfMutated);
    return () => {
      window.removeEventListener('focus', syncIfMutated);
      window.removeEventListener('storage', syncIfMutated);
    };
  }, [isAdminRoute, refreshSiteData]);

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
