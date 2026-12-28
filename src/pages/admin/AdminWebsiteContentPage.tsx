import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Save,
  Image as ImageIcon,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Upload,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  X,
  FolderOpen,
  FileText,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { WebsiteSettingsData, useSiteData } from '../../context/SiteDataContext';
import { MediaPickerModal } from '../../admin/components/MediaPickerModal';
import { JoinCommissionAdminPanel } from '../../admin/components/JoinCommissionAdminPanel';
import { usePageMeta } from '../../utils/usePageMeta';
import {
  DEFAULT_HOME_HERO_BG,
  DEFAULT_WEBSITE_SETTINGS,
  mergeWebsiteSettings,
  type AlbumIconKey,
  type FocusIconKey,
} from '../../../lib/websiteContentDefaults';
import {
  DEFAULT_OFFICE_MAPS_URL,
  extractLatLngFromGoogleMapsText,
  resolveOfficeMapState,
} from '../../../lib/officeLocation';
import {
  AdminFeedbackBanner,
  AdminLoadingState,
  AdminPageBanner,
  AdminSegmentedTabs,
  adminBtnPrimaryCls,
  adminBtnSecondaryCls,
  adminCardCls,
  adminInputCls,
  adminSubCardCls,
} from '../../admin/components/AdminUI';

interface PropChoice {
  _id: string;
  title: string;
  featured: boolean;
  isPublished?: boolean;
  corridorFilter?: string;
  locality?: string;
  location?: string;
}

type CmsTabKey = 'home' | 'about' | 'contact' | 'join' | 'pages';

type PickerTarget =
  | { type: 'homeHeroBg' }
  | { type: 'aboutLeadershipBg' }
  | { type: 'aboutLeadershipPortrait' }
  | { type: 'addAlbumPhoto' }
  | { type: 'replaceAlbumPhoto'; index: number }
  | { type: 'oldLandImage'; index: number }
  | { type: 'landPillarImage'; index: number };

const TAB_PREVIEW_ROUTE: Record<CmsTabKey, { path: string; label: string }> = {
  home: { path: '/', label: 'Open Home Page' },
  about: { path: '/about', label: 'Open About Page' },
  contact: { path: '/contact', label: 'Open Contact Page' },
  join: { path: '/join', label: 'Open Join Page' },
  pages: { path: '/properties', label: 'Open Portfolio' },
};

