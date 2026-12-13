import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  Save,
  ArrowLeft,
  Image as ImageIcon,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Grid3X3,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { MediaPickerModal } from '../../admin/components/MediaPickerModal';
import { usePageMeta } from '../../utils/usePageMeta';

interface GalleryItem {
  url: string;
  alt: string;
  caption: string;
  isIllustrative: boolean;
  order: number;
}

interface InfraItem {
  title: string;
  specification: string;
}

interface ConnectivityItem {
  label: string;
  detail: string;
  verified: boolean;
}

function makeSlug(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function AdminPropertyFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAdminAuth();

  usePageMeta({
    title: isEdit ? 'Edit Property | Grace SRK Admin' : 'Add New Property | Grace SRK Admin',
    description: 'Manage full property details, gallery images, approvals, and SEO settings.',
  });

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [slugManual, setSlugManual] = useState(isEdit);

  const [pickerTarget, setPickerTarget] = useState<
    null | 'hero' | 'layout' | 'gallery'
  >(null);

  const [form, setForm] = useState({
    title: '',
    slug: '',
    category: 'Residential Plots',
    shortIntro: '',
    description: '',
    location: '',
    locality: '',
    city: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    pincode: '',
    latitude: '',
    longitude: '',
    googleMapsEmbedUrl: '',
    googleMapsLink: '',
    totalLandArea: '',
    totalPlots: '0',
    plotSizeOptions: '',
    plotSizeTier: 'Details Coming Soon',
    priceDisplay: 'Details Coming Soon',
    priceMin: '',
    priceMax: '',
    developmentStatus: 'Upcoming',
    availabilityStatus: 'Available',
    featured: false,
    isPublished: true,
    isSampleConcept: false,
    heroImage: '/images/hero-plotted-layout.jpg',
    heroImageCaption: '',
    isIllustrativeMedia: false,
    layoutPlanImageUrl: '',
    layoutPlanCaption: 'Master layout plan will be published once official documentation is supplied.',
    amenitiesText: '',
    approvalAuthority: 'Details Coming Soon',
    approvalVerificationStatus: 'Details Coming Soon' as 'Details Coming Soon' | 'Verified',
    approvalNumber: '',
    approvalNote: 'Grace SRK publishes official approval details only after direct administrative verification.',
    seoTitle: '',
    seoDescription: '',
    whatsappInquiryText: '',
  });

  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [infra, setInfra] = useState<InfraItem[]>([
    { title: 'Internal Roads & Access', specification: 'Details Coming Soon' },
  ]);
  const [connectivity, setConnectivity] = useState<ConnectivityItem[]>([
    { label: 'Primary Market', detail: 'Visakhapatnam Metropolitan Region, AP', verified: true },
  ]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    apiRequest<{ property: Record<string, unknown> }>(`/api/admin/properties/${id}`)
      .then((res) => {
        const p = res.property as Record<string, any>;
        setForm({
          title: p.title || '',
          slug: p.slug || '',
          category: p.category || 'Residential Plots',
          shortIntro: p.shortIntro || '',
          description: p.description || (Array.isArray(p.overview) ? p.overview.join('\n\n') : ''),
          location: p.location || '',
          locality: p.locality || '',
          city: p.city || 'Visakhapatnam',
          state: p.state || 'Andhra Pradesh',
          pincode: p.pincode || '',
          latitude: p.mapIntegration?.latitude ?? '',
          longitude: p.mapIntegration?.longitude ?? '',
          googleMapsEmbedUrl: p.mapIntegration?.googleMapsEmbedUrl || '',
          googleMapsLink: p.mapIntegration?.googleMapsLink || '',
          totalLandArea: p.totalLandArea || '',
          totalPlots: String(p.totalPlots ?? 0),
          plotSizeOptions: p.plotSizeOptions || p.plotDimensionsSummary || '',
          plotSizeTier: p.plotSizeTier || 'Details Coming Soon',
          priceDisplay: p.priceDisplay || 'Details Coming Soon',
          priceMin: p.priceMin ?? '',
          priceMax: p.priceMax ?? '',
          developmentStatus: p.developmentStatus || 'Upcoming',
          availabilityStatus: p.availabilityStatus || 'Available',
          featured: Boolean(p.featured),
          isPublished: p.isPublished !== undefined ? Boolean(p.isPublished) : true,
          isSampleConcept: Boolean(p.isSampleConcept),
          heroImage: p.heroImage || '/images/hero-plotted-layout.jpg',
          heroImageCaption: p.heroImageCaption || '',
          isIllustrativeMedia: Boolean(p.isIllustrativeMedia),
          layoutPlanImageUrl: p.layoutPlan?.imageUrl || '',
          layoutPlanCaption: p.layoutPlan?.caption || '',
          amenitiesText: Array.isArray(p.amenities) ? p.amenities.join('\n') : '',
          approvalAuthority: p.approvalDetails?.authority || 'Details Coming Soon',
          approvalVerificationStatus:
            p.approvalDetails?.verificationStatus === 'Verified' ? 'Verified' : 'Details Coming Soon',
          approvalNumber: p.approvalDetails?.approvalNumber || '',
          approvalNote: p.approvalDetails?.note || '',
          seoTitle: p.seoTitle || '',
          seoDescription: p.seoDescription || '',
          whatsappInquiryText: p.whatsappInquiryText || '',
        });
        setGallery(Array.isArray(p.gallery) ? p.gallery : []);
        setInfra(Array.isArray(p.infrastructureDetails) && p.infrastructureDetails.length ? p.infrastructureDetails : []);
        setConnectivity(Array.isArray(p.locationConnectivity) && p.locationConnectivity.length ? p.locationConnectivity : []);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load property.');
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleTitleChange = (val: string) => {
    setForm((prev) => ({
      ...prev,
      title: val,
      slug: slugManual ? prev.slug : makeSlug(val),
    }));
  };

  const moveGallery = (idx: number, dir: -1 | 1) => {
    const next = [...gallery];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setGallery(next.map((g, i) => ({ ...g, order: i })));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!form.title.trim()) {
      setError('Project Name is required.');
      return;
    }
    if (!form.location.trim()) {
      setError('Location is required.');
      return;
    }
    if (!form.shortIntro.trim()) {
      setError('Short Description is required.');
      return;
    }
    if (Number(form.totalPlots) < 0) {
      setError('Total Number of Plots cannot be negative.');
      return;
    }
    if (
      (form.priceMin !== '' && Number(form.priceMin) < 0) ||
      (form.priceMax !== '' && Number(form.priceMax) < 0)
    ) {
      setError('Price values cannot be negative.');
      return;
    }
    if (form.approvalVerificationStatus === 'Verified' && !form.approvalNumber.trim()) {
      setError('Verified approval status requires an official permit / approval number.');
      return;
    }

    const parsedLat = form.latitude.trim() === '' ? null : Number(form.latitude.trim());
    const parsedLng = form.longitude.trim() === '' ? null : Number(form.longitude.trim());
    if (
      (parsedLat !== null && (!Number.isFinite(parsedLat) || parsedLat < -85 || parsedLat > 85)) ||
      (parsedLng !== null && (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180))
    ) {
      setError('Enter valid Latitude (-85..85) and Longitude (-180..180) decimal coordinates.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      slug: form.slug.trim() || makeSlug(form.title),
      category: form.category,
      shortIntro: form.shortIntro.trim(),
      description: form.description.trim(),
      location: form.location.trim(),
      locality: form.locality.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pincode: form.pincode.trim(),
      corridorFilter: form.locality.trim() || form.location.trim(),
      mapIntegration: {
        latitude: parsedLat,
        longitude: parsedLng,
        googleMapsEmbedUrl: form.googleMapsEmbedUrl.trim() || null,
        googleMapsLink: form.googleMapsLink.trim() || null,
        regionSummary: form.location.trim(),
      },
      totalLandArea: form.totalLandArea.trim() || 'Details Coming Soon',
      totalPlots: Number(form.totalPlots || 0),
      plotSizeOptions: form.plotSizeOptions.trim() || 'Details Coming Soon',
      plotSizeTier: form.plotSizeTier,
      priceDisplay: form.priceDisplay.trim() || 'Details Coming Soon',
      priceMin: form.priceMin === '' ? null : Number(form.priceMin),
      priceMax: form.priceMax === '' ? null : Number(form.priceMax),
      developmentStatus: form.developmentStatus,
      availabilityStatus: form.availabilityStatus,
      featured: form.featured,
      isPublished: form.isPublished,
      isSampleConcept: form.isSampleConcept,
      heroImage: form.heroImage.trim() || '/images/hero-plotted-layout.jpg',
      heroImageCaption: form.heroImageCaption.trim(),
      isIllustrativeMedia: form.isIllustrativeMedia,
      layoutPlan: {
        status: form.layoutPlanImageUrl.trim() ? 'Available' : 'Details Coming Soon',
        imageUrl: form.layoutPlanImageUrl.trim() || null,
        caption: form.layoutPlanCaption.trim(),
      },
      gallery: gallery.map((g, i) => ({ ...g, order: i })),
      amenities: form.amenitiesText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean),
      infrastructureDetails: infra.filter((i) => i.title.trim() && i.specification.trim()),
      locationConnectivity: connectivity.filter((c) => c.label.trim() && c.detail.trim()),
      approvalDetails: {
        authority: form.approvalAuthority.trim() || 'Details Coming Soon',
        verificationStatus: form.approvalVerificationStatus,
        approvalNumber:
          form.approvalVerificationStatus === 'Verified' ? form.approvalNumber.trim() : null,
        note: form.approvalNote.trim(),
      },
      seoTitle: form.seoTitle.trim(),
      seoDescription: form.seoDescription.trim(),
      whatsappInquiryText: form.whatsappInquiryText.trim(),
    };

    setSaving(true);
    try {
      if (isEdit) {
        await apiRequest(`/api/admin/properties/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setSuccess('Property updated and synced to MongoDB.');
      } else {
        const res = await apiRequest<{ property: { _id: string } }>('/api/admin/properties', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSuccess('Property created cleanly in MongoDB.');
        navigate(`/admin/properties/${res.property._id}/edit`, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save property.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex items-center justify-center gap-2 text-[#55565A]">
        <Loader2 className="w-5 h-5 animate-spin text-[#1264A0]" />
        <span>Loading property editor...</span>
      </div>
    );
  }

  const canVerifyApproval = user?.role === 'Super Admin' || user?.role === 'Admin';
  const inputCls =
    'w-full px-3 py-2.5 bg-white border border-[#D4DDE7] text-[13px] text-[#1C2733] rounded-[2px] focus:outline-none focus:border-[#1264A0]';

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/admin/properties"
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1264A0] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Properties
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          {isEdit && id && (
            <Link
              to={`/admin/properties/${id}/plots`}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#1264A0] text-[#1264A0] hover:bg-[#F7F9FB] text-[13px] font-semibold rounded-[2px] transition-colors"
            >
              <Grid3X3 className="w-4 h-4" />
              <span>Manage Plots for This Land</span>
            </Link>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1264A0] hover:bg-[#164B78] disabled:opacity-60 text-white text-[13px] font-semibold rounded-[2px] cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isEdit ? 'Save Property Changes' : 'Create Property'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-4 bg-red-50 border border-red-200 text-[13px] text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-4 bg-[#F7F9FB] border border-[#1264A0]/40 text-[13px] text-[#1C2733] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#1264A0] shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* 1. Core Details */}
      <section className="bg-white border border-[#E2E8EF] p-6 space-y-4">
        <h2 className="admin-section-heading text-xl text-[#1C2733] border-b border-[#E2E8EF] pb-3">
          1. Project Identity &amp; Overview
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
              Project Name *
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g. Anandapuram Green Meadows"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
              Project Slug (URL path)
            </label>
            <input
              type="text"
              value={form.slug}
              onChange={(e) => {
                setSlugManual(true);
                setForm((p) => ({ ...p, slug: e.target.value }));
              }}
              placeholder="auto-generated-from-title"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
              Property Category
            </label>
            <select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className={inputCls}
            >
              <option value="Residential Plots">Residential Plots</option>
              <option value="Gated Plotted Layouts">Gated Plotted Layouts</option>
              <option value="Land Development">Land Development</option>
              <option value="Commercial Plots">Commercial Plots</option>
              <option value="Other">Other</option>
              <option value="Gated Plotted Layout">Gated Plotted Layout</option>
              <option value="Coastal Corridor Land">Coastal Corridor Land</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
                Development Status
              </label>
              <select
                value={form.developmentStatus}
                onChange={(e) => setForm((p) => ({ ...p, developmentStatus: e.target.value }))}
                className={inputCls}
              >
                <option value="Upcoming">Upcoming</option>
                <option value="Ongoing">Ongoing</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
                Availability
              </label>
              <select
                value={form.availabilityStatus}
                onChange={(e) => setForm((p) => ({ ...p, availabilityStatus: e.target.value }))}
                className={inputCls}
              >
                <option value="Available">Available</option>
                <option value="Limited Availability">Limited Availability</option>
                <option value="Sold Out">Sold Out</option>
                <option value="Unavailable">Unavailable</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
            Short Description * (shown on Property Cards)
          </label>
          <textarea
            rows={2}
            value={form.shortIntro}
            onChange={(e) => setForm((p) => ({ ...p, shortIntro: e.target.value }))}
            className={inputCls}
          />
        </div>

        <div>
          <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
            Full Project Description (paragraphs separated by blank line)
          </label>
          <textarea
            rows={4}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            className={inputCls}
          />
        </div>

        <div className="flex flex-wrap gap-6 pt-2 text-[13px]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))}
            />
            <span className="font-medium text-[#1C2733]">Published on Public Website</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) => setForm((p) => ({ ...p, featured: e.target.checked }))}
            />
            <span className="font-medium text-[#1C2733]">Featured on Homepage</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isSampleConcept}
              onChange={(e) => setForm((p) => ({ ...p, isSampleConcept: e.target.checked }))}
            />
            <span className="font-medium text-[#55565A]">Mark as Sample Concept Notice</span>
          </label>
        </div>
      </section>

      {/* 2. Location & Land Sizing */}
      <section className="bg-white border border-[#E2E8EF] p-6 space-y-4">
        <h2 className="admin-section-heading text-xl text-[#1C2733] border-b border-[#E2E8EF] pb-3">
          2. Location, Area &amp; Plot Summary
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">Location Display *</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              placeholder="e.g. Bhogapuram Corridor, Visakhapatnam"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">Area / Locality</label>
            <input
              type="text"
              value={form.locality}
              onChange={(e) => setForm((p) => ({ ...p, locality: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">City</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">State</label>
              <input
                type="text"
                value={form.state}
                onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">Pincode</label>
              <input
                type="text"
                value={form.pincode}
                onChange={(e) => setForm((p) => ({ ...p, pincode: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">Total Land Area</label>
            <input
              type="text"
              value={form.totalLandArea}
              onChange={(e) => setForm((p) => ({ ...p, totalLandArea: e.target.value }))}
              placeholder="e.g. 12.5 Acres"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">Total Number of Plots</label>
            <input
              type="number"
              min="0"
              value={form.totalPlots}
              onChange={(e) => setForm((p) => ({ ...p, totalPlots: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">Plot Size Options</label>
            <input
              type="text"
              value={form.plotSizeOptions}
              onChange={(e) => setForm((p) => ({ ...p, plotSizeOptions: e.target.value }))}
              placeholder="e.g. 200 – 400 Sq. Yds."
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">Filter Tier</label>
            <select
              value={form.plotSizeTier}
              onChange={(e) => setForm((p) => ({ ...p, plotSizeTier: e.target.value }))}
              className={inputCls}
            >
              <option value="Details Coming Soon">Details Coming Soon</option>
              <option value="Under 200 Sq. Yds.">Under 200 Sq. Yds.</option>
              <option value="200 – 300 Sq. Yds.">200 – 300 Sq. Yds.</option>
              <option value="300+ Sq. Yds.">300+ Sq. Yds.</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">Price / Range Display</label>
            <input
              type="text"
              value={form.priceDisplay}
              onChange={(e) => setForm((p) => ({ ...p, priceDisplay: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">Latitude / Longitude</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                inputMode="decimal"
                placeholder="Lat (e.g. 17.611384)"
                value={form.latitude}
                onChange={(e) => {
                  const raw = e.target.value;
                  const pair = raw.trim().match(
                    /^\s*([-+]?\d+(?:\.\d+)?)\s*[°]?\s*[NSns]?\s*[,;\s]+\s*([-+]?\d+(?:\.\d+)?)\s*[°]?\s*[EWew]?\s*$/
                  );
                  if (pair) {
                    setForm((p) => ({ ...p, latitude: pair[1], longitude: pair[2] }));
                  } else {
                    setForm((p) => ({ ...p, latitude: raw }));
                  }
                }}
                className={inputCls}
              />
              <input
                type="text"
                inputMode="decimal"
                placeholder="Lng (e.g. 82.980458)"
                value={form.longitude}
                onChange={(e) => {
                  const raw = e.target.value;
                  const pair = raw.trim().match(
                    /^\s*([-+]?\d+(?:\.\d+)?)\s*[°]?\s*[NSns]?\s*[,;\s]+\s*([-+]?\d+(?:\.\d+)?)\s*[°]?\s*[EWew]?\s*$/
                  );
                  if (pair) {
                    setForm((p) => ({ ...p, latitude: pair[1], longitude: pair[2] }));
                  } else {
                    setForm((p) => ({ ...p, longitude: raw }));
                  }
                }}
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">Google Maps Embed URL</label>
            <input
              type="url"
              value={form.googleMapsEmbedUrl}
              onChange={(e) => setForm((p) => ({ ...p, googleMapsEmbedUrl: e.target.value }))}
              placeholder="https://www.google.com/maps/embed?..."
              className={inputCls}
            />
          </div>
        </div>
      </section>

      {/* 3. Images, Gallery & Layout Plan */}
      <section className="bg-white border border-[#E2E8EF] p-6 space-y-5">
        <h2 className="admin-section-heading text-xl text-[#1C2733] border-b border-[#E2E8EF] pb-3">
          3. Project Cover, Gallery &amp; Layout Map
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2.5">
            <label className="block text-[12px] font-semibold text-[#1C2733]">Main Hero Image</label>
            <div className="aspect-[16/9] border border-[#E2E8EF] bg-[#F7F9FB] overflow-hidden">
              <img src={form.heroImage} alt="Hero Preview" className="w-full h-full object-cover" />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.heroImage}
                onChange={(e) => setForm((p) => ({ ...p, heroImage: e.target.value }))}
                className={inputCls}
              />
              <button
                type="button"
                onClick={() => setPickerTarget('hero')}
                className="px-3.5 py-2 bg-[#1264A0] text-white text-[12px] font-semibold whitespace-nowrap cursor-pointer"
              >
                <ImageIcon className="w-4 h-4 inline mr-1" />
                Library
              </button>
            </div>
            <input
              type="text"
              placeholder="Hero image caption"
              value={form.heroImageCaption}
              onChange={(e) => setForm((p) => ({ ...p, heroImageCaption: e.target.value }))}
              className={inputCls}
            />
          </div>

          <div className="space-y-2.5">
            <label className="block text-[12px] font-semibold text-[#1C2733]">Project Layout Plan / Map</label>
            <div className="aspect-[16/9] border border-[#E2E8EF] bg-[#F7F9FB] flex items-center justify-center overflow-hidden">
              {form.layoutPlanImageUrl ? (
                <img
                  src={form.layoutPlanImageUrl}
                  alt="Layout Plan"
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-[12px] text-[#55565A]">No layout plan image selected</span>
              )}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Layout plan URL"
                value={form.layoutPlanImageUrl}
                onChange={(e) => setForm((p) => ({ ...p, layoutPlanImageUrl: e.target.value }))}
                className={inputCls}
              />
              <button
                type="button"
                onClick={() => setPickerTarget('layout')}
                className="px-3.5 py-2 border border-[#1264A0] text-[#1264A0] text-[12px] font-semibold whitespace-nowrap cursor-pointer"
              >
                Pick / Upload
              </button>
            </div>
            <input
              type="text"
              placeholder="Layout plan caption"
              value={form.layoutPlanCaption}
              onChange={(e) => setForm((p) => ({ ...p, layoutPlanCaption: e.target.value }))}
              className={inputCls}
            />
          </div>
        </div>

        {/* Gallery */}
        <div className="pt-3 border-t border-[#E2E8EF] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="admin-ui-subheading text-[13px] text-[#1C2733]">
              Additional Gallery Images ({gallery.length})
            </h3>
            <button
              type="button"
              onClick={() => setPickerTarget('gallery')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F7F9FB] border border-[#1264A0] text-[#1264A0] text-[12px] font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Gallery Image
            </button>
          </div>
          {gallery.length > 0 && (
            <div className="space-y-2">
              {gallery.map((g, i) => (
                <div
                  key={g.url + i}
                  className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-2.5 bg-[#F7F9FB] border border-[#E2E8EF]"
                >
                  <img src={g.url} alt={g.alt} className="w-16 h-11 object-cover md:col-span-2" />
                  <input
                    type="text"
                    value={g.caption}
                    placeholder="Caption"
                    onChange={(e) => {
                      const next = [...gallery];
                      next[i] = { ...next[i], caption: e.target.value };
                      setGallery(next);
                    }}
                    className={`${inputCls} md:col-span-5`}
                  />
                  <input
                    type="text"
                    value={g.alt}
                    placeholder="Alt text"
                    onChange={(e) => {
                      const next = [...gallery];
                      next[i] = { ...next[i], alt: e.target.value };
                      setGallery(next);
                    }}
                    className={`${inputCls} md:col-span-3`}
                  />
                  <div className="flex justify-end gap-1 md:col-span-2">
                    <button
                      type="button"
                      onClick={() => moveGallery(i, -1)}
                      className="p-1.5 bg-white border border-[#E2E8EF] cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveGallery(i, 1)}
                      className="p-1.5 bg-white border border-[#E2E8EF] cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setGallery(gallery.filter((_, idx) => idx !== i))}
                      className="p-1.5 bg-white border border-[#E2E8EF] text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Amenities, Infrastructure, Connectivity & Verified Approvals */}
      <section className="bg-white border border-[#E2E8EF] p-6 space-y-5">
        <h2 className="admin-section-heading text-xl text-[#1C2733] border-b border-[#E2E8EF] pb-3">
          4. Amenities, Infrastructure, Approvals &amp; SEO
        </h2>

        <div>
          <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
            Amenities (one per line)
          </label>
          <textarea
            rows={3}
            value={form.amenitiesText}
            onChange={(e) => setForm((p) => ({ ...p, amenitiesText: e.target.value }))}
            placeholder="40-ft BT internal avenue roads&#10;Landscaped children's park"
            className={inputCls}
          />
        </div>

        {/* Infrastructure */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[12px] font-semibold text-[#1C2733]">Infrastructure Specifications</label>
            <button
              type="button"
              onClick={() => setInfra([...infra, { title: '', specification: '' }])}
              className="text-[12px] font-semibold text-[#1264A0] cursor-pointer"
            >
              + Add Row
            </button>
          </div>
          {infra.map((row, idx) => (
            <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
              <input
                type="text"
                placeholder="Item Title (e.g. Drainage)"
                value={row.title}
                onChange={(e) => {
                  const next = [...infra];
                  next[idx] = { ...next[idx], title: e.target.value };
                  setInfra(next);
                }}
                className={`${inputCls} md:col-span-4`}
              />
              <input
                type="text"
                placeholder="Specification"
                value={row.specification}
                onChange={(e) => {
                  const next = [...infra];
                  next[idx] = { ...next[idx], specification: e.target.value };
                  setInfra(next);
                }}
                className={`${inputCls} md:col-span-7`}
              />
              <button
                type="button"
                onClick={() => setInfra(infra.filter((_, i) => i !== idx))}
                className="p-2 border border-[#E2E8EF] text-red-700 cursor-pointer md:col-span-1 flex justify-center"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Verified Approval Box */}
        <div className="bg-[#F7F9FB] border border-[#E2E8EF] border-l-2 border-l-[#20B7D5] p-4 space-y-3">
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#1264A0]">
            Regulatory Approvals (Explicit Admin Confirmation Only)
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">Authority</label>
              <input
                type="text"
                value={form.approvalAuthority}
                onChange={(e) => setForm((p) => ({ ...p, approvalAuthority: e.target.value }))}
                placeholder="e.g. VMRDA / DTCP / RERA"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
                Verification Status
              </label>
              <select
                value={form.approvalVerificationStatus}
                disabled={!canVerifyApproval}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    approvalVerificationStatus: e.target.value as 'Details Coming Soon' | 'Verified',
                  }))
                }
                className={inputCls}
              >
                <option value="Details Coming Soon">Details Coming Soon</option>
                {canVerifyApproval && <option value="Verified">Verified</option>}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
                Official Approval Number
              </label>
              <input
                type="text"
                value={form.approvalNumber}
                onChange={(e) => setForm((p) => ({ ...p, approvalNumber: e.target.value }))}
                placeholder="Required if Verified"
                className={inputCls}
              />
            </div>
          </div>
          <input
            type="text"
            placeholder="Verification disclosure note"
            value={form.approvalNote}
            onChange={(e) => setForm((p) => ({ ...p, approvalNote: e.target.value }))}
            className={inputCls}
          />
        </div>

        {/* SEO */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">SEO Title</label>
            <input
              type="text"
              value={form.seoTitle}
              onChange={(e) => setForm((p) => ({ ...p, seoTitle: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">SEO Description</label>
            <input
              type="text"
              value={form.seoDescription}
              onChange={(e) => setForm((p) => ({ ...p, seoDescription: e.target.value }))}
              className={inputCls}
            />
          </div>
        </div>
      </section>

      <MediaPickerModal
        open={Boolean(pickerTarget)}
        onClose={() => setPickerTarget(null)}
        defaultCategory={
          pickerTarget === 'layout'
            ? 'layout-map'
            : pickerTarget === 'gallery'
              ? 'property-gallery'
              : 'property-cover'
        }
        onSelect={(media) => {
          if (pickerTarget === 'hero') {
            setForm((p) => ({ ...p, heroImage: media.url }));
          } else if (pickerTarget === 'layout') {
            setForm((p) => ({ ...p, layoutPlanImageUrl: media.url }));
          } else if (pickerTarget === 'gallery') {
            setGallery((prev) => [
              ...prev,
              {
                url: media.url,
                alt: media.altText || form.title,
                caption: media.altText || '',
                isIllustrative: false,
                order: prev.length,
              },
            ]);
          }
        }}
      />
    </form>
  );
}
