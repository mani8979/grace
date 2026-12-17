import React, { useEffect, useState } from 'react';
import {
  Save,
  Image as ImageIcon,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { WebsiteSettingsData, useSiteData } from '../../context/SiteDataContext';
import { MediaPickerModal } from '../../admin/components/MediaPickerModal';
import { usePageMeta } from '../../utils/usePageMeta';

interface PropChoice {
  _id: string;
  title: string;
  featured: boolean;
}

export function AdminWebsiteContentPage() {
  usePageMeta({
    title: 'Website Content CMS | Grace SRK Admin',
    description: 'Manage Home hero, About copy, Contact info, WhatsApp, Maps, and Join configuration.',
  });

  const { refreshSiteData } = useSiteData();
  const [tab, setTab] = useState<'home' | 'about' | 'contact' | 'join'>('home');
  const [settings, setSettings] = useState<WebsiteSettingsData | null>(null);
  const [properties, setProperties] = useState<PropChoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pickerTarget, setPickerTarget] = useState<null | 'homeHeroBg' | 'aboutHero'>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<{ settings: WebsiteSettingsData }>('/api/admin/settings'),
      apiRequest<{ properties: PropChoice[] }>('/api/admin/properties?limit=50'),
    ])
      .then(([sRes, pRes]) => {
        setSettings(sRes.settings);
        setProperties(pRes.properties || []);
      })
      .catch((err) => {
        setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to load settings.' });
      })
      .finally(() => setLoading(false));
  }, []);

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
      setSettings(res.settings);
      await refreshSiteData();
      setFeedback({ type: 'ok', text: res.message || 'Website content updated and live.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="py-20 flex items-center justify-center gap-2 text-[#55565A]">
        <Loader2 className="w-5 h-5 animate-spin text-[#1264A0]" />
        Loading Website CMS...
      </div>
    );
  }

  const inputCls =
    'w-full px-3 py-2.5 bg-white border border-[#D4DDE7] text-[13px] text-[#1C2733] rounded-[2px] focus:outline-none focus:border-[#1264A0]';

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap border border-[#E2E8EF] bg-white">
          {(
            [
              { key: 'home', label: 'Home Hero & Featured' },
              { key: 'about', label: 'About Page' },
              { key: 'contact', label: 'Contact & WhatsApp' },
              { key: 'join', label: 'Join & Brand' },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-4 py-2.5 text-[13px] font-semibold cursor-pointer ${
                tab === t.key ? 'bg-[#1264A0] text-white' : 'text-[#55565A] hover:text-[#1264A0]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px] cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>Publish Website Changes</span>
        </button>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`p-3.5 border text-[13px] flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-[#F7F9FB] border-[#1264A0]/40 text-[#1C2733]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 text-[#1264A0]" /> : <AlertCircle className="w-4 h-4" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {tab === 'home' && (
        <div className="bg-white border border-[#E2E8EF] p-6 space-y-5">
          <div className="bg-[#F7F9FB] border-l-2 border-[#20B7D5] p-3.5 text-[12px] text-[#55565A]">
            The Telugu-English headline preserves bilingual local outreach on the Hero only, while supporting descriptions and internal pages stay in clear English.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold mb-1">Hero Telugu-English Headline</label>
              <input
                type="text"
                value={settings.home.heroHeadlineTe}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    home: { ...settings.home, heroHeadlineTe: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">English Toggle Headline</label>
              <input
                type="text"
                value={settings.home.heroHeadlineEn}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    home: { ...settings.home, heroHeadlineEn: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold mb-1">Hero Supporting Text (English)</label>
            <textarea
              rows={2}
              value={settings.home.heroSupportingText}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  home: { ...settings.home, heroSupportingText: e.target.value },
                })
              }
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold mb-1">Hero Background Photo</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.home.heroBgImage}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      home: { ...settings.home, heroBgImage: e.target.value },
                    })
                  }
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() => setPickerTarget('homeHeroBg')}
                  className="px-3.5 py-2 border border-[#1264A0] text-[#1264A0] text-[12px] font-semibold whitespace-nowrap cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 inline mr-1" /> Pick
                </button>
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Hero Location Eyebrow</label>
              <input
                type="text"
                value={settings.home.heroLocationLabel}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    home: { ...settings.home, heroLocationLabel: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[12px] font-semibold mb-1">Primary CTA Label</label>
              <input
                type="text"
                value={settings.home.heroPrimaryCtaLabel}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    home: { ...settings.home, heroPrimaryCtaLabel: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Primary CTA Link</label>
              <input
                type="text"
                value={settings.home.heroPrimaryCtaLink}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    home: { ...settings.home, heroPrimaryCtaLink: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Secondary CTA Label</label>
              <input
                type="text"
                value={settings.home.heroSecondaryCtaLabel}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    home: { ...settings.home, heroSecondaryCtaLabel: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Secondary CTA Link</label>
              <input
                type="text"
                value={settings.home.heroSecondaryCtaLink}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    home: { ...settings.home, heroSecondaryCtaLink: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#E2E8EF] space-y-3">
            <h3 className="admin-ui-subheading text-[13px] text-[#1C2733]">
              Featured Properties on Homepage
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {properties.map((p) => {
                const selectedIds = settings.home.featuredPropertyIds || [];
                const checked = selectedIds.includes(p._id);
                return (
                  <label key={p._id} className="flex items-center gap-2 p-2.5 border border-[#E2E8EF] bg-[#F7F9FB] text-[13px] cursor-pointer">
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
      )}

      {tab === 'about' && (
        <div className="bg-white border border-[#E2E8EF] p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold mb-1">About Eyebrow</label>
              <input
                type="text"
                value={settings.about.eyebrow}
                onChange={(e) =>
                  setSettings({ ...settings, about: { ...settings.about, eyebrow: e.target.value } })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">About Headline</label>
              <input
                type="text"
                value={settings.about.headline}
                onChange={(e) =>
                  setSettings({ ...settings, about: { ...settings.about, headline: e.target.value } })
                }
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1">Company Introduction Paragraph</label>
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
            <label className="block text-[12px] font-semibold mb-1">Supporting Description Paragraph</label>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold mb-1">About Hero Image</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.about.heroImage}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      about: { ...settings.about, heroImage: e.target.value },
                    })
                  }
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() => setPickerTarget('aboutHero')}
                  className="px-3.5 py-2 border border-[#1264A0] text-[#1264A0] text-[12px] font-semibold cursor-pointer"
                >
                  Pick
                </button>
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Hero Image Caption</label>
              <input
                type="text"
                value={settings.about.heroImageCaption}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    about: { ...settings.about, heroImageCaption: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#E2E8EF]">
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
      )}

      {tab === 'contact' && (
        <div className="bg-white border border-[#E2E8EF] p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold mb-1">Business Phone</label>
              <input
                type="text"
                value={settings.contact.phone || ''}
                placeholder="+91 891 ..."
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
              <label className="block text-[12px] font-semibold mb-1">Official Email Address</label>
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
            <label className="block text-[12px] font-semibold mb-1">Default WhatsApp Prefill Message</label>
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
              <label className="block text-[12px] font-semibold mb-1">Google Maps Embed URL</label>
              <input
                type="url"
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
              <label className="block text-[12px] font-semibold mb-1">Google Maps Directions Link</label>
              <input
                type="url"
                value={settings.contact.googleMapsDirectionsUrl || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    contact: { ...settings.contact, googleMapsDirectionsUrl: e.target.value || null },
                  })
                }
                className={inputCls}
              />
            </div>
          </div>

          <div className="border-t border-[#E2E8EF] pt-4 space-y-3">
            <h3 className="admin-ui-subheading text-[13px] text-[#1C2733]">
              Footer Social Channels (LinkedIn, YouTube, Facebook, Instagram)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(['LinkedIn', 'YouTube', 'Facebook', 'Instagram'] as const).map((platform) => {
                const currentItem = (settings.contact.socialLinks || []).find(
                  (s) => s.platform === platform
                );
                return (
                  <div key={platform}>
                    <label className="block text-[12px] font-semibold mb-1">{platform} URL</label>
                    <input
                      type="url"
                      value={currentItem?.url || ''}
                      placeholder={`https://${platform.toLowerCase()}.com/...`}
                      onChange={(e) => {
                        const nextVal = e.target.value.trim() || null;
                        const existing = settings.contact.socialLinks || [];
                        const ordered = (['LinkedIn', 'Instagram', 'Facebook', 'YouTube'] as const).map(
                          (pl) => ({
                            platform: pl,
                            url:
                              pl === platform
                                ? nextVal
                                : existing.find((s) => s.platform === pl)?.url ?? null,
                          })
                        );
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
      )}

      {tab === 'join' && (
        <div className="bg-white border border-[#E2E8EF] p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold mb-1">Join Page Headline</label>
              <input
                type="text"
                value={settings.join.headline}
                onChange={(e) =>
                  setSettings({ ...settings, join: { ...settings.join, headline: e.target.value } })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Brand Legal Name</label>
              <input
                type="text"
                value={settings.brand.legalName}
                onChange={(e) =>
                  setSettings({ ...settings, brand: { ...settings.brand, legalName: e.target.value } })
                }
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold mb-1">Join Supporting Text</label>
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
            <span className="font-medium text-[#1C2733]">Accept Online Join / Partner Applications</span>
          </label>
        </div>
      )}

      <MediaPickerModal
        open={Boolean(pickerTarget)}
        onClose={() => setPickerTarget(null)}
        defaultCategory="website-cms"
        onSelect={(media) => {
          if (pickerTarget === 'homeHeroBg') {
            setSettings({
              ...settings,
              home: { ...settings.home, heroBgImage: media.url },
            });
          } else if (pickerTarget === 'aboutHero') {
            setSettings({
              ...settings,
              about: { ...settings.about, heroImage: media.url },
            });
          }
        }}
      />
    </form>
  );
}