export function AdminWebsiteContentPage() {
  usePageMeta({
    title: 'Website Content CMS | Grace SRK Admin',
    description:
      'Manage live website sections across Home, About & Photo Albums, Contact & WhatsApp, Join With Us, and Portfolio/Engineering pages.',
  });

  const { refreshSiteData } = useSiteData();
  const [tab, setTab] = useState<CmsTabKey>('home');
  const [settings, setSettings] = useState<WebsiteSettingsData | null>(null);
  const [properties, setProperties] = useState<PropChoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [albumFilterCat, setAlbumFilterCat] = useState<string>('all');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [toastPopup, setToastPopup] = useState<{
    type: 'ok' | 'err';
    title: string;
    detail: string;
  } | null>(null);
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<{ settings: WebsiteSettingsData }>('/api/admin/settings'),
      apiRequest<{ properties: PropChoice[] }>('/api/admin/properties?limit=50'),
    ])
      .then(([sRes, pRes]) => {
        setSettings(mergeWebsiteSettings(sRes.settings));
        setProperties(pRes.properties || []);
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : 'Unable to load settings.';
        setFeedback({ type: 'err', text: msg });
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!toastPopup) return;
    const id = window.setTimeout(() => setToastPopup(null), 6000);
    return () => window.clearTimeout(id);
  }, [toastPopup]);

  const showErrorPopup = (msg: string) => {
    setFeedback({ type: 'err', text: msg });
    setToastPopup({ type: 'err', title: 'Unable to Save', detail: msg });
  };

  const uploadMediaFiles = async (files: FileList | null): Promise<{ url: string; name: string }[]> => {
    if (!files || files.length === 0) return [];
    const formData = new FormData();
    Array.from(files).forEach((f) => formData.append('files', f));
    formData.append('category', 'website-cms');
    const res = await apiRequest<{
      media?: Array<{ url: string; originalName: string }>;
      items?: Array<{ url: string; originalName: string }>;
    }>('/api/admin/media/upload', {
      method: 'POST',
      body: formData,
    });
    const list = res.media || res.items || [];
    return list.map((item) => ({
      url: item.url,
      name: item.originalName || 'Uploaded image',
    }));
  };

  const handleSingleImageUpload = async (
    key: string,
    fileList: FileList | null,
    onUrl: (url: string) => void
  ) => {
    if (!fileList || fileList.length === 0) return;
    setUploadingKey(key);
    try {
      const uploaded = await uploadMediaFiles(fileList);
      if (uploaded[0]?.url) {
        onUrl(uploaded[0].url);
        setToastPopup({
          type: 'ok',
          title: 'Photo Uploaded',
          detail: 'Click "Publish Website Changes" below to make it live on the website.',
        });
      }
    } catch (err) {
      showErrorPopup(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleUploadAlbumPhotos = async (fileList: FileList | null) => {
    if (!settings || !fileList || fileList.length === 0) return;
    const defaultCat =
      albumFilterCat !== 'all'
        ? settings.about.albumCategories.find((c) => c.id === albumFilterCat)
        : settings.about.albumCategories[0];
    if (!defaultCat) {
      showErrorPopup('Create at least one Album Category first before uploading photos.');
      return;
    }
    setUploadingKey('albumPhotos');
    try {
      const uploaded = await uploadMediaFiles(fileList);
      if (uploaded.length > 0) {
        const subDefault = defaultCat.subCategories?.[0] || null;
        const additions = uploaded.map((item, idx) => ({
          id: `album-${Date.now()}-${idx}`,
          src: item.url,
          title: item.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
          caption: '',
          mainCategoryId: defaultCat.id,
          subCategory: subDefault,
        }));
        setSettings((prev) =>
          prev
            ? {
                ...prev,
                about: {
                  ...prev.about,
                  albumPhotos: [...prev.about.albumPhotos, ...additions],
                },
              }
            : prev
        );
        setToastPopup({
          type: 'ok',
          title: 'Album Photos Added',
          detail: `Added ${uploaded.length} photo(s) to "${defaultCat.label}". Click "Publish Website Changes" to save.`,
        });
      }
    } catch (err) {
      showErrorPopup(err instanceof Error ? err.message : 'Album upload failed.');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleUploadOldLandBrochure = async (idx: number, fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      showErrorPopup('Only PDF brochure files (.pdf) are allowed.');
      return;
    }
    setUploadingKey(`oldLandBrochure-${idx}`);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest<{
        brochure: { url: string; originalName: string };
      }>('/api/admin/media/upload-brochure', {
        method: 'POST',
        body: fd,
      });
      if (res.brochure?.url) {
        setSettings((prev) => {
          if (!prev) return prev;
          const next = [...prev.about.oldLands];
          if (!next[idx]) return prev;
          next[idx] = {
            ...next[idx],
            brochureUrl: res.brochure.url,
            brochureName: res.brochure.originalName || file.name,
          };
          return { ...prev, about: { ...prev.about, oldLands: next } };
        });
        setToastPopup({
          type: 'ok',
          title: 'Brochure Uploaded',
          detail: 'PDF brochure attached. Click "Publish Website Changes" below to save.',
        });
      }
    } catch (err) {
      showErrorPopup(err instanceof Error ? err.message : 'Brochure upload failed.');
    } finally {
      setUploadingKey(null);
    }
  };

  const moveOldLand = (idx: number, dir: -1 | 1) => {
    if (!settings) return;
    const target = idx + dir;
    if (target < 0 || target >= settings.about.oldLands.length) return;
    const next = [...settings.about.oldLands];
    [next[idx], next[target]] = [next[target], next[idx]];
    setSettings({ ...settings, about: { ...settings.about, oldLands: next } });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ settings: WebsiteSettingsData; message: string }>(
        '/api/admin/settings',
        {
          method: 'PUT',
          body: JSON.stringify(settings),
        }
      );
      setSettings(mergeWebsiteSettings(res.settings));
      await refreshSiteData(true);
      const okMsg = res.message || 'Website content published and live.';
      setFeedback({ type: 'ok', text: okMsg });
      setToastPopup({
        type: 'ok',
        title: 'Website Content Published',
        detail: okMsg,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Save failed.';
      showErrorPopup(msg);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return <AdminLoadingState label="Loading Website Content CMS..." />;
  }

  const inputCls = adminInputCls;
  const cardCls = `${adminCardCls} p-6 sm:p-7 space-y-5`;
  const subCardCls = `${adminSubCardCls} space-y-3`;
  const btnSecondaryCls = `${adminBtnSecondaryCls} px-3.5 py-2 text-[12px] whitespace-nowrap`;

  const previewMeta = TAB_PREVIEW_ROUTE[tab];

  return (
    <form onSubmit={handleSave} noValidate className="space-y-6 max-w-6xl pb-12">
      {/* Floating confirmation / error toast popup */}
      {toastPopup && (
        <div
          role={toastPopup.type === 'err' ? 'alert' : 'status'}
          className={`fixed top-20 right-5 z-[70] max-w-md rounded-2xl border shadow-2xl px-4 py-3.5 flex items-start gap-3 transition-all ${
            toastPopup.type === 'ok'
              ? 'bg-white border-[#16A36A]/45 text-[#172B42]'
              : 'bg-white border-[#DC4C4C]/45 text-[#992222]'
          }`}
        >
          {toastPopup.type === 'ok' ? (
            <CheckCircle2 className="w-5 h-5 text-[#16A36A] shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-[#DC4C4C] shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-[13px] font-bold leading-snug">{toastPopup.title}</p>
            <p className="text-[12px] text-[#708198] leading-snug">{toastPopup.detail}</p>
            {toastPopup.type === 'ok' && (
              <div className="pt-1">
                <Link
                  to={previewMeta.path}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1677C8] hover:underline"
                >
                  <span>{previewMeta.label}</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            )}
          </div>
          <button
            type="button"
            aria-label="Close notification"
            onClick={() => setToastPopup(null)}
            className="text-[#708198] hover:text-[#172B42] p-1 rounded-lg hover:bg-[#F4F7FB] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <AdminPageBanner
        eyebrow="Live Website CMS"
        title="Website Pages, Copy & Media Manager"
        description="Edit Home, About Leadership & Albums, Contact & Vizag Office Map, Join With Us, and Portfolio/Gallery settings synced directly to the public website."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to={previewMeta.path}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[12.5px] font-semibold rounded-xl transition-colors"
            >
              <span>Preview {previewMeta.label.replace(/^View\s+/i, '')}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-[#0B2545] hover:bg-[#F4F7FB] text-[13px] font-semibold rounded-xl shadow-sm cursor-pointer disabled:opacity-60 transition-colors"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#1677C8]" />
              ) : (
                <Save className="w-4 h-4 text-[#1677C8]" />
              )}
              <span>{saving ? 'Publishing...' : 'Publish Website Changes'}</span>
            </button>
          </div>
        }
      />

      {/* Navigation Tabs matching present live website structure */}
      <AdminSegmentedTabs
        value={tab}
        onChange={setTab}
        options={[
          { key: 'home', label: 'Home, Showcase & Footer' },
          { key: 'about', label: 'About, Leadership & Albums' },
          { key: 'contact', label: 'Contact, Map & Social' },
          { key: 'join', label: 'Join With Us' },
          { key: 'pages', label: 'Portfolio, Engineering & Gallery' },
        ]}
      />

      <AdminFeedbackBanner
        feedback={feedback}
        onDismiss={() => setFeedback(null)}
        action={
          feedback?.type === 'ok' ? (
            <Link
              to={previewMeta.path}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1677C8] hover:underline shrink-0"
            >
              <span>{previewMeta.label}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          ) : undefined
        }
      />

      {/* ==================== TAB 1: HOME, SHOWCASE & FOOTER ==================== */}
      {tab === 'home' && (
        <div className="space-y-6">
          <div className={cardCls}>
            <div className="border-b border-[#E2E8EF] pb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="admin-section-heading text-xl text-[#1C2733]">
                  1. Sunrise Hero Screen
                </h2>
                <p className="text-[12px] text-[#55565A]">
                  Controls the full-screen opening landscape backdrop, hero tagline under the logo, and scroll prompt.
                </p>
              </div>
              <Link
                to="/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1264A0] hover:underline"
              >
                <span>View Home</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              <div className="md:col-span-4 space-y-2">
                <div className="aspect-[16/9] overflow-hidden rounded border border-[#E2E8EF] bg-[#0c131d]">
                  <img
                    src={settings.home.heroBgImage}
                    alt="Home Hero Preview"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-[11px] text-[#55565A]">
                  Default high-resolution asset: <code>{DEFAULT_HOME_HERO_BG}</code>
                </p>
              </div>

              <div className="md:col-span-8 space-y-4">
                <div>
                  <label className="block text-[12px] font-semibold mb-1">
                    Hero Background Image URL
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={settings.home.heroBgImage}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          home: { ...settings.home, heroBgImage: e.target.value },
                        })
                      }
                      className={`${inputCls} flex-1 min-w-[220px]`}
                    />
                    <label className={btnSecondaryCls}>
                      {uploadingKey === 'homeHeroBg' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          void handleSingleImageUpload('homeHeroBg', e.target.files, (url) =>
                            setSettings((prev) =>
                              prev
                                ? { ...prev, home: { ...prev.home, heroBgImage: url } }
                                : prev
                            )
                          );
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setPickerTarget({ type: 'homeHeroBg' })}
                      className={btnSecondaryCls}
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Pick</span>
                    </button>
                    {settings.home.heroBgImage !== DEFAULT_HOME_HERO_BG && (
                      <button
                        type="button"
                        onClick={() =>
                          setSettings({
                            ...settings,
                            home: { ...settings.home, heroBgImage: DEFAULT_HOME_HERO_BG },
                          })
                        }
                        className="px-3 py-2 border border-[#E4EAF1] bg-white text-[#708198] hover:text-[#172B42] hover:border-[#1677C8] text-[12px] font-semibold rounded-xl cursor-pointer"
                      >
                        Reset Default
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[12px] font-semibold mb-1">
                      Hero Tagline (Under Logo)
                    </label>
                    <input
                      type="text"
                      value={settings.brand.tagline}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          brand: { ...settings.brand, tagline: e.target.value },
                        })
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1">
                      Scroll Prompt Label
                    </label>
                    <input
                      type="text"
                      value={settings.home.heroScrollLabel}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          home: { ...settings.home, heroScrollLabel: e.target.value },
                        })
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className={cardCls}>
            <div className="border-b border-[#E2E8EF] pb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="admin-section-heading text-xl text-[#1C2733]">
                  2. Live 3D Earth Locations Screen &amp; Map Pin Labels
                </h2>
                <p className="text-[12px] text-[#55565A]">
                  Edit the 01–03 corridor pin labels (e.g. &ldquo;Suburban Belt&rdquo;, &ldquo;Bhogapuram / NH-16 Corridor&rdquo;) and HUD buttons shown on the Home page 3D Earth satellite overview.
                </p>
              </div>
              <Link
                to="/?section=locations"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1264A0] hover:underline"
              >
                <span>Open 3D Earth Screen</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            {properties.filter((p) => p.isPublished !== false).length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="admin-ui-subheading text-[13px] text-[#1C2733]">
                    3D Earth Map Pin Labels (Displayed on Floating Pins, Active Pill &amp; Load Button)
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {properties
                    .filter((p) => p.isPublished !== false)
                    .map((p, idx) => {
                      const code = String(idx + 1).padStart(2, '0');
                      const defaultPinText =
                        p.corridorFilter || p.locality || p.location || p.title;
                      const overrideEntry = (settings.home.earthPinLabels || []).find(
                        (item) => String(item.propertyId) === String(p._id)
                      );
                      const hasCustom = Boolean(overrideEntry?.label);
                      const currentPinVal = overrideEntry ? overrideEntry.label : defaultPinText;

                      const updatePinLabel = (nextVal: string) => {
                        setSettings((prev) => {
                          if (!prev) return prev;
                          const list = prev.home.earthPinLabels || [];
                          const filtered = list.filter(
                            (item) => String(item.propertyId) !== String(p._id)
                          );
                          const nextList =
                            nextVal === defaultPinText && nextVal.trim() !== ''
                              ? filtered
                              : [...filtered, { propertyId: String(p._id), label: nextVal }];
                          return {
                            ...prev,
                            home: { ...prev.home, earthPinLabels: nextList },
                          };
                        });
                      };

                      const resetPinLabel = () => {
                        setSettings((prev) =>
                          prev
                            ? {
                                ...prev,
                                home: {
                                  ...prev.home,
                                  earthPinLabels: (prev.home.earthPinLabels || []).filter(
                                    (item) => String(item.propertyId) !== String(p._id)
                                  ),
                                },
                              }
                            : prev
                        );
                      };

                      return (
                        <div key={p._id} className={subCardCls}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#1264A0]">
                              Pin {code} · {p.title}
                            </span>
                            {hasCustom && (
                              <button
                                type="button"
                                onClick={resetPinLabel}
                                className="text-[11px] font-semibold text-[#708198] hover:text-[#1677C8] cursor-pointer"
                              >
                                Reset
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            value={currentPinVal}
                            onChange={(e) => updatePinLabel(e.target.value)}
                            onBlur={(e) => {
                              if (!e.target.value.trim()) resetPinLabel();
                            }}
                            placeholder={defaultPinText}
                            className={inputCls}
                          />
                          <p className="text-[11px] text-[#708198] truncate">
                            Default corridor: {defaultPinText}
                          </p>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-[#E2E8EF]">
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Top Globe Badge Label
                </label>
                <input
                  type="text"
                  value={settings.home.earthBadgeLabel}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, earthBadgeLabel: e.target.value },
                    })
                  }
                  placeholder={DEFAULT_WEBSITE_SETTINGS.home.earthBadgeLabel}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Right Side Locations Heading
                </label>
                <input
                  type="text"
                  value={settings.home.earthLocationsLabel}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, earthLocationsLabel: e.target.value },
                    })
                  }
                  placeholder={DEFAULT_WEBSITE_SETTINGS.home.earthLocationsLabel}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Load Button Prefix
                </label>
                <input
                  type="text"
                  value={settings.home.earthLoadButtonPrefix}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, earthLoadButtonPrefix: e.target.value },
                    })
                  }
                  placeholder={DEFAULT_WEBSITE_SETTINGS.home.earthLoadButtonPrefix}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-semibold mb-1">
                  Bottom Orbit &amp; Click Instruction (before 01–03)
                </label>
                <input
                  type="text"
                  value={settings.home.earthHintText}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, earthHintText: e.target.value },
                    })
                  }
                  placeholder={DEFAULT_WEBSITE_SETTINGS.home.earthHintText}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Reset View Button Label
                </label>
                <input
                  type="text"
                  value={settings.home.earthBackButtonLabel}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, earthBackButtonLabel: e.target.value },
                    })
                  }
                  placeholder={DEFAULT_WEBSITE_SETTINGS.home.earthBackButtonLabel}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Details Button Label
                </label>
                <input
                  type="text"
                  value={settings.home.earthDetailsButtonLabel}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, earthDetailsButtonLabel: e.target.value },
                    })
                  }
                  placeholder={DEFAULT_WEBSITE_SETTINGS.home.earthDetailsButtonLabel}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-semibold mb-1">
                  Bottom Explore Button (When Pin Loaded)
                </label>
                <input
                  type="text"
                  value={settings.home.earthExploreBelowLabel}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, earthExploreBelowLabel: e.target.value },
                    })
                  }
                  placeholder={DEFAULT_WEBSITE_SETTINGS.home.earthExploreBelowLabel}
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div className={cardCls}>
            <div className="border-b border-[#E2E8EF] pb-3">
              <h2 className="admin-section-heading text-xl text-[#1C2733]">
                3. Visakhapatnam Land Showcase Section
              </h2>
              <p className="text-[12px] text-[#55565A]">
                Property count and slide cards update automatically from your published Properties list. Customize section headings and listing priority order here.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Showcase Eyebrow</label>
                <input
                  type="text"
                  value={settings.home.showcaseEyebrow}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, showcaseEyebrow: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Highlight Pill (1 Property)
                </label>
                <input
                  type="text"
                  value={settings.home.showcaseHighlightSingular}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, showcaseHighlightSingular: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Highlight Pill (2+ Properties)
                </label>
                <input
                  type="text"
                  value={settings.home.showcaseHighlightPlural}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, showcaseHighlightPlural: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Heading Bottom Line</label>
                <input
                  type="text"
                  value={settings.home.showcaseSuffix}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, showcaseSuffix: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#E2E8EF] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="admin-ui-subheading text-[13px] text-[#1C2733]">
                  Priority / Featured Properties Order
                </h3>
                <Link
                  to="/admin/properties"
                  className="text-[12px] font-semibold text-[#1264A0] hover:underline"
                >
                  Edit Properties / Lands →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {properties.map((p) => {
                  const selectedIds = settings.home.featuredPropertyIds || [];
                  const checked = selectedIds.includes(p._id);
                  return (
                    <label
                      key={p._id}
                      className="flex items-center gap-2 p-2.5 border border-[#E2E8EF] bg-[#F7F9FB] text-[13px] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...selectedIds, p._id]
                            : selectedIds.filter((id) => id !== p._id);
                          setSettings({
                            ...settings,
                            home: { ...settings.home, featuredPropertyIds: next },
                          });
                        }}
                      />
                      <span className="truncate">{p.title}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <div className={cardCls}>
            <div className="border-b border-[#E2E8EF] pb-3">
              <h2 className="admin-section-heading text-xl text-[#1C2733]">
                4. Home Office Location Map &amp; Site Footers
              </h2>
              <p className="text-[12px] text-[#55565A]">
                Matches the Home page Office Location card and both the Home dark footer and inner pages footer.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Office Card Eyebrow</label>
                <input
                  type="text"
                  value={settings.home.officeEyebrow}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, officeEyebrow: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Office Card Heading</label>
                <input
                  type="text"
                  value={settings.home.officeHeading}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, officeHeading: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8EF] bg-[#F7F9FB] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="home-office-maps-url"
                  className="text-[12px] font-semibold text-[#1C2733] flex items-center gap-1.5"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#1264A0]" />
                  <span>Office Google Maps Location URL (updates Home &amp; Contact maps)</span>
                </label>
                <div className="flex items-center gap-2">
                  <a
                    href={resolveOfficeMapState(settings.contact).directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#1264A0] hover:underline"
                  >
                    <span>Open Link</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        contact: {
                          ...settings.contact,
                          googleMapsDirectionsUrl: DEFAULT_OFFICE_MAPS_URL,
                          googleMapsEmbedUrl: null,
                        },
                      })
                    }
                    className="text-[11.5px] font-semibold text-[#55565A] hover:text-[#1C2733] cursor-pointer"
                  >
                    Reset Default
                  </button>
                </div>
              </div>
              <input
                id="home-office-maps-url"
                type="url"
                placeholder={DEFAULT_OFFICE_MAPS_URL}
                value={settings.contact.googleMapsDirectionsUrl || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  const parsed = extractLatLngFromGoogleMapsText(val);
                  setSettings({
                    ...settings,
                    contact: {
                      ...settings.contact,
                      googleMapsDirectionsUrl: val || null,
                      officeLat: parsed?.lat ?? settings.contact.officeLat ?? null,
                      officeLng: parsed?.lng ?? settings.contact.officeLng ?? null,
                    },
                  });
                }}
                className={inputCls}
              />
              {(() => {
                const resolved = resolveOfficeMapState(settings.contact);
                const direct = extractLatLngFromGoogleMapsText(settings.contact.googleMapsDirectionsUrl);
                return (
                  <p className="text-[11px] text-[#55565A]">
                    {direct
                      ? `Map pin detected: ${direct.lat.toFixed(6)}°N, ${direct.lng.toFixed(6)}°E`
                      : settings.contact.googleMapsDirectionsUrl?.trim()
                      ? `Active pin: ${resolved.lat.toFixed(6)}°N, ${resolved.lng.toFixed(6)}°E (short links resolve exact coordinates automatically on Save)`
                      : `Default pin: ${resolved.lat.toFixed(6)}°N, ${resolved.lng.toFixed(6)}°E`}
                  </p>
                );
              })()}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-[#E2E8EF]">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Company Legal Name</label>
                <input
                  type="text"
                  value={settings.brand.legalName}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      brand: { ...settings.brand, legalName: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Short Name</label>
                <input
                  type="text"
                  value={settings.brand.shortName}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      brand: { ...settings.brand, shortName: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Primary Market</label>
                <input
                  type="text"
                  value={settings.brand.primaryMarket}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      brand: { ...settings.brand, primaryMarket: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">State / Region</label>
                <input
                  type="text"
                  value={settings.brand.state}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      brand: { ...settings.brand, state: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Home Page Dark Footer Description
                </label>
                <textarea
                  rows={2}
                  value={settings.home.footerDarkDescription}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, footerDarkDescription: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Inner Pages Footer Summary Copy
                </label>
                <textarea
                  rows={2}
                  value={settings.home.footerLightDescription}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, footerLightDescription: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1">
                Footer Bottom Compliance Line
              </label>
              <input
                type="text"
                value={settings.home.footerComplianceNote}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    home: { ...settings.home, footerComplianceNote: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: ABOUT, LEADERSHIP & ALBUMS ==================== */}
      {tab === 'about' && (
        <div className="space-y-6">
          {/* 0. Opening About Grace SRK Intro Section */}
          <div className={cardCls}>
            <div className="border-b border-[#E2E8EF] pb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="admin-section-heading text-xl text-[#1C2733]">
                  1. About Grace SRK — Opening Intro &amp; Company Matter
                </h2>
                <p className="text-[12px] text-[#55565A]">
                  Displayed at the top of the About page directly above the Leadership &amp; Perspective section.
                </p>
              </div>
              <Link
                to="/about"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1264A0] hover:underline"
              >
                <span>Open About Page</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Eyebrow Label</label>
                <input
                  type="text"
                  value={settings.about.eyebrow}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, eyebrow: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Main Heading</label>
                <input
                  type="text"
                  value={settings.about.headline}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, headline: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Primary Company Matter (Paragraph 1)
                </label>
                <textarea
                  rows={3}
                  value={settings.about.introParagraph}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, introParagraph: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Supporting Company Matter (Paragraph 2)
                </label>
                <textarea
                  rows={3}
                  value={settings.about.secondaryParagraph}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, secondaryParagraph: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          {/* 2. Leadership Profile Section */}
          <div className={cardCls}>
            <div className="border-b border-[#E2E8EF] pb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="admin-section-heading text-xl text-[#1C2733]">
                  2. Leadership &amp; Perspective Section
                </h2>
                <p className="text-[12px] text-[#55565A]">
                  Controls the founder portrait card on the left and biography panel on the right (clean architectural surface without background photo).
                </p>
              </div>
            </div>

            <div className={subCardCls}>
              <label className="block text-[12px] font-semibold">
                Left Card Portrait Photo (3:4 Aspect)
              </label>
              <div className="flex items-start gap-4">
                <div className="w-24 aspect-[3/4] shrink-0 overflow-hidden rounded border border-[#E2E8EF] bg-[#EEF2F6]">
                  <img
                    src={settings.about.leadershipPortraitImage}
                    alt="Leadership Portrait Preview"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="flex-1 space-y-2.5">
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={settings.about.leadershipPortraitImage}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          about: { ...settings.about, leadershipPortraitImage: e.target.value },
                        })
                      }
                      className={`${inputCls} flex-1 min-w-[160px]`}
                    />
                    <label className={btnSecondaryCls}>
                      {uploadingKey === 'aboutPortrait' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          void handleSingleImageUpload('aboutPortrait', e.target.files, (url) =>
                            setSettings((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    about: { ...prev.about, leadershipPortraitImage: url },
                                  }
                                : prev
                            )
                          );
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setPickerTarget({ type: 'aboutLeadershipPortrait' })}
                      className={btnSecondaryCls}
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Pick</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Card Name Caption
                      </label>
                      <input
                        type="text"
                        value={settings.about.leadershipFounderName}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            about: { ...settings.about, leadershipFounderName: e.target.value },
                          })
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Card Role Subtitle
                      </label>
                      <input
                        type="text"
                        value={settings.about.leadershipRoleLabel}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            about: { ...settings.about, leadershipRoleLabel: e.target.value },
                          })
                        }
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Portrait Pill Badge (leave blank to hide)
                    </label>
                    <input
                      type="text"
                      value={settings.about.leadershipBadge}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          about: { ...settings.about, leadershipBadge: e.target.value },
                        })
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Right Card Eyebrow</label>
                <input
                  type="text"
                  value={settings.about.leadershipEyebrow}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, leadershipEyebrow: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Main H1 Heading</label>
                <input
                  type="text"
                  value={settings.about.leadershipHeading}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, leadershipHeading: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Organization Sub-Line</label>
                <input
                  type="text"
                  value={settings.about.leadershipOrganization}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, leadershipOrganization: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1">Leadership Quote</label>
              <textarea
                rows={2}
                value={settings.about.leadershipQuote}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    about: { ...settings.about, leadershipQuote: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Biography Paragraph 1
                </label>
                <textarea
                  rows={4}
                  value={settings.about.leadershipBioParagraph1}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, leadershipBioParagraph1: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Biography Paragraph 2
                </label>
                <textarea
                  rows={4}
                  value={settings.about.leadershipBioParagraph2}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, leadershipBioParagraph2: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {settings.about.leadershipStats.map((st, idx) => (
                <div key={idx} className={subCardCls}>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#1264A0]">
                      Highlight Tile #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSettings({
                          ...settings,
                          about: {
                            ...settings.about,
                            leadershipStats: settings.about.leadershipStats.filter((_, i) => i !== idx),
                          },
                        })
                      }
                      className="text-red-600 hover:text-red-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={st.label}
                    placeholder="Label"
                    onChange={(e) => {
                      const next = [...settings.about.leadershipStats];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setSettings({ ...settings, about: { ...settings.about, leadershipStats: next } });
                    }}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={st.value}
                    placeholder="Value"
                    onChange={(e) => {
                      const next = [...settings.about.leadershipStats];
                      next[idx] = { ...next[idx], value: e.target.value };
                      setSettings({ ...settings, about: { ...settings.about, leadershipStats: next } });
                    }}
                    className={inputCls}
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1">
                Leadership Footnote (leave blank once biography is finalized)
              </label>
              <input
                type="text"
                value={settings.about.leadershipFootnote}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    about: { ...settings.about, leadershipFootnote: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
          </div>

          {/* 2. Vision & Mission */}
          <div className={cardCls}>
            <h2 className="admin-section-heading text-xl text-[#1C2733] border-b border-[#E2E8EF] pb-3">
              2. Vision &amp; Mission Section
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-[12px] font-semibold">Vision Heading &amp; Copy</label>
                <input
                  type="text"
                  value={settings.about.visionTitle}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, visionTitle: e.target.value },
                    })
                  }
                  className={inputCls}
                />
                <textarea
                  rows={3}
                  value={settings.about.visionText}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, visionText: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div className="space-y-2">
                <label className="block text-[12px] font-semibold">Mission Heading &amp; Copy</label>
                <input
                  type="text"
                  value={settings.about.missionTitle}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, missionTitle: e.target.value },
                    })
                  }
                  className={inputCls}
                />
                <textarea
                  rows={3}
                  value={settings.about.missionText}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, missionText: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          {/* 3. Business Focus Cards */}
          <div className={cardCls}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8EF] pb-3">
              <h2 className="admin-section-heading text-xl text-[#1C2733]">
                3. Business Focus &amp; Approach Cards
              </h2>
              <button
                type="button"
                onClick={() =>
                  setSettings({
                    ...settings,
                    about: {
                      ...settings.about,
                      focusCards: [
                        ...settings.about.focusCards,
                        { iconKey: 'compass', title: 'New Focus Card', text: '' },
                      ],
                    },
                  })
                }
                className={btnSecondaryCls}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Focus Card</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Section Eyebrow</label>
                <input
                  type="text"
                  value={settings.about.focusEyebrow}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, focusEyebrow: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[12px] font-semibold mb-1">Section Title</label>
                <input
                  type="text"
                  value={settings.about.focusTitle}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, focusTitle: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Section Subtitle</label>
              <input
                type="text"
                value={settings.about.focusSubtitle}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    about: { ...settings.about, focusSubtitle: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {settings.about.focusCards.map((fc, idx) => (
                <div key={idx} className={subCardCls}>
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={fc.iconKey}
                      onChange={(e) => {
                        const next = [...settings.about.focusCards];
                        next[idx] = { ...next[idx], iconKey: e.target.value as FocusIconKey };
                        setSettings({ ...settings, about: { ...settings.about, focusCards: next } });
                      }}
                      className="px-2.5 py-1.5 border border-[#E4EAF1] bg-white text-[12px] rounded-xl"
                    >
                      <option value="compass">Compass Icon</option>
                      <option value="layers">Layers Icon</option>
                      <option value="shield">Shield Icon</option>
                      <option value="users">Users Icon</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setSettings({
                          ...settings,
                          about: {
                            ...settings.about,
                            focusCards: settings.about.focusCards.filter((_, i) => i !== idx),
                          },
                        })
                      }
                      className="text-red-600 hover:text-red-800 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={fc.title}
                    placeholder="Card Title"
                    onChange={(e) => {
                      const next = [...settings.about.focusCards];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setSettings({ ...settings, about: { ...settings.about, focusCards: next } });
                    }}
                    className={inputCls}
                  />
                  <textarea
                    rows={2}
                    value={fc.text}
                    placeholder="Description"
                    onChange={(e) => {
                      const next = [...settings.about.focusCards];
                      next[idx] = { ...next[idx], text: e.target.value };
                      setSettings({ ...settings, about: { ...settings.about, focusCards: next } });
                    }}
                    className={inputCls}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 4. Core Values & CTA Banner */}
          <div className={cardCls}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8EF] pb-3">
              <h2 className="admin-section-heading text-xl text-[#1C2733]">
                4. Core Values &amp; Inquiry Banner
              </h2>
              <button
                type="button"
                onClick={() =>
                  setSettings({
                    ...settings,
                    about: {
                      ...settings.about,
                      coreValues: [
                        ...settings.about.coreValues,
                        {
                          code: String(settings.about.coreValues.length + 1).padStart(2, '0'),
                          title: '',
                          description: '',
                        },
                      ],
                    },
                  })
                }
                className={btnSecondaryCls}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Value</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Values Eyebrow</label>
                <input
                  type="text"
                  value={settings.about.valuesEyebrow}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, valuesEyebrow: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[12px] font-semibold mb-1">Values Heading</label>
                <input
                  type="text"
                  value={settings.about.valuesTitle}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, valuesTitle: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Values Subtitle</label>
              <input
                type="text"
                value={settings.about.valuesSubtitle}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    about: { ...settings.about, valuesSubtitle: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
            <div className="space-y-3">
              {settings.about.coreValues.map((cv, idx) => (
                <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 p-3 bg-[#F7F9FB] border border-[#E2E8EF]">
                  <input
                    type="text"
                    value={cv.code}
                    placeholder="01"
                    onChange={(e) => {
                      const next = [...settings.about.coreValues];
                      next[idx] = { ...next[idx], code: e.target.value };
                      setSettings({ ...settings, about: { ...settings.about, coreValues: next } });
                    }}
                    className={`${inputCls} md:col-span-1`}
                  />
                  <input
                    type="text"
                    value={cv.title}
                    placeholder="Principle Title"
                    onChange={(e) => {
                      const next = [...settings.about.coreValues];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setSettings({ ...settings, about: { ...settings.about, coreValues: next } });
                    }}
                    className={`${inputCls} md:col-span-4`}
                  />
                  <input
                    type="text"
                    value={cv.description}
                    placeholder="Description"
                    onChange={(e) => {
                      const next = [...settings.about.coreValues];
                      next[idx] = { ...next[idx], description: e.target.value };
                      setSettings({ ...settings, about: { ...settings.about, coreValues: next } });
                    }}
                    className={`${inputCls} md:col-span-6`}
                  />
                  <div className="md:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setSettings({
                          ...settings,
                          about: {
                            ...settings.about,
                            coreValues: settings.about.coreValues.filter((_, i) => i !== idx),
                          },
                        })
                      }
                      className="px-2.5 py-2 border border-[#E2E8EF] bg-white text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#E2E8EF]">
              <div>
                <label className="block text-[12px] font-semibold mb-1">CTA Banner Headline</label>
                <input
                  type="text"
                  value={settings.about.ctaHeadline}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, ctaHeadline: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">CTA Banner Subtext</label>
                <input
                  type="text"
                  value={settings.about.ctaBody}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, ctaBody: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          {/* 5. Old Lands Showcase (About Page Only — Photo, Brochure & Location) */}
          <div className={cardCls}>
            <div className="border-b border-[#E2E8EF] pb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#1264A0]" />
                <div>
                  <h2 className="admin-section-heading text-xl text-[#1C2733]">
                    5. Old Lands ({settings.about.oldLands.length}) — About Page Only
                  </h2>
                  <p className="text-[12px] text-[#55565A]">
                    Shown right before Photo Albums on the About Us page (Photo, Brochure PDF, and Location only). Not linked to Properties page.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSettings({
                    ...settings,
                    about: {
                      ...settings.about,
                      oldLandsConfigured: true,
                      oldLands: [
                        ...settings.about.oldLands,
                        {
                          id: `old-land-${Date.now()}`,
                          imageUrl: '',
                          brochureUrl: '',
                          brochureName: '',
                          location: '',
                        },
                      ],
                    },
                  })
                }
                className={btnSecondaryCls}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Old Land</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Eyebrow Label</label>
                <input
                  type="text"
                  value={settings.about.oldLandsEyebrow}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, oldLandsEyebrow: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[12px] font-semibold mb-1">Section Title</label>
                <input
                  type="text"
                  value={settings.about.oldLandsTitle}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, oldLandsTitle: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1">Section Subtitle</label>
              <textarea
                rows={2}
                value={settings.about.oldLandsSubtitle}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    about: { ...settings.about, oldLandsSubtitle: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>

            {settings.about.oldLands.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-center text-[13px] text-[#55565A]">
                No Old Lands added yet. Click &quot;Add Old Land&quot; to add entries with Photo, PDF Brochure, and Location.
              </div>
            ) : (
              <div className="space-y-3">
                {settings.about.oldLands.map((ol, idx) => (
                  <div key={ol.id || `ol-${idx}`} className={subCardCls}>
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8EF]">
                      <span className="text-[12px] font-bold text-[#12345A]">
                        Old Land #{idx + 1}{ol.location ? ` · ${ol.location}` : ''}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          title="Move Up"
                          disabled={idx === 0}
                          onClick={() => moveOldLand(idx, -1)}
                          className="p-1.5 bg-white border border-[#E2E8EF] rounded cursor-pointer disabled:opacity-40"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Move Down"
                          disabled={idx === settings.about.oldLands.length - 1}
                          onClick={() => moveOldLand(idx, 1)}
                          className="p-1.5 bg-white border border-[#E2E8EF] rounded cursor-pointer disabled:opacity-40"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Old Land"
                          onClick={() =>
                            setSettings({
                              ...settings,
                              about: {
                                ...settings.about,
                                oldLandsConfigured: true,
                                oldLands: settings.about.oldLands.filter((_, i) => i !== idx),
                              },
                            })
                          }
                          className="p-1.5 bg-white border border-[#E2E8EF] rounded text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start pt-1">
                      <div className="md:col-span-4 space-y-2">
                        <div className="aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#E2E8EF] bg-[#F4F7FB] flex items-center justify-center">
                          {ol.imageUrl ? (
                            <img
                              src={ol.imageUrl}
                              alt={ol.location || `Old Land ${idx + 1}`}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <span className="text-[11px] text-[#708198]">No Photo Selected</span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <label className={btnSecondaryCls}>
                            {uploadingKey === `oldLandImg-${idx}` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            <span>Upload Photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => {
                                void handleSingleImageUpload(`oldLandImg-${idx}`, e.target.files, (url) =>
                                  setSettings((prev) => {
                                    if (!prev) return prev;
                                    const next = [...prev.about.oldLands];
                                    if (!next[idx]) return prev;
                                    next[idx] = { ...next[idx], imageUrl: url };
                                    return { ...prev, about: { ...prev.about, oldLands: next } };
                                  })
                                );
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setPickerTarget({ type: 'oldLandImage', index: idx })}
                            className={btnSecondaryCls}
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>Pick</span>
                          </button>
                        </div>
                      </div>

                      <div className="md:col-span-8 space-y-3">
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">Location *</label>
                          <input
                            type="text"
                            value={ol.location}
                            placeholder="e.g. Sabbavaram / Anandapuram, Visakhapatnam"
                            onChange={(e) => {
                              const next = [...settings.about.oldLands];
                              next[idx] = { ...next[idx], location: e.target.value };
                              setSettings({ ...settings, about: { ...settings.about, oldLands: next } });
                            }}
                            className={inputCls}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold mb-1">Photo URL</label>
                          <input
                            type="text"
                            value={ol.imageUrl}
                            placeholder="https://... or /uploads/..."
                            onChange={(e) => {
                              const next = [...settings.about.oldLands];
                              next[idx] = { ...next[idx], imageUrl: e.target.value };
                              setSettings({ ...settings, about: { ...settings.about, oldLands: next } });
                            }}
                            className={inputCls}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold mb-1">
                            Brochure PDF (URL or Upload .pdf)
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <input
                              type="text"
                              value={ol.brochureUrl}
                              placeholder="/api/public/brochures/... or https://..."
                              onChange={(e) => {
                                const next = [...settings.about.oldLands];
                                next[idx] = { ...next[idx], brochureUrl: e.target.value };
                                setSettings({ ...settings, about: { ...settings.about, oldLands: next } });
                              }}
                              className={`${inputCls} flex-1 min-w-[180px]`}
                            />
                            <label className={btnSecondaryCls}>
                              {uploadingKey === `oldLandBrochure-${idx}` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <FileText className="w-3.5 h-3.5" />
                              )}
                              <span>Upload PDF</span>
                              <input
                                type="file"
                                accept="application/pdf,.pdf"
                                className="sr-only"
                                onChange={(e) => {
                                  void handleUploadOldLandBrochure(idx, e.target.files);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 6. Office & Development Album Collection */}
          <div className={cardCls}>
            <div className="border-b border-[#E2E8EF] pb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-[#1264A0]" />
                <div>
                  <h2 className="admin-section-heading text-xl text-[#1C2733]">
                    6. Office &amp; Development Album Collection
                  </h2>
                  <p className="text-[12px] text-[#55565A]">
                    Manage main folder categories, sub-categories, and album photographs rendered on About Us.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Albums Eyebrow</label>
                <input
                  type="text"
                  value={settings.about.albumEyebrow}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, albumEyebrow: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[12px] font-semibold mb-1">Albums Section Title</label>
                <input
                  type="text"
                  value={settings.about.albumTitle}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, albumTitle: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1">Albums Section Subtitle</label>
              <textarea
                rows={2}
                value={settings.about.albumSubtitle}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    about: { ...settings.about, albumSubtitle: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>

            {/* Album Categories */}
            <div className="space-y-3 pt-2 border-t border-[#E2E8EF]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="admin-ui-subheading text-[13px] text-[#1C2733]">
                  Main Album Folders ({settings.about.albumCategories.length})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      about: {
                        ...settings.about,
                        albumCategories: [
                          ...settings.about.albumCategories,
                          {
                            id: `album-${Date.now()}`,
                            label: 'New Album Category',
                            subtitle: '',
                            iconKey: 'building',
                            subCategories: [],
                          },
                        ],
                      },
                    })
                  }
                  className={btnSecondaryCls}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Category</span>
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {settings.about.albumCategories.map((cat, idx) => (
                  <div key={cat.id} className={subCardCls}>
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={cat.iconKey}
                        onChange={(e) => {
                          const next = [...settings.about.albumCategories];
                          next[idx] = { ...next[idx], iconKey: e.target.value as AlbumIconKey };
                          setSettings({
                            ...settings,
                            about: { ...settings.about, albumCategories: next },
                          });
                        }}
                        className="px-2.5 py-1 border border-[#E4EAF1] bg-white text-[12px] rounded-xl"
                      >
                        <option value="building">Office / Building</option>
                        <option value="layers">Layers / Layouts</option>
                        <option value="compass">Engineering / Survey</option>
                        <option value="map">Location / Corridor</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setSettings({
                            ...settings,
                            about: {
                              ...settings.about,
                              albumCategories: settings.about.albumCategories.filter(
                                (_, i) => i !== idx
                              ),
                            },
                          })
                        }
                        className="text-red-600 hover:text-red-800 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={cat.label}
                      placeholder="Folder Label"
                      onChange={(e) => {
                        const next = [...settings.about.albumCategories];
                        next[idx] = { ...next[idx], label: e.target.value };
                        setSettings({
                          ...settings,
                          about: { ...settings.about, albumCategories: next },
                        });
                      }}
                      className={inputCls}
                    />
                    <input
                      type="text"
                      value={cat.subtitle}
                      placeholder="Short subtitle"
                      onChange={(e) => {
                        const next = [...settings.about.albumCategories];
                        next[idx] = { ...next[idx], subtitle: e.target.value };
                        setSettings({
                          ...settings,
                          about: { ...settings.about, albumCategories: next },
                        });
                      }}
                      className={inputCls}
                    />
                    <input
                      type="text"
                      value={(cat.subCategories || []).join(', ')}
                      placeholder="Sub-categories (comma separated, optional)"
                      onChange={(e) => {
                        const subs = e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean);
                        const next = [...settings.about.albumCategories];
                        next[idx] = { ...next[idx], subCategories: subs };
                        setSettings({
                          ...settings,
                          about: { ...settings.about, albumCategories: next },
                        });
                      }}
                      className={inputCls}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Album Photos Manager */}
            <div className="space-y-3 pt-2 border-t border-[#E2E8EF]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="admin-ui-subheading text-[13px] text-[#1C2733]">
                    Album Photos ({settings.about.albumPhotos.length})
                  </h3>
                  <select
                    value={albumFilterCat}
                    onChange={(e) => setAlbumFilterCat(e.target.value)}
                    className="px-3 py-1.5 border border-[#E4EAF1] bg-white text-[12px] rounded-xl"
                  >
                    <option value="all">All Categories</option>
                    {settings.about.albumCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1677C8] hover:bg-[#12345A] text-white text-[12px] font-semibold rounded-xl cursor-pointer transition-colors">
                    {uploadingKey === 'albumPhotos' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>Upload Album Photos</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      onChange={(e) => {
                        void handleUploadAlbumPhotos(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setPickerTarget({ type: 'addAlbumPhoto' })}
                    className={btnSecondaryCls}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add from Library</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {settings.about.albumPhotos.map((ph, idx) => {
                  if (albumFilterCat !== 'all' && ph.mainCategoryId !== albumFilterCat) return null;
                  const parentCat = settings.about.albumCategories.find(
                    (c) => c.id === ph.mainCategoryId
                  );
                  const subOptions = parentCat?.subCategories || [];
                  return (
                    <div
                      key={ph.id}
                      className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start p-3.5 bg-[#F4F7FB] border border-[#E4EAF1] rounded-xl"
                    >
                      <div className="md:col-span-2 space-y-1.5">
                        <div className="aspect-[16/10] overflow-hidden rounded-lg border border-[#E4EAF1] bg-white">
                          <img
                            src={ph.src}
                            alt={ph.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setPickerTarget({ type: 'replaceAlbumPhoto', index: idx })}
                          className="w-full py-1 border border-[#D4DDE7] bg-white text-[11px] font-semibold text-[#1264A0] hover:bg-[#F7F9FB] cursor-pointer"
                        >
                          Replace Image
                        </button>
                      </div>

                      <div className="md:col-span-9 space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={ph.title}
                            placeholder="Photo Title"
                            onChange={(e) => {
                              const next = [...settings.about.albumPhotos];
                              next[idx] = { ...next[idx], title: e.target.value };
                              setSettings({
                                ...settings,
                                about: { ...settings.about, albumPhotos: next },
                              });
                            }}
                            className={inputCls}
                          />
                          <select
                            value={ph.mainCategoryId}
                            onChange={(e) => {
                              const newCat = settings.about.albumCategories.find(
                                (c) => c.id === e.target.value
                              );
                              const next = [...settings.about.albumPhotos];
                              next[idx] = {
                                ...next[idx],
                                mainCategoryId: e.target.value,
                                subCategory: newCat?.subCategories?.[0] || null,
                              };
                              setSettings({
                                ...settings,
                                about: { ...settings.about, albumPhotos: next },
                              });
                            }}
                            className={inputCls}
                          >
                            {settings.about.albumCategories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                          <select
                            value={ph.subCategory || ''}
                            disabled={subOptions.length === 0}
                            onChange={(e) => {
                              const next = [...settings.about.albumPhotos];
                              next[idx] = {
                                ...next[idx],
                                subCategory: e.target.value || null,
                              };
                              setSettings({
                                ...settings,
                                about: { ...settings.about, albumPhotos: next },
                              });
                            }}
                            className={`${inputCls} disabled:opacity-50`}
                          >
                            {subOptions.length === 0 ? (
                              <option value="">No sub-category</option>
                            ) : (
                              subOptions.map((sub) => (
                                <option key={sub} value={sub}>
                                  {sub}
                                </option>
                              ))
                            )}
                          </select>
                        </div>
                        <input
                          type="text"
                          value={ph.caption}
                          placeholder="Short description shown on album card"
                          onChange={(e) => {
                            const next = [...settings.about.albumPhotos];
                            next[idx] = { ...next[idx], caption: e.target.value };
                            setSettings({
                              ...settings,
                              about: { ...settings.about, albumPhotos: next },
                            });
                          }}
                          className={inputCls}
                        />
                      </div>

                      <div className="md:col-span-1 flex md:flex-col items-center justify-end gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const next = [...settings.about.albumPhotos];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            setSettings({
                              ...settings,
                              about: { ...settings.about, albumPhotos: next },
                            });
                          }}
                          className="p-1.5 bg-white border border-[#E2E8EF] disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === settings.about.albumPhotos.length - 1}
                          onClick={() => {
                            const next = [...settings.about.albumPhotos];
                            [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                            setSettings({
                              ...settings,
                              about: { ...settings.about, albumPhotos: next },
                            });
                          }}
                          className="p-1.5 bg-white border border-[#E2E8EF] disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSettings({
                              ...settings,
                              about: {
                                ...settings.about,
                                albumPhotos: settings.about.albumPhotos.filter((_, i) => i !== idx),
                              },
                            })
                          }
                          className="p-1.5 bg-white border border-[#E2E8EF] text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: CONTACT, MAP & SOCIAL ==================== */}
      {tab === 'contact' && (
        <div className="space-y-6">
          <div className={cardCls}>
            <div className="border-b border-[#E2E8EF] pb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="admin-section-heading text-xl text-[#1C2733]">
                1. Contact Page Header &amp; Desk Headings
              </h2>
              <Link
                to="/contact"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1264A0] hover:underline"
              >
                <span>Open Contact Page</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Contact Eyebrow</label>
                <input
                  type="text"
                  value={settings.contact.pageEyebrow}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, pageEyebrow: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Contact Page Headline</label>
                <input
                  type="text"
                  value={settings.contact.pageHeading}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, pageHeading: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Contact Page Subtitle</label>
              <textarea
                rows={2}
                value={settings.contact.pageSubtitle}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    contact: { ...settings.contact, pageSubtitle: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Enquiry Form Title</label>
                <input
                  type="text"
                  value={settings.contact.formHeading}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, formHeading: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Direct Desk Eyebrow</label>
                <input
                  type="text"
                  value={settings.contact.deskEyebrow}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, deskEyebrow: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Direct Desk Heading</label>
                <input
                  type="text"
                  value={settings.contact.deskHeading}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, deskHeading: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div className={cardCls}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8EF] pb-3">
              <h2 className="admin-section-heading text-xl text-[#1C2733]">
                2. Direct Phone, WhatsApp, Address &amp; Map Coordinates
              </h2>
              <label className="inline-flex items-center gap-2 rounded-xl border border-[#DCE6F2] bg-[#F7FAFE] px-3 py-1.5 text-[12.5px] font-semibold text-[#12345A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.contact.callEnabled !== false}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, callEnabled: e.target.checked },
                    })
                  }
                />
                <span>
                  Public Call Button:{' '}
                  <strong
                    className={
                      settings.contact.callEnabled !== false ? 'text-[#16A36A]' : 'text-[#DC4C4C]'
                    }
                  >
                    {settings.contact.callEnabled !== false ? 'Enabled' : 'Disabled'}
                  </strong>
                </span>
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Business Phone (+91 auto-formatted for India &amp; NRI callers)
                </label>
                <input
                  type="text"
                  value={settings.contact.phone || ''}
                  placeholder="+91 98XXX XXXXX"
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, phone: e.target.value || null },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Official Email Address
                </label>
                <input
                  type="email"
                  value={settings.contact.email || ''}
                  placeholder="info@gracesrk.com"
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, email: e.target.value || null },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Official WhatsApp Number (Country Code + Digits, e.g. 9198XXXXXXXX)
                </label>
                <input
                  type="text"
                  value={settings.contact.whatsappNumber || ''}
                  placeholder="9198XXXXXXXX"
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, whatsappNumber: e.target.value || null },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Consultation Hours</label>
                <input
                  type="text"
                  value={settings.contact.officeHours}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, officeHours: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1">Office Address</label>
              <textarea
                rows={2}
                value={settings.contact.officeAddress || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    contact: { ...settings.contact, officeAddress: e.target.value || null },
                  })
                }
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1">
                Default WhatsApp Prefill Message
              </label>
              <input
                type="text"
                value={settings.contact.whatsappDefaultMessage}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    contact: { ...settings.contact, whatsappDefaultMessage: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Calling Disabled Popup Heading
                </label>
                <input
                  type="text"
                  value={settings.contact.callDisabledTitle || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, callDisabledTitle: e.target.value },
                    })
                  }
                  placeholder={DEFAULT_WEBSITE_SETTINGS.contact.callDisabledTitle}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Calling Disabled Popup Message
                </label>
                <input
                  type="text"
                  value={settings.contact.callDisabledMessage || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, callDisabledMessage: e.target.value },
                    })
                  }
                  placeholder={DEFAULT_WEBSITE_SETTINGS.contact.callDisabledMessage}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Google Maps Embed URL (Optional iframe override)
                </label>
                <input
                  type="text"
                  value={settings.contact.googleMapsEmbedUrl || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, googleMapsEmbedUrl: e.target.value || null },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Google Maps Location / Directions URL
                </label>
                <input
                  type="text"
                  placeholder={DEFAULT_OFFICE_MAPS_URL}
                  value={settings.contact.googleMapsDirectionsUrl || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const parsed = extractLatLngFromGoogleMapsText(val);
                    setSettings({
                      ...settings,
                      contact: {
                        ...settings.contact,
                        googleMapsDirectionsUrl: val || null,
                        officeLat: parsed?.lat ?? settings.contact.officeLat ?? null,
                        officeLng: parsed?.lng ?? settings.contact.officeLng ?? null,
                      },
                    });
                  }}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="border-t border-[#E2E8EF] pt-4 space-y-3">
              <div>
                <h3 className="admin-ui-subheading text-[13px] text-[#1C2733]">
                  Footer Social Buttons (WhatsApp + LinkedIn, YouTube, Facebook, Instagram)
                </h3>
                <p className="text-[12px] text-[#55565A]">
                  WhatsApp uses the Official WhatsApp Number configured above. Enter profile URLs below for the remaining social channels.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(['LinkedIn', 'YouTube', 'Facebook', 'Instagram'] as const).map((platform) => {
                  const currentItem = (settings.contact.socialLinks || []).find(
                    (s) => s.platform === platform
                  );
                  return (
                    <div key={platform}>
                      <label className="block text-[12px] font-semibold mb-1">
                        {platform} URL
                      </label>
                      <input
                        type="text"
                        value={currentItem?.url || ''}
                        placeholder={`https://${platform.toLowerCase()}.com/...`}
                        onChange={(e) => {
                          const nextVal = e.target.value.trim() || null;
                          const existing = settings.contact.socialLinks || [];
                          const ordered = (
                            ['LinkedIn', 'YouTube', 'Facebook', 'Instagram'] as const
                          ).map((pl) => ({
                            platform: pl,
                            url:
                              pl === platform
                                ? nextVal
                                : existing.find((s) => s.platform === pl)?.url ?? null,
                          }));
                          setSettings({
                            ...settings,
                            contact: { ...settings.contact, socialLinks: ordered },
                          });
                        }}
                        className={inputCls}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: JOIN WITH US ==================== */}
      {tab === 'join' && (
        <div className="space-y-6">
          <div className={cardCls}>
            <div className="border-b border-[#E2E8EF] pb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="admin-section-heading text-xl text-[#1C2733]">
                1. Join Page Header &amp; Availability
              </h2>
              <Link
                to="/join"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1264A0] hover:underline"
              >
                <span>Open Join Page</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Page Eyebrow</label>
                <input
                  type="text"
                  value={settings.join.eyebrow}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      join: { ...settings.join, eyebrow: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Main H1 Headline</label>
                <input
                  type="text"
                  value={settings.join.headline}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      join: { ...settings.join, headline: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Supporting Copy</label>
              <textarea
                rows={2}
                value={settings.join.supportingText}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    join: { ...settings.join, supportingText: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
            <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.join.isApplicationsOpen}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    join: { ...settings.join, isApplicationsOpen: e.target.checked },
                  })
                }
              />
              <span className="font-medium text-[#1C2733]">
                Accept Online Join / Partner Applications
              </span>
            </label>
          </div>

          <JoinCommissionAdminPanel
            commissionSubheading={settings.join.commissionSubheading}
            commissionHeading={settings.join.commissionHeading}
            commissionSteps={settings.join.commissionSteps}
            onHeadingsChange={(field, value) =>
              setSettings({
                ...settings,
                join: { ...settings.join, [field]: value },
              })
            }
            onSettingsSynced={async (rawSettings) => {
              setSettings(mergeWebsiteSettings(rawSettings as Partial<WebsiteSettingsData>));
              await refreshSiteData(true);
            }}
            onNotify={(type, message) => setFeedback({ type, text: message })}
          />

          <div className={cardCls}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8EF] pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#1264A0]" />
                <div>
                  <h2 className="admin-section-heading text-xl text-[#1C2733]">
                    3. Rules &amp; Regulations ({settings.join.rulesItems.length})
                  </h2>
                  <p className="text-[12px] text-[#55565A]">
                    Displayed directly above &quot;Join as Individual&quot; and &quot;Join as a Team&quot; on the Join With Us page.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSettings({
                    ...settings,
                    join: {
                      ...settings.join,
                      rulesConfigured: true,
                      rulesItems: [...settings.join.rulesItems, ''],
                    },
                  })
                }
                className={btnSecondaryCls}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Rule Point</span>
              </button>
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1">
                Section Heading
              </label>
              <input
                type="text"
                value={settings.join.rulesHeading}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    join: { ...settings.join, rulesHeading: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>

            <div className="space-y-2.5">
              {settings.join.rulesItems.map((rule, rIdx) => (
                <div key={`rule-${rIdx}`} className="flex items-center gap-2">
                  <span className="w-7 text-center text-[12px] font-bold text-[#12345A]">
                    {rIdx + 1}.
                  </span>
                  <input
                    type="text"
                    value={rule}
                    placeholder="Enter rule or guideline..."
                    onChange={(e) => {
                      const next = [...settings.join.rulesItems];
                      next[rIdx] = e.target.value;
                      setSettings({
                        ...settings,
                        join: { ...settings.join, rulesConfigured: true, rulesItems: next },
                      });
                    }}
                    className={`${inputCls} flex-1`}
                  />
                  <button
                    type="button"
                    title="Move Up"
                    disabled={rIdx === 0}
                    onClick={() => {
                      const next = [...settings.join.rulesItems];
                      [next[rIdx], next[rIdx - 1]] = [next[rIdx - 1], next[rIdx]];
                      setSettings({
                        ...settings,
                        join: { ...settings.join, rulesConfigured: true, rulesItems: next },
                      });
                    }}
                    className="p-2 bg-white border border-[#E2E8EF] rounded cursor-pointer disabled:opacity-40"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Move Down"
                    disabled={rIdx === settings.join.rulesItems.length - 1}
                    onClick={() => {
                      const next = [...settings.join.rulesItems];
                      [next[rIdx], next[rIdx + 1]] = [next[rIdx + 1], next[rIdx]];
                      setSettings({
                        ...settings,
                        join: { ...settings.join, rulesConfigured: true, rulesItems: next },
                      });
                    }}
                    className="p-2 bg-white border border-[#E2E8EF] rounded cursor-pointer disabled:opacity-40"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Remove Rule"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        join: {
                          ...settings.join,
                          rulesConfigured: true,
                          rulesItems: settings.join.rulesItems.filter((_, idx) => idx !== rIdx),
                        },
                      })
                    }
                    className="p-2 bg-white border border-[#E2E8EF] rounded text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className={cardCls}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8EF] pb-3">
              <h2 className="admin-section-heading text-xl text-[#1C2733]">
                4. Collaboration Tracks ({settings.join.tracks.length})
              </h2>
              <button
                type="button"
                onClick={() =>
                  setSettings({
                    ...settings,
                    join: {
                      ...settings.join,
                      tracks: [
                        ...settings.join.tracks,
                        {
                          id: `track-${Date.now()}`,
                          code: String(settings.join.tracks.length + 1).padStart(2, '0'),
                          title: 'New Collaboration Track',
                          status: 'Configurable — Confirm Directly',
                          summary: '',
                          suitableFor: [],
                          verifiedBenefitsNote: '',
                        },
                      ],
                    },
                  })
                }
                className={btnSecondaryCls}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Track</span>
              </button>
            </div>

            <div className="space-y-4">
              {settings.join.tracks.map((tr, idx) => (
                <div key={tr.id} className={subCardCls}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-[#1264A0]">Track {tr.code}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSettings({
                          ...settings,
                          join: {
                            ...settings.join,
                            tracks: settings.join.tracks.filter((_, i) => i !== idx),
                          },
                        })
                      }
                      className="text-red-600 hover:text-red-800 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <input
                      type="text"
                      value={tr.code}
                      placeholder="01"
                      onChange={(e) => {
                        const next = [...settings.join.tracks];
                        next[idx] = { ...next[idx], code: e.target.value };
                        setSettings({ ...settings, join: { ...settings.join, tracks: next } });
                      }}
                      className={`${inputCls} md:col-span-2`}
                    />
                    <input
                      type="text"
                      value={tr.title}
                      placeholder="Track Title"
                      onChange={(e) => {
                        const next = [...settings.join.tracks];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setSettings({ ...settings, join: { ...settings.join, tracks: next } });
                      }}
                      className={`${inputCls} md:col-span-6`}
                    />
                    <select
                      value={tr.status}
                      onChange={(e) => {
                        const next = [...settings.join.tracks];
                        next[idx] = {
                          ...next[idx],
                          status: e.target.value as 'Configurable — Confirm Directly' | 'Active',
                        };
                        setSettings({ ...settings, join: { ...settings.join, tracks: next } });
                      }}
                      className={`${inputCls} md:col-span-4`}
                    >
                      <option value="Configurable — Confirm Directly">
                        Configurable — Confirm Directly
                      </option>
                      <option value="Active">Active</option>
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={tr.summary}
                    placeholder="Track Overview Summary"
                    onChange={(e) => {
                      const next = [...settings.join.tracks];
                      next[idx] = { ...next[idx], summary: e.target.value };
                      setSettings({ ...settings, join: { ...settings.join, tracks: next } });
                    }}
                    className={inputCls}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Engagement Fit Bullets (one per line)
                      </label>
                      <textarea
                        rows={3}
                        value={(tr.suitableFor || []).join('\n')}
                        onChange={(e) => {
                          const next = [...settings.join.tracks];
                          next[idx] = {
                            ...next[idx],
                            suitableFor: e.target.value.split('\n'),
                          };
                          setSettings({ ...settings, join: { ...settings.join, tracks: next } });
                        }}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Terms &amp; Verification Note
                      </label>
                      <textarea
                        rows={3}
                        value={tr.verifiedBenefitsNote}
                        onChange={(e) => {
                          const next = [...settings.join.tracks];
                          next[idx] = { ...next[idx], verifiedBenefitsNote: e.target.value };
                          setSettings({ ...settings, join: { ...settings.join, tracks: next } });
                        }}
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 5: PORTFOLIO, ENGINEERING & GALLERY ==================== */}
      {tab === 'pages' && (
        <div className="space-y-6">
          <div className={cardCls}>
            <div className="border-b border-[#E2E8EF] pb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="admin-section-heading text-xl text-[#1C2733]">
                1. Properties Portfolio Header (/properties)
              </h2>
              <Link
                to="/admin/properties"
                className="text-[12px] font-semibold text-[#1264A0] hover:underline"
              >
                Manage Individual Lands &amp; Plots →
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Portfolio Eyebrow</label>
                <input
                  type="text"
                  value={settings.pages.propertiesEyebrow}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      pages: { ...settings.pages, propertiesEyebrow: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Main H1 Heading</label>
                <input
                  type="text"
                  value={settings.pages.propertiesTitle}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      pages: { ...settings.pages, propertiesTitle: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Portfolio Subtitle</label>
              <textarea
                rows={2}
                value={settings.pages.propertiesSubtitle}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    pages: { ...settings.pages, propertiesSubtitle: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
          </div>

          <div className={cardCls}>
            <div className="border-b border-[#E2E8EF] pb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="admin-section-heading text-xl text-[#1C2733]">
                2. Land Development Standards Page (/land-development)
              </h2>
              <Link
                to="/land-development"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1264A0] hover:underline"
              >
                <span>Open Engineering Page</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Page Eyebrow</label>
                <input
                  type="text"
                  value={settings.pages.landEyebrow}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      pages: { ...settings.pages, landEyebrow: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Main H1 Heading</label>
                <input
                  type="text"
                  value={settings.pages.landTitle}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      pages: { ...settings.pages, landTitle: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Page Subtitle</label>
                <textarea
                  rows={2}
                  value={settings.pages.landSubtitle}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      pages: { ...settings.pages, landSubtitle: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  Bottom Specifications CTA Title
                </label>
                <input
                  type="text"
                  value={settings.pages.landCtaTitle}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      pages: { ...settings.pages, landCtaTitle: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#E2E8EF]">
              <h3 className="admin-ui-subheading text-[13px] text-[#1C2733]">
                Development Stages ({settings.pages.landPillars.length})
              </h3>
              {settings.pages.landPillars.map((lp, idx) => (
                <div key={idx} className={subCardCls}>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                    <div className="md:col-span-3 space-y-1.5">
                      <div className="aspect-[16/10] overflow-hidden rounded border border-[#E2E8EF] bg-white">
                        <img
                          src={lp.image}
                          alt={lp.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex gap-1.5">
                        <label className={`${btnSecondaryCls} flex-1 justify-center`}>
                          <Upload className="w-3 h-3" />
                          <span>Upload</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => {
                              void handleSingleImageUpload(`pillar-${idx}`, e.target.files, (url) =>
                                setSettings((prev) => {
                                  if (!prev) return prev;
                                  const next = [...prev.pages.landPillars];
                                  next[idx] = { ...next[idx], image: url };
                                  return { ...prev, pages: { ...prev.pages, landPillars: next } };
                                })
                              );
                              e.target.value = '';
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setPickerTarget({ type: 'landPillarImage', index: idx })}
                          className={`${btnSecondaryCls} flex-1 justify-center`}
                        >
                          <ImageIcon className="w-3 h-3" />
                          <span>Pick</span>
                        </button>
                      </div>
                    </div>
                    <div className="md:col-span-9 space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <input
                          type="text"
                          value={lp.code}
                          placeholder="01"
                          onChange={(e) => {
                            const next = [...settings.pages.landPillars];
                            next[idx] = { ...next[idx], code: e.target.value };
                            setSettings({
                              ...settings,
                              pages: { ...settings.pages, landPillars: next },
                            });
                          }}
                          className={inputCls}
                        />
                        <input
                          type="text"
                          value={lp.title}
                          placeholder="Stage Title"
                          onChange={(e) => {
                            const next = [...settings.pages.landPillars];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setSettings({
                              ...settings,
                              pages: { ...settings.pages, landPillars: next },
                            });
                          }}
                          className={`${inputCls} sm:col-span-3`}
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={lp.description}
                        placeholder="Stage description"
                        onChange={(e) => {
                          const next = [...settings.pages.landPillars];
                          next[idx] = { ...next[idx], description: e.target.value };
                          setSettings({
                            ...settings,
                            pages: { ...settings.pages, landPillars: next },
                          });
                        }}
                        className={inputCls}
                      />
                      <input
                        type="text"
                        value={lp.caption}
                        placeholder="Photo caption"
                        onChange={(e) => {
                          const next = [...settings.pages.landPillars];
                          next[idx] = { ...next[idx], caption: e.target.value };
                          setSettings({
                            ...settings,
                            pages: { ...settings.pages, landPillars: next },
                          });
                        }}
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={cardCls}>
            <div className="border-b border-[#E2E8EF] pb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="admin-section-heading text-xl text-[#1C2733]">
                3. Visual &amp; Site Gallery Archive (/gallery)
              </h2>
              <Link
                to="/gallery"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1264A0] hover:underline"
              >
                <span>Open Gallery Page</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Gallery Eyebrow</label>
                <input
                  type="text"
                  value={settings.pages.galleryEyebrow}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      pages: { ...settings.pages, galleryEyebrow: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Gallery Headline</label>
                <input
                  type="text"
                  value={settings.pages.galleryTitle}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      pages: { ...settings.pages, galleryTitle: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Gallery Subtitle</label>
              <textarea
                rows={2}
                value={settings.pages.gallerySubtitle}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    pages: { ...settings.pages, gallerySubtitle: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
          </div>
        </div>
      )}

      {/* Sticky Bottom Save Action Bar */}
      <div className="sticky bottom-4 z-30 bg-white/95 backdrop-blur-md border border-[#E4EAF1] shadow-[0_18px_38px_-16px_rgba(11,37,69,0.35)] px-5 py-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-3">
        <div className="text-[12.5px] text-[#708198]">
          Active CMS Section: <strong className="text-[#172B42]">{previewMeta.label}</strong>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to={previewMeta.path}
            target="_blank"
            rel="noopener noreferrer"
            className={`${adminBtnSecondaryCls} py-2`}
          >
            <span>Preview Live Page</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <button type="submit" disabled={saving} className={adminBtnPrimaryCls}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Publishing...' : 'Publish Website Changes'}</span>
          </button>
        </div>
      </div>

      <MediaPickerModal
        open={Boolean(pickerTarget)}
        onClose={() => setPickerTarget(null)}
        defaultCategory="website-cms"
        onSelect={(media) => {
          if (!pickerTarget) return;
          if (pickerTarget.type === 'homeHeroBg') {
            setSettings({
              ...settings,
              home: { ...settings.home, heroBgImage: media.url },
            });
          } else if (pickerTarget.type === 'aboutLeadershipBg') {
            setSettings({
              ...settings,
              about: { ...settings.about, leadershipBgImage: media.url },
            });
          } else if (pickerTarget.type === 'aboutLeadershipPortrait') {
            setSettings({
              ...settings,
              about: { ...settings.about, leadershipPortraitImage: media.url },
            });
          } else if (pickerTarget.type === 'addAlbumPhoto') {
            const cat =
              (albumFilterCat !== 'all' &&
                settings.about.albumCategories.find((c) => c.id === albumFilterCat)) ||
              settings.about.albumCategories[0];
            if (!cat) return;
            setSettings({
              ...settings,
              about: {
                ...settings.about,
                albumPhotos: [
                  ...settings.about.albumPhotos,
                  {
                    id: `album-${Date.now()}`,
                    src: media.url,
                    title: media.originalName?.replace(/\.[^.]+$/, '') || 'Selected Album Photo',
                    caption: media.altText || '',
                    mainCategoryId: cat.id,
                    subCategory: cat.subCategories?.[0] || null,
                  },
                ],
              },
            });
          } else if (pickerTarget.type === 'replaceAlbumPhoto') {
            const next = [...settings.about.albumPhotos];
            if (next[pickerTarget.index]) {
              next[pickerTarget.index] = { ...next[pickerTarget.index], src: media.url };
              setSettings({
                ...settings,
                about: { ...settings.about, albumPhotos: next },
              });
            }
          } else if (pickerTarget.type === 'oldLandImage') {
            const next = [...settings.about.oldLands];
            if (next[pickerTarget.index]) {
              next[pickerTarget.index] = {
                ...next[pickerTarget.index],
                imageUrl: media.url,
              };
              setSettings({
                ...settings,
                about: { ...settings.about, oldLands: next },
              });
            }
          } else if (pickerTarget.type === 'landPillarImage') {
            const next = [...settings.pages.landPillars];
            if (next[pickerTarget.index]) {
              next[pickerTarget.index] = { ...next[pickerTarget.index], image: media.url };
              setSettings({
                ...settings,
                pages: { ...settings.pages, landPillars: next },
              });
            }
          }
        }}
      />
    </form>
  );
}
