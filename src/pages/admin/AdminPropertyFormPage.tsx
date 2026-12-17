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
  Upload,
  FileText,
  ExternalLink,
  Play,
  MapPin,
  Star,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { MediaPickerModal } from '../../admin/components/MediaPickerModal';
import { usePageMeta } from '../../utils/usePageMeta';
import {
  isValidGoogleMapsUrl,
  parseYouTubeUrl,
} from '../../../lib/propertyMediaValidation';

interface GalleryItem {
  url: string;
  alt: string;
  caption: string;
  isIllustrative: boolean;
  order: number;
}

interface BeforeAfterFormItem {
  beforeImageUrl: string;
  afterImageUrl: string;
  beforeLabel: string;
  afterLabel: string;
  caption: string;
  order: number;
}

type AdminMediaPickerTarget =
  | null
  | { kind: 'hero' | 'layout' | 'gallery' }
  | { kind: 'before' | 'after'; index: number };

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

  const [pickerTarget, setPickerTarget] = useState<AdminMediaPickerTarget>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [uploadingBeforeAfterKey, setUploadingBeforeAfterKey] = useState<string | null>(null);
  const [uploadingBrochure, setUploadingBrochure] = useState(false);
  const [showBrochurePreview, setShowBrochurePreview] = useState(false);
  const [brochurePreviewBlobUrl, setBrochurePreviewBlobUrl] = useState<string | null>(null);
  const [pendingGalleryPreviews, setPendingGalleryPreviews] = useState<string[]>([]);

  useEffect(() => {
    return () => {
      if (brochurePreviewBlobUrl) URL.revokeObjectURL(brochurePreviewBlobUrl);
    };
  }, [brochurePreviewBlobUrl]);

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
    brochureUrl: '',
    brochureName: '',
    brochureSizeBytes: null as number | null,
    brochurePublicId: '',
    youtubeVideoUrl: '',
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
  const [beforeAfterItems, setBeforeAfterItems] = useState<BeforeAfterFormItem[]>([
    {
      beforeImageUrl: '',
      afterImageUrl: '',
      beforeLabel: 'Before Development',
      afterLabel: 'After Development',
      caption: '',
      order: 0,
    },
  ]);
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
          brochureUrl: p.brochureUrl || '',
          brochureName: p.brochureName || '',
          brochureSizeBytes: typeof p.brochureSizeBytes === 'number' ? p.brochureSizeBytes : null,
          brochurePublicId: p.brochurePublicId || '',
          youtubeVideoUrl: p.youtubeVideoUrl || '',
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
        setBeforeAfterItems(
          Array.isArray(p.beforeAfterComparisons) && p.beforeAfterComparisons.length > 0
            ? p.beforeAfterComparisons.map((item: Partial<BeforeAfterFormItem>, idx: number) => ({
                beforeImageUrl: item.beforeImageUrl || '',
                afterImageUrl: item.afterImageUrl || '',
                beforeLabel: item.beforeLabel || 'Before Development',
                afterLabel: item.afterLabel || 'After Development',
                caption: item.caption || '',
                order: typeof item.order === 'number' ? item.order : idx,
              }))
            : [
                {
                  beforeImageUrl: '',
                  afterImageUrl: '',
                  beforeLabel: 'Before Development',
                  afterLabel: 'After Development',
                  caption: '',
                  order: 0,
                },
              ]
        );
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

  const handleDirectCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('files', file);
      fd.append('category', 'property-cover');
      const res = await apiRequest<{ media: Array<{ url: string }> }>('/api/admin/media/upload', {
        method: 'POST',
        body: fd,
      });
      if (res.media?.[0]?.url) {
        setForm((p) => ({ ...p, heroImage: res.media[0].url }));
        setSuccess('Cover image uploaded. Remember to save property changes.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cover image upload failed.');
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleMultiGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const previews = files.map((f) => URL.createObjectURL(f));
    setPendingGalleryPreviews(previews);
    setUploadingGallery(true);
    setError(null);
    try {
      const fd = new FormData();
      files.forEach((f) => fd.append('files', f));
      fd.append('category', 'property-gallery');
      const res = await apiRequest<{
        media: Array<{ url: string; altText?: string }>;
      }>('/api/admin/media/upload', {
        method: 'POST',
        body: fd,
      });
      const uploaded = res.media || [];
      if (uploaded.length) {
        setGallery((prev) => [
          ...prev,
          ...uploaded.map((m, idx) => ({
            url: m.url,
            alt: m.altText || form.title || 'Property gallery image',
            caption: m.altText || '',
            isIllustrative: false,
            order: prev.length + idx,
          })),
        ]);
        setSuccess(`Uploaded ${uploaded.length} gallery image(s). Remember to save changes.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gallery image upload failed.');
    } finally {
      previews.forEach((u) => URL.revokeObjectURL(u));
      setPendingGalleryPreviews([]);
      setUploadingGallery(false);
      e.target.value = '';
    }
  };

  const handleBeforeAfterUpload = async (
    idx: number,
    side: 'before' | 'after',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lockKey = `${idx}-${side}`;
    setUploadingBeforeAfterKey(lockKey);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('files', file);
      fd.append('category', 'property-gallery');
      const res = await apiRequest<{ media: Array<{ url: string }> }>('/api/admin/media/upload', {
        method: 'POST',
        body: fd,
      });
      const uploadedUrl = res.media?.[0]?.url;
      if (uploadedUrl) {
        const field = side === 'before' ? 'beforeImageUrl' : 'afterImageUrl';
        setBeforeAfterItems((prev) =>
          prev.map((item, itemIdx) =>
            itemIdx === idx ? { ...item, [field]: uploadedUrl } : item
          )
        );
        setSuccess(
          `${side === 'before' ? 'Before' : 'After'} photo uploaded for Pair #${idx + 1}. Remember to save property changes.`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `${side === 'before' ? 'Before' : 'After'} image upload failed.`
      );
    } finally {
      setUploadingBeforeAfterKey(null);
      e.target.value = '';
    }
  };

  const moveBeforeAfter = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= beforeAfterItems.length) return;
    const next = [...beforeAfterItems];
    [next[idx], next[target]] = [next[target], next[idx]];
    setBeforeAfterItems(next.map((item, orderIdx) => ({ ...item, order: orderIdx })));
  };

  const handleBrochureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF brochure files (.pdf) are allowed.');
      e.target.value = '';
      return;
    }
    setUploadingBrochure(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest<{
        brochure: { url: string; originalName: string; sizeBytes: number; publicId: string | null };
      }>('/api/admin/media/upload-brochure', {
        method: 'POST',
        body: fd,
      });
      if (res.brochure?.url) {
        if (brochurePreviewBlobUrl) URL.revokeObjectURL(brochurePreviewBlobUrl);
        setBrochurePreviewBlobUrl(URL.createObjectURL(file));
        setForm((p) => ({
          ...p,
          brochureUrl: res.brochure.url,
          brochureName: res.brochure.originalName,
          brochureSizeBytes: res.brochure.sizeBytes,
          brochurePublicId: res.brochure.publicId || '',
        }));
        setShowBrochurePreview(true);
        setSuccess('PDF brochure uploaded. Remember to save property changes.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Brochure upload failed.');
    } finally {
      setUploadingBrochure(false);
      e.target.value = '';
    }
  };

  const parsedYouTube = parseYouTubeUrl(form.youtubeVideoUrl);
  const youtubeInvalid = Boolean(form.youtubeVideoUrl.trim()) && !parsedYouTube;
  const mapsLinkInvalid =
    Boolean(form.googleMapsLink.trim()) && !isValidGoogleMapsUrl(form.googleMapsLink);
  const mapsEmbedInvalid =
    Boolean(form.googleMapsEmbedUrl.trim()) && !isValidGoogleMapsUrl(form.googleMapsEmbedUrl);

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

    if (form.youtubeVideoUrl.trim() && !parseYouTubeUrl(form.youtubeVideoUrl)) {
      setError(
        'Only valid YouTube URLs are allowed (youtube.com/watch, youtu.be, or YouTube Shorts). Vimeo, Facebook, Instagram, and direct video files are rejected.'
      );
      return;
    }
    if (form.googleMapsLink.trim() && !isValidGoogleMapsUrl(form.googleMapsLink)) {
      setError(
        'Enter a valid Google Maps location URL (google.com/maps, maps.google.com, or maps.app.goo.gl).'
      );
      return;
    }
    if (form.googleMapsEmbedUrl.trim() && !isValidGoogleMapsUrl(form.googleMapsEmbedUrl)) {
      setError('Enter a valid Google Maps embed URL.');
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

    for (let idx = 0; idx < beforeAfterItems.length; idx++) {
      const pair = beforeAfterItems[idx];
      const hasBefore = Boolean(pair.beforeImageUrl.trim());
      const hasAfter = Boolean(pair.afterImageUrl.trim());
      if (hasBefore !== hasAfter) {
        setError(
          `Before & After Pair #${idx + 1} requires two photos: one for Before and one for After (or clear both to leave it empty).`
        );
        return;
      }
    }

    const cleanedBeforeAfter = beforeAfterItems
      .filter((pair) => pair.beforeImageUrl.trim() && pair.afterImageUrl.trim())
      .map((pair, idx) => ({
        beforeImageUrl: pair.beforeImageUrl.trim(),
        afterImageUrl: pair.afterImageUrl.trim(),
        beforeLabel: pair.beforeLabel.trim() || 'Before Development',
        afterLabel: pair.afterLabel.trim() || 'After Development',
        caption: pair.caption.trim(),
        order: idx,
      }));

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
      brochureUrl: form.brochureUrl.trim() || null,
      brochureName: form.brochureName.trim(),
      brochureSizeBytes: form.brochureSizeBytes,
      brochurePublicId: form.brochurePublicId.trim() || null,
      youtubeVideoUrl: form.youtubeVideoUrl.trim() ? parseYouTubeUrl(form.youtubeVideoUrl)?.watchUrl || null : null,
      layoutPlan: {
        status: form.layoutPlanImageUrl.trim() ? 'Available' : 'Details Coming Soon',
        imageUrl: form.layoutPlanImageUrl.trim() || null,
        caption: form.layoutPlanCaption.trim(),
      },
      gallery: gallery.map((g, i) => ({ ...g, order: i })),
      beforeAfterComparisons: cleanedBeforeAfter,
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
            <div className="flex items-center justify-between gap-2">
              <label className="block text-[12px] font-semibold text-[#1C2733]">
                Property Cover Image
              </label>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#DDF5FA] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#173B70]">
                <Star className="w-3 h-3 fill-[#176BA0] text-[#176BA0]" />
                Main Cover Image
              </span>
            </div>
            <div className="aspect-[16/9] border border-[#E2E8EF] bg-[#F7F9FB] overflow-hidden rounded-lg">
              <img src={form.heroImage} alt="Hero Preview" className="w-full h-full object-cover" />
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={form.heroImage}
                onChange={(e) => setForm((p) => ({ ...p, heroImage: e.target.value }))}
                className={`${inputCls} flex-1 min-w-[180px]`}
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#176BA0] hover:bg-[#173B70] text-white text-[12px] font-semibold whitespace-nowrap cursor-pointer rounded-[2px]">
                {uploadingCover ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>{uploadingCover ? 'Uploading...' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={handleDirectCoverUpload}
                  disabled={uploadingCover}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setPickerTarget({ kind: 'hero' })}
                className="px-3 py-2 border border-[#1264A0] text-[#1264A0] hover:bg-[#F7F9FB] text-[12px] font-semibold whitespace-nowrap cursor-pointer rounded-[2px]"
              >
                <ImageIcon className="w-3.5 h-3.5 inline mr-1" />
                Library
              </button>
            </div>
            <input
              type="text"
              placeholder="Cover image caption"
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
                onClick={() => setPickerTarget({ kind: 'layout' })}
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
        <div className="pt-4 border-t border-[#E2E8EF] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="admin-ui-subheading text-[13px] text-[#1C2733]">
                Property Photo Gallery ({gallery.length})
              </h3>
              <p className="text-[11px] text-[#55565A]">
                Upload multiple photos at once, reorder display sequence, or promote any photo to Main Cover.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#173B70] hover:bg-[#176BA0] text-white text-[12px] font-semibold cursor-pointer rounded-[2px]">
                {uploadingGallery ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>{uploadingGallery ? 'Uploading...' : 'Upload Multiple Photos'}</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={handleMultiGalleryUpload}
                  disabled={uploadingGallery}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setPickerTarget({ kind: 'gallery' })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F7F9FB] border border-[#1264A0] text-[#1264A0] text-[12px] font-semibold cursor-pointer rounded-[2px]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add from Library
              </button>
            </div>
          </div>

          {pendingGalleryPreviews.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 p-3 bg-[#DDF5FA]/40 border border-[#176BA0]/25 rounded-md">
              {pendingGalleryPreviews.map((src, idx) => (
                <div key={src + idx} className="relative aspect-[16/10] overflow-hidden rounded border border-[#176BA0]/30">
                  <img src={src} alt="Uploading preview" className="w-full h-full object-cover opacity-70" />
                  <div className="absolute inset-0 flex items-center justify-center bg-[#173B70]/35">
                    <Loader2 className="w-4 h-4 text-white animate-spin" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {gallery.length > 0 && (
            <div className="space-y-2">
              {gallery.map((g, i) => {
                const isCover = g.url === form.heroImage;
                return (
                  <div
                    key={g.url + i}
                    className={`grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-2.5 border ${
                      isCover ? 'bg-[#DDF5FA]/35 border-[#176BA0]' : 'bg-[#F7F9FB] border-[#E2E8EF]'
                    }`}
                  >
                    <div className="relative md:col-span-2 w-24 md:w-full h-14 overflow-hidden rounded">
                      <img src={g.url} alt={g.alt} className="w-full h-full object-cover" />
                      {isCover && (
                        <span className="absolute top-1 left-1 rounded bg-[#173B70] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          Cover
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={g.caption}
                      placeholder="Caption"
                      onChange={(e) => {
                        const next = [...gallery];
                        next[i] = { ...next[i], caption: e.target.value };
                        setGallery(next);
                      }}
                      className={`${inputCls} md:col-span-4`}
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
                    <div className="flex justify-end flex-wrap gap-1 md:col-span-3">
                      {!isCover && (
                        <button
                          type="button"
                          title="Set as Main Cover Image"
                          onClick={() => setForm((p) => ({ ...p, heroImage: g.url }))}
                          className="px-2 py-1.5 bg-white border border-[#176BA0]/40 text-[#173B70] text-[10px] font-semibold cursor-pointer hover:bg-[#DDF5FA]"
                        >
                          Set Cover
                        </button>
                      )}
                      <button
                        type="button"
                        title="Move Up"
                        disabled={i === 0}
                        onClick={() => moveGallery(i, -1)}
                        className="p-1.5 bg-white border border-[#E2E8EF] cursor-pointer disabled:opacity-40"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Move Down"
                        disabled={i === gallery.length - 1}
                        onClick={() => moveGallery(i, 1)}
                        className="p-1.5 bg-white border border-[#E2E8EF] cursor-pointer disabled:opacity-40"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete Image"
                        onClick={() => setGallery(gallery.filter((_, idx) => idx !== i))}
                        className="p-1.5 bg-white border border-[#E2E8EF] text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Before & After Transformation Two-Photo Pairs */}
        <div className="pt-5 border-t border-[#E2E8EF] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="admin-ui-subheading text-[13px] text-[#1C2733]">
                Before &amp; After Development Photos (
                {beforeAfterItems.filter((p) => p.beforeImageUrl.trim() && p.afterImageUrl.trim()).length}{' '}
                configured)
              </h3>
              <p className="text-[11px] text-[#55565A]">
                Upload two photos per comparison stage: one <strong>Before</strong> photo and one{' '}
                <strong>After</strong> photo. Shown in the Before &amp; After Transformation slider on
                the property page.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setBeforeAfterItems((prev) => [
                  ...prev,
                  {
                    beforeImageUrl: '',
                    afterImageUrl: '',
                    beforeLabel: 'Before Development',
                    afterLabel: 'After Development',
                    caption: '',
                    order: prev.length,
                  },
                ])
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F7F9FB] border border-[#1264A0] text-[#1264A0] text-[12px] font-semibold cursor-pointer rounded-[2px] hover:bg-[#DDF5FA]/60"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Before &amp; After Pair</span>
            </button>
          </div>

          <div className="space-y-4">
            {beforeAfterItems.map((pair, idx) => (
              <div
                key={`before-after-pair-${idx}`}
                className="rounded-lg border border-[#E2E8EF] bg-[#F7F9FB] p-4 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8EF] pb-2.5">
                  <span className="text-[12px] font-bold text-[#173B70]">
                    Before &amp; After Pair #{idx + 1}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      title="Move Pair Up"
                      disabled={idx === 0}
                      onClick={() => moveBeforeAfter(idx, -1)}
                      className="p-1.5 bg-white border border-[#E2E8EF] cursor-pointer disabled:opacity-40"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Move Pair Down"
                      disabled={idx === beforeAfterItems.length - 1}
                      onClick={() => moveBeforeAfter(idx, 1)}
                      className="p-1.5 bg-white border border-[#E2E8EF] cursor-pointer disabled:opacity-40"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Remove Comparison Pair"
                      onClick={() => {
                        if (beforeAfterItems.length === 1) {
                          setBeforeAfterItems([
                            {
                              beforeImageUrl: '',
                              afterImageUrl: '',
                              beforeLabel: 'Before Development',
                              afterLabel: 'After Development',
                              caption: '',
                              order: 0,
                            },
                          ]);
                          return;
                        }
                        setBeforeAfterItems(beforeAfterItems.filter((_, i) => i !== idx));
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-red-200 text-red-700 text-[11px] font-semibold cursor-pointer rounded-[2px]"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{beforeAfterItems.length === 1 ? 'Clear Pair' : 'Remove'}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(['before', 'after'] as const).map((side) => {
                    const isBefore = side === 'before';
                    const urlField = isBefore ? 'beforeImageUrl' : 'afterImageUrl';
                    const labelField = isBefore ? 'beforeLabel' : 'afterLabel';
                    const imageUrl = pair[urlField];
                    const imageLabel = pair[labelField];
                    const isUploading = uploadingBeforeAfterKey === `${idx}-${side}`;

                    return (
                      <div
                        key={side}
                        className="rounded-md border border-[#E2E8EF] bg-white p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-semibold text-[#1C2733]">
                            {isBefore ? '1. Before Development Photo' : '2. After Development Photo'}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] ${
                              isBefore
                                ? 'bg-[#E5E7EB] text-[#374151]'
                                : 'bg-[#16A34A] text-white'
                            }`}
                          >
                            {isBefore ? 'Before' : 'After'}
                          </span>
                        </div>

                        <div className="relative aspect-[16/10] w-full overflow-hidden rounded border border-[#E2E8EF] bg-[#EEF2F6] flex items-center justify-center">
                          {imageUrl ? (
                            <>
                              <img
                                src={imageUrl}
                                alt={`${isBefore ? 'Before' : 'After'} preview`}
                                className="w-full h-full object-cover"
                              />
                              <span
                                className={`absolute top-2 left-2 rounded px-2 py-0.5 text-[10px] font-semibold text-white ${
                                  isBefore ? 'bg-[#202A35]/80' : 'bg-[#16A34A]/90'
                                }`}
                              >
                                {isBefore ? 'Before' : 'After'}
                              </span>
                            </>
                          ) : (
                            <span className="text-[11.5px] text-[#55565A] text-center px-3">
                              No {isBefore ? 'Before' : 'After'} photo uploaded yet
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#176BA0] hover:bg-[#173B70] text-white text-[11.5px] font-semibold cursor-pointer rounded-[2px]">
                            {isUploading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {isUploading
                                ? 'Uploading...'
                                : imageUrl
                                  ? `Replace ${isBefore ? 'Before' : 'After'}`
                                  : `Upload ${isBefore ? 'Before' : 'After'} Photo`}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/avif"
                              onChange={(e) => handleBeforeAfterUpload(idx, side, e)}
                              disabled={isUploading}
                              className="hidden"
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() => setPickerTarget({ kind: side, index: idx })}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#1264A0] text-[#1264A0] hover:bg-[#F7F9FB] text-[11.5px] font-semibold cursor-pointer rounded-[2px]"
                          >
                            <ImageIcon className="w-3 h-3" />
                            <span>Library</span>
                          </button>

                          {imageUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setBeforeAfterItems((prev) =>
                                  prev.map((row, itemIdx) =>
                                    itemIdx === idx ? { ...row, [urlField]: '' } : row
                                  )
                                )
                              }
                              className="px-2.5 py-1.5 border border-red-200 text-red-700 text-[11.5px] font-semibold cursor-pointer rounded-[2px]"
                            >
                              Clear
                            </button>
                          )}
                        </div>

                        <input
                          type="text"
                          value={imageUrl}
                          placeholder={`${isBefore ? 'Before' : 'After'} image URL`}
                          onChange={(e) =>
                            setBeforeAfterItems((prev) =>
                              prev.map((row, itemIdx) =>
                                itemIdx === idx ? { ...row, [urlField]: e.target.value } : row
                              )
                            )
                          }
                          className={inputCls}
                        />

                        <input
                          type="text"
                          value={imageLabel}
                          placeholder={isBefore ? 'Before Development' : 'After Development'}
                          onChange={(e) =>
                            setBeforeAfterItems((prev) =>
                              prev.map((row, itemIdx) =>
                                itemIdx === idx ? { ...row, [labelField]: e.target.value } : row
                              )
                            )
                          }
                          className={inputCls}
                        />
                      </div>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={pair.caption}
                  placeholder="Optional transformation note (e.g., Internal concrete carriageway & avenue kerbs completion)"
                  onChange={(e) =>
                    setBeforeAfterItems((prev) =>
                      prev.map((row, itemIdx) =>
                        itemIdx === idx ? { ...row, caption: e.target.value } : row
                      )
                    )
                  }
                  className={inputCls}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Brochure PDF, YouTube Video & Google Maps Location */}
        <div className="pt-5 border-t border-[#E2E8EF] space-y-5">
          <h3 className="admin-ui-subheading text-[13px] text-[#1C2733]">
            Property Brochure (PDF), Video &amp; Google Maps Location
          </h3>

          {/* Brochure Upload */}
          <div className="bg-[#F5F7FA] border border-[#E2E8EF] p-4 rounded-lg space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-[#173B70]" />
                <div>
                  <p className="text-[13px] font-semibold text-[#202A35]">Property Brochure (PDF Only)</p>
                  <p className="text-[11px] text-[#55565A]">
                    Visitors can view, download, and share this brochure directly below the hero image.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#173B70] hover:bg-[#176BA0] text-white text-[12px] font-semibold rounded-[2px] cursor-pointer">
                  {uploadingBrochure ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {uploadingBrochure
                      ? 'Uploading PDF...'
                      : form.brochureUrl
                        ? 'Replace PDF'
                        : 'Upload PDF Brochure'}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleBrochureUpload}
                    disabled={uploadingBrochure}
                    className="hidden"
                  />
                </label>
                {form.brochureUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      if (brochurePreviewBlobUrl) URL.revokeObjectURL(brochurePreviewBlobUrl);
                      setBrochurePreviewBlobUrl(null);
                      setForm((p) => ({
                        ...p,
                        brochureUrl: '',
                        brochureName: '',
                        brochureSizeBytes: null,
                        brochurePublicId: '',
                      }));
                      setShowBrochurePreview(false);
                    }}
                    className="px-3 py-2 bg-white border border-red-200 text-red-700 text-[12px] font-semibold rounded-[2px] cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            {form.brochureUrl && (
              <div className="space-y-3 pt-2 border-t border-[#E2E8EF]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="font-medium text-[#202A35] truncate max-w-md">
                    {form.brochureName || 'Uploaded Brochure PDF'}
                    {form.brochureSizeBytes
                      ? ` · ${(form.brochureSizeBytes / (1024 * 1024)).toFixed(2)} MB`
                      : ''}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowBrochurePreview((v) => !v)}
                      className="font-semibold text-[#176BA0] hover:underline cursor-pointer"
                    >
                      {showBrochurePreview ? 'Hide Preview' : 'Preview PDF'}
                    </button>
                    <a
                      href={
                        brochurePreviewBlobUrl ||
                        (isEdit && form.slug
                          ? `/api/properties/${encodeURIComponent(form.slug)}/brochure`
                          : form.brochureUrl)
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#173B70] hover:underline"
                    >
                      <span>Open in New Tab</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
                {showBrochurePreview && (
                  <div className="border border-[#E2E8EF] bg-white rounded overflow-hidden">
                    <iframe
                      title="Property Brochure PDF Preview"
                      src={
                        brochurePreviewBlobUrl ||
                        (isEdit && form.slug
                          ? `/api/properties/${encodeURIComponent(form.slug)}/brochure`
                          : form.brochureUrl)
                      }
                      className="w-full h-80 border-0"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* YouTube Video URL + Google Maps Location URL */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#F5F7FA] border border-[#E2E8EF] p-4 rounded-lg space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#202A35]">
                  <Play className="w-4 h-4 text-[#176BA0]" />
                  <span>YouTube Video URL (YouTube Only)</span>
                </label>
                {form.youtubeVideoUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, youtubeVideoUrl: '' }))}
                    className="text-[11px] font-semibold text-red-700 hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <input
                type="url"
                value={form.youtubeVideoUrl}
                onChange={(e) => setForm((p) => ({ ...p, youtubeVideoUrl: e.target.value }))}
                placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                className={inputCls}
              />
              <p className="text-[11px] text-[#55565A]">
                Accepts youtube.com/watch, youtu.be, and YouTube Shorts only. Rejects Vimeo, Facebook, Instagram, and direct files.
              </p>
              {youtubeInvalid && (
                <p className="text-[12px] font-medium text-red-700 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Unsupported URL. Enter a valid YouTube link only.
                </p>
              )}
              {parsedYouTube && (
                <div className="relative aspect-video overflow-hidden rounded-lg border border-[#176BA0]/30 bg-black">
                  <img
                    src={parsedYouTube.thumbnailUrl}
                    alt="YouTube video preview"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#173B70]/90 text-white shadow-lg">
                      <Play className="w-5 h-5 fill-white ml-0.5" />
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-[#F5F7FA] border border-[#E2E8EF] p-4 rounded-lg space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#202A35]">
                  <MapPin className="w-4 h-4 text-[#176BA0]" />
                  <span>Google Maps Location URL</span>
                </label>
                {form.googleMapsLink && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, googleMapsLink: '' }))}
                    className="text-[11px] font-semibold text-red-700 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <input
                type="url"
                value={form.googleMapsLink}
                onChange={(e) => setForm((p) => ({ ...p, googleMapsLink: e.target.value }))}
                placeholder="https://maps.app.goo.gl/... or https://www.google.com/maps/..."
                className={inputCls}
              />
              <p className="text-[11px] text-[#55565A]">
                Used by the Location Map action button to open the exact site location in Google Maps.
              </p>
              {mapsLinkInvalid && (
                <p className="text-[12px] font-medium text-red-700 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Enter a valid Google Maps link (google.com/maps, maps.google.com, or maps.app.goo.gl).
                </p>
              )}
              {mapsEmbedInvalid && (
                <p className="text-[12px] font-medium text-red-700">
                  Google Maps Embed URL in Section 2 must be a valid Google Maps URL.
                </p>
              )}
              {form.googleMapsLink && !mapsLinkInvalid && (
                <a
                  href={form.googleMapsLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#176BA0]/35 text-[#173B70] text-[12px] font-semibold rounded hover:bg-[#DDF5FA]"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Test Location Link</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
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
        multiple={pickerTarget?.kind === 'gallery'}
        defaultCategory={
          pickerTarget?.kind === 'layout'
            ? 'layout-map'
            : pickerTarget?.kind === 'gallery' ||
                pickerTarget?.kind === 'before' ||
                pickerTarget?.kind === 'after'
              ? 'property-gallery'
              : 'property-cover'
        }
        onSelectMultiple={(items) => {
          if (pickerTarget?.kind === 'gallery') {
            setGallery((prev) => [
              ...prev,
              ...items.map((media, idx) => ({
                url: media.url,
                alt: media.altText || form.title,
                caption: media.altText || '',
                isIllustrative: false,
                order: prev.length + idx,
              })),
            ]);
          }
        }}
        onSelect={(media) => {
          if (!pickerTarget) return;
          if (pickerTarget.kind === 'hero') {
            setForm((p) => ({ ...p, heroImage: media.url }));
          } else if (pickerTarget.kind === 'layout') {
            setForm((p) => ({ ...p, layoutPlanImageUrl: media.url }));
          } else if (pickerTarget.kind === 'gallery') {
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
          } else if (pickerTarget.kind === 'before' || pickerTarget.kind === 'after') {
            const field =
              pickerTarget.kind === 'before' ? 'beforeImageUrl' : 'afterImageUrl';
            setBeforeAfterItems((prev) =>
              prev.map((row, itemIdx) =>
                itemIdx === pickerTarget.index ? { ...row, [field]: media.url } : row
              )
            );
          }
        }}
      />
    </form>
  );
}
