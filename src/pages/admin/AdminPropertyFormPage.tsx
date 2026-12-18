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
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { useSiteData } from '../../context/SiteDataContext';
import { MediaPickerModal } from '../../admin/components/MediaPickerModal';
import { usePageMeta } from '../../utils/usePageMeta';
import {
  isValidGoogleMapsUrl,
  parseYouTubeUrl,
} from '../../../lib/propertyMediaValidation';
import {
  AmenityIconKey,
  AmenityItemConfig,
  normalizeAmenityIconKey,
} from '../../../lib/amenityIconKeys';
import {
  AMENITY_ICON_PALETTE,
  resolveAmenityIconComponent,
} from '../../utils/amenityIcons';
import {
  AdminBadge,
  AdminLoadingState,
  AdminPageBanner,
  adminBtnPrimaryCls,
  adminBtnSecondaryCls,
  adminCardCls,
  adminInputCls,
  adminSubCardCls,
} from '../../admin/components/AdminUI';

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
  | { kind: 'hero' | 'gallery' | 'locationHighlight' }
  | { kind: 'before' | 'after'; index: number };

interface LocationHighlightFormItem {
  url: string;
  label: string;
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
  const { refreshSiteData } = useSiteData();

  usePageMeta({
    title: isEdit ? 'Edit Property | Grace SRK Admin' : 'Add New Property | Grace SRK Admin',
    description: 'Manage full property details, gallery images, approvals, and SEO settings.',
  });

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [toastPopup, setToastPopup] = useState<{
    type: 'success' | 'error';
    title: string;
    message: string;
    liveSlug?: string;
  } | null>(null);
  const [slugManual, setSlugManual] = useState(isEdit);

  const [pickerTarget, setPickerTarget] = useState<AdminMediaPickerTarget>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [uploadingLocationImgs, setUploadingLocationImgs] = useState(false);
  const [uploadingBeforeAfterKey, setUploadingBeforeAfterKey] = useState<string | null>(null);
  const [uploadingBrochure, setUploadingBrochure] = useState(false);
  const [showBrochurePreview, setShowBrochurePreview] = useState(false);
  const [brochurePreviewBlobUrl, setBrochurePreviewBlobUrl] = useState<string | null>(null);
  const [pendingGalleryPreviews, setPendingGalleryPreviews] = useState<string[]>([]);

  useEffect(() => {
    if (!toastPopup) return;
    const t = window.setTimeout(() => setToastPopup(null), 9000);
    return () => window.clearTimeout(t);
  }, [toastPopup]);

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
    regionSummary: '',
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
    offerTag: '',
    offerDetails: '',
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
    approvalAuthority: 'Details Coming Soon',
    approvalVerificationStatus: 'Details Coming Soon' as 'Details Coming Soon' | 'Verified',
    approvalNumber: '',
    approvalNote: 'Grace SRK publishes official approval details only after direct administrative verification.',
    seoTitle: '',
    seoDescription: '',
    whatsappInquiryText: '',
  });

  const [amenityItems, setAmenityItems] = useState<AmenityItemConfig[]>([]);
  const [openIconPickerIdx, setOpenIconPickerIdx] = useState<number | null>(null);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [locationHighlightImages, setLocationHighlightImages] = useState<LocationHighlightFormItem[]>([]);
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
          title: String(p.title ?? ''),
          slug: String(p.slug ?? ''),
          category: String(p.category || 'Residential Plots'),
          shortIntro: String(p.shortIntro ?? ''),
          description: String(
            p.description || (Array.isArray(p.overview) ? p.overview.join('\n\n') : '')
          ),
          location: String(p.location ?? ''),
          locality: String(p.locality ?? ''),
          city: String(p.city ?? 'Visakhapatnam'),
          state: String(p.state ?? 'Andhra Pradesh'),
          pincode: String(p.pincode ?? ''),
          latitude:
            p.mapIntegration?.latitude !== null && p.mapIntegration?.latitude !== undefined
              ? String(p.mapIntegration.latitude)
              : '',
          longitude:
            p.mapIntegration?.longitude !== null && p.mapIntegration?.longitude !== undefined
              ? String(p.mapIntegration.longitude)
              : '',
          regionSummary: String(p.mapIntegration?.regionSummary || p.location || ''),
          googleMapsEmbedUrl: String(p.mapIntegration?.googleMapsEmbedUrl ?? ''),
          googleMapsLink: String(p.mapIntegration?.googleMapsLink ?? ''),
          totalLandArea: String(p.totalLandArea ?? ''),
          totalPlots: String(p.totalPlots ?? 0),
          plotSizeOptions: String(p.plotSizeOptions || p.plotDimensionsSummary || ''),
          plotSizeTier: String(p.plotSizeTier || 'Details Coming Soon'),
          priceDisplay: String(p.priceDisplay || 'Details Coming Soon'),
          priceMin: p.priceMin !== null && p.priceMin !== undefined ? String(p.priceMin) : '',
          priceMax: p.priceMax !== null && p.priceMax !== undefined ? String(p.priceMax) : '',
          developmentStatus: String(p.developmentStatus || 'Upcoming'),
          availabilityStatus: String(p.availabilityStatus || 'Available'),
          featured: Boolean(p.featured),
          offerTag: String(p.offerTag ?? ''),
          offerDetails: String(p.offerDetails ?? ''),
          isPublished: p.isPublished !== undefined ? Boolean(p.isPublished) : true,
          isSampleConcept: Boolean(p.isSampleConcept),
          heroImage: String(p.heroImage || '/images/hero-plotted-layout.jpg'),
          heroImageCaption: String(p.heroImageCaption ?? ''),
          isIllustrativeMedia: Boolean(p.isIllustrativeMedia),
          brochureUrl: String(p.brochureUrl ?? ''),
          brochureName: String(p.brochureName ?? ''),
          brochureSizeBytes: typeof p.brochureSizeBytes === 'number' ? p.brochureSizeBytes : null,
          brochurePublicId: String(p.brochurePublicId ?? ''),
          youtubeVideoUrl: String(p.youtubeVideoUrl ?? ''),
          approvalAuthority: String(p.approvalDetails?.authority || 'Details Coming Soon'),
          approvalVerificationStatus:
            p.approvalDetails?.verificationStatus === 'Verified' ? 'Verified' : 'Details Coming Soon',
          approvalNumber: String(p.approvalDetails?.approvalNumber ?? ''),
          approvalNote: String(p.approvalDetails?.note ?? ''),
          seoTitle: String(p.seoTitle ?? ''),
          seoDescription: String(p.seoDescription ?? ''),
          whatsappInquiryText: String(p.whatsappInquiryText ?? ''),
        });
        const loadedAmenityItems: AmenityItemConfig[] =
          Array.isArray(p.amenityItems) && p.amenityItems.length > 0
            ? p.amenityItems
                .map((item: { label?: unknown; icon?: unknown }) => ({
                  label: typeof item?.label === 'string' ? item.label.trim() : '',
                  icon: normalizeAmenityIconKey(item?.icon),
                }))
                .filter((item: AmenityItemConfig) => Boolean(item.label))
            : Array.isArray(p.amenities)
            ? p.amenities
                .map((label: unknown) => ({
                  label: typeof label === 'string' ? label.trim() : '',
                  icon: 'auto' as AmenityIconKey,
                }))
                .filter((item: AmenityItemConfig) => Boolean(item.label))
            : [];
        setAmenityItems(loadedAmenityItems);
        setOpenIconPickerIdx(null);
        setGallery(Array.isArray(p.gallery) ? p.gallery : []);
        setLocationHighlightImages(
          Array.isArray(p.locationHighlightImages)
            ? p.locationHighlightImages.map(
                (img: Partial<LocationHighlightFormItem>, idx: number) => ({
                  url: img.url || '',
                  label: img.label || '',
                  order: typeof img.order === 'number' ? img.order : idx,
                })
              )
            : []
        );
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

  const handleMultiLocationImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadingLocationImgs(true);
    setError(null);
    try {
      const fd = new FormData();
      files.forEach((f) => fd.append('files', f));
      fd.append('category', 'property-gallery');
      const res = await apiRequest<{ media: Array<{ url: string; altText?: string }> }>(
        '/api/admin/media/upload',
        {
          method: 'POST',
          body: fd,
        }
      );
      const uploaded = res.media || [];
      if (uploaded.length) {
        setLocationHighlightImages((prev) => [
          ...prev,
          ...uploaded.map((m, idx) => ({
            url: m.url,
            label: m.altText || form.location || 'Location Highlight View',
            order: prev.length + idx,
          })),
        ]);
        const msg = `Uploaded ${uploaded.length} location highlight photo(s). Click "Save Property Changes" to publish.`;
        setSuccess(msg);
        setToastPopup({ type: 'success', title: 'Photos Uploaded', message: msg });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Location image upload failed.';
      setError(msg);
      setToastPopup({ type: 'error', title: 'Upload Failed', message: msg });
    } finally {
      setUploadingLocationImgs(false);
      e.target.value = '';
    }
  };

  const moveLocationHighlightImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= locationHighlightImages.length) return;
    const next = [...locationHighlightImages];
    [next[idx], next[target]] = [next[target], next[idx]];
    setLocationHighlightImages(next.map((item, orderIdx) => ({ ...item, order: orderIdx })));
  };

  const moveConnectivity = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= connectivity.length) return;
    const next = [...connectivity];
    [next[idx], next[target]] = [next[target], next[idx]];
    setConnectivity(next);
  };

  const parsedYouTube = parseYouTubeUrl(form.youtubeVideoUrl);
  const youtubeInvalid = Boolean(form.youtubeVideoUrl.trim()) && !parsedYouTube;
  const mapsLinkInvalid =
    Boolean(form.googleMapsLink.trim()) && !isValidGoogleMapsUrl(form.googleMapsLink);
  const mapsEmbedInvalid =
    Boolean(form.googleMapsEmbedUrl.trim()) && !isValidGoogleMapsUrl(form.googleMapsEmbedUrl);

  const trimStr = (val: unknown) =>
    typeof val === 'string' ? val.trim() : val === null || val === undefined ? '' : String(val).trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const failSave = (msg: string) => {
      setError(msg);
      setToastPopup({ type: 'error', title: 'Unable to Save Property', message: msg });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    try {
      if (!trimStr(form.title)) {
        failSave('Project Name is required.');
        return;
      }
      if (!trimStr(form.location)) {
        failSave('Location is required.');
        return;
      }
      if (!trimStr(form.shortIntro)) {
        failSave('Short Description is required.');
        return;
      }
      if (Number(form.totalPlots) < 0) {
        failSave('Total Number of Plots cannot be negative.');
        return;
      }
      if (
        (trimStr(form.priceMin) !== '' && Number(form.priceMin) < 0) ||
        (trimStr(form.priceMax) !== '' && Number(form.priceMax) < 0)
      ) {
        failSave('Price values cannot be negative.');
        return;
      }
      if (form.approvalVerificationStatus === 'Verified' && !trimStr(form.approvalNumber)) {
        failSave('Verified approval status requires an official permit / approval number.');
        return;
      }

      if (trimStr(form.youtubeVideoUrl) && !parseYouTubeUrl(trimStr(form.youtubeVideoUrl))) {
        failSave(
          'Only valid YouTube URLs are allowed (youtube.com/watch, youtu.be, or YouTube Shorts). Vimeo, Facebook, Instagram, and direct video files are rejected.'
        );
        return;
      }
      if (trimStr(form.googleMapsLink) && !isValidGoogleMapsUrl(trimStr(form.googleMapsLink))) {
        failSave(
          'Enter a valid Google Maps location URL (google.com/maps, maps.google.com, or maps.app.goo.gl).'
        );
        return;
      }
      if (
        trimStr(form.googleMapsEmbedUrl) &&
        !isValidGoogleMapsUrl(trimStr(form.googleMapsEmbedUrl))
      ) {
        failSave('Enter a valid Google Maps embed URL.');
        return;
      }

      const latStr = trimStr(form.latitude);
      const lngStr = trimStr(form.longitude);
      const parsedLat = latStr === '' ? null : Number(latStr);
      const parsedLng = lngStr === '' ? null : Number(lngStr);
      if (
        (parsedLat !== null && (!Number.isFinite(parsedLat) || parsedLat < -85 || parsedLat > 85)) ||
        (parsedLng !== null && (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180))
      ) {
        failSave('Enter valid Latitude (-85..85) and Longitude (-180..180) decimal coordinates.');
        return;
      }

      for (let idx = 0; idx < beforeAfterItems.length; idx++) {
        const pair = beforeAfterItems[idx];
        const hasBefore = Boolean(trimStr(pair.beforeImageUrl));
        const hasAfter = Boolean(trimStr(pair.afterImageUrl));
        if (hasBefore !== hasAfter) {
          failSave(
            `Before & After Pair #${idx + 1} requires two photos: one for Before and one for After (or clear both to leave it empty).`
          );
          return;
        }
      }

      const cleanedBeforeAfter = beforeAfterItems
        .filter((pair) => trimStr(pair.beforeImageUrl) && trimStr(pair.afterImageUrl))
        .map((pair, idx) => ({
          beforeImageUrl: trimStr(pair.beforeImageUrl),
          afterImageUrl: trimStr(pair.afterImageUrl),
          beforeLabel: trimStr(pair.beforeLabel) || 'Before Development',
          afterLabel: trimStr(pair.afterLabel) || 'After Development',
          caption: trimStr(pair.caption),
          order: idx,
        }));

      const cleanedLocationImgs = locationHighlightImages
        .filter((img) => trimStr(img.url))
        .map((img, idx) => ({
          url: trimStr(img.url),
          label: trimStr(img.label),
          order: idx,
        }));

      const cleanedAmenityItems = amenityItems
        .map((item) => ({
          label: trimStr(item.label),
          icon: normalizeAmenityIconKey(item.icon),
        }))
        .filter((item) => Boolean(item.label));

      const payload = {
        title: trimStr(form.title),
        slug: trimStr(form.slug) || makeSlug(trimStr(form.title)),
        category: form.category,
        shortIntro: trimStr(form.shortIntro),
        description: trimStr(form.description),
        location: trimStr(form.location),
        locality: trimStr(form.locality),
        city: trimStr(form.city),
        state: trimStr(form.state),
        pincode: trimStr(form.pincode),
        corridorFilter: trimStr(form.locality) || trimStr(form.location),
        mapIntegration: {
          latitude: parsedLat,
          longitude: parsedLng,
          googleMapsEmbedUrl: trimStr(form.googleMapsEmbedUrl) || null,
          googleMapsLink: trimStr(form.googleMapsLink) || null,
          regionSummary: trimStr(form.regionSummary) || trimStr(form.location),
        },
        totalLandArea: trimStr(form.totalLandArea) || 'Details Coming Soon',
        totalPlots: Number(form.totalPlots || 0),
        plotSizeOptions: trimStr(form.plotSizeOptions) || 'Details Coming Soon',
        plotSizeTier: form.plotSizeTier,
        priceDisplay: trimStr(form.priceDisplay) || 'Details Coming Soon',
        priceMin: trimStr(form.priceMin) === '' ? null : Number(form.priceMin),
        priceMax: trimStr(form.priceMax) === '' ? null : Number(form.priceMax),
        developmentStatus: form.developmentStatus,
        availabilityStatus: form.availabilityStatus,
        featured: form.featured,
        offerTag: trimStr(form.offerTag).slice(0, 60),
        offerDetails: trimStr(form.offerDetails).slice(0, 600),
        isPublished: form.isPublished,
        isSampleConcept: form.isSampleConcept,
        heroImage: trimStr(form.heroImage) || '/images/hero-plotted-layout.jpg',
        heroImageCaption: trimStr(form.heroImageCaption),
        isIllustrativeMedia: form.isIllustrativeMedia,
        brochureUrl: trimStr(form.brochureUrl) || null,
        brochureName: trimStr(form.brochureName),
        brochureSizeBytes: form.brochureSizeBytes,
        brochurePublicId: trimStr(form.brochurePublicId) || null,
        youtubeVideoUrl: trimStr(form.youtubeVideoUrl)
          ? parseYouTubeUrl(trimStr(form.youtubeVideoUrl))?.watchUrl || null
          : null,
        gallery: gallery.map((g, i) => ({
          url: trimStr(g.url),
          alt: trimStr(g.alt),
          caption: trimStr(g.caption),
          isIllustrative: Boolean(g.isIllustrative),
          order: i,
        })),
        beforeAfterComparisons: cleanedBeforeAfter,
        amenityItems: cleanedAmenityItems,
        amenities: cleanedAmenityItems.map((item) => item.label),
        infrastructureDetails: infra
          .map((i) => ({ title: trimStr(i.title), specification: trimStr(i.specification) }))
          .filter((i) => i.title && i.specification),
        locationConnectivity: connectivity
          .map((c) => ({ ...c, label: trimStr(c.label), detail: trimStr(c.detail) }))
          .filter((c) => Boolean(c.label)),
        locationHighlightImages: cleanedLocationImgs,
        approvalDetails: {
          authority: trimStr(form.approvalAuthority) || 'Details Coming Soon',
          verificationStatus: form.approvalVerificationStatus,
          approvalNumber:
            form.approvalVerificationStatus === 'Verified' ? trimStr(form.approvalNumber) : null,
          note: trimStr(form.approvalNote),
        },
        seoTitle: trimStr(form.seoTitle),
        seoDescription: trimStr(form.seoDescription),
        whatsappInquiryText: trimStr(form.whatsappInquiryText),
      };

      setSaving(true);
      try {
        if (isEdit) {
          const res = await apiRequest<{ property: { slug?: string } }>(
            `/api/admin/properties/${id}`,
            {
              method: 'PUT',
              body: JSON.stringify(payload),
            }
          );
          const savedSlug = res.property?.slug || payload.slug;
          const msg = 'Property changes saved and synced to the website.';
          setSuccess(msg);
          setToastPopup({
            type: 'success',
            title: 'Property Saved Successfully',
            message: msg,
            liveSlug: form.isPublished ? savedSlug : undefined,
          });
          void refreshSiteData(true);
        } else {
          const res = await apiRequest<{ property: { _id: string; slug?: string } }>(
            '/api/admin/properties',
            {
              method: 'POST',
              body: JSON.stringify(payload),
            }
          );
          const savedSlug = res.property?.slug || payload.slug;
          const msg = 'New property created and synced to MongoDB.';
          setSuccess(msg);
          setToastPopup({
            type: 'success',
            title: 'Property Created',
            message: msg,
            liveSlug: form.isPublished ? savedSlug : undefined,
          });
          void refreshSiteData(true);
          navigate(`/admin/properties/${res.property._id}/edit`, { replace: true });
        }
      } finally {
        setSaving(false);
      }
    } catch (err) {
      failSave(err instanceof Error ? err.message : 'Unable to save property.');
    }
  };

  if (loading) {
    return <AdminLoadingState label="Loading property editor..." />;
  }

  const canVerifyApproval = user?.role === 'Super Admin' || user?.role === 'Admin';
  const inputCls = adminInputCls;
  const feedbackBanner = error
    ? { type: 'err' as const, text: error }
    : success
      ? { type: 'ok' as const, text: success }
      : null;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6 max-w-6xl pb-12">
      <AdminPageBanner
        eyebrow={isEdit ? 'Property & Venture Editor' : 'Create New Land Development'}
        title={isEdit ? form.title || 'Edit Property Details' : 'Add New Plotted Development'}
        description={
          isEdit
            ? 'Update overview, coordinates, cover/gallery photography, Before & After transformations, amenities, PDF brochure, YouTube video, and SEO settings.'
            : 'Configure project details, coordinates, photography, amenities, and publication settings for a new Grace SRK venture.'
        }
        actions={
          <>
            <Link
              to="/admin/properties"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white/12 hover:bg-white/22 border border-white/20 text-white text-[12.5px] font-semibold rounded-xl transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>All Properties</span>
            </Link>
            {isEdit && id && (
              <Link
                to={`/admin/properties/${id}/plots`}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[12.5px] font-semibold rounded-xl transition-colors"
              >
                <Grid3X3 className="w-4 h-4 text-[#8CD6FF]" />
                <span>Manage Plots</span>
              </Link>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-[#0B2545] hover:bg-[#F4F7FB] disabled:opacity-60 text-[13px] font-semibold rounded-xl shadow-sm cursor-pointer transition-colors"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#1677C8]" />
              ) : (
                <Save className="w-4 h-4 text-[#1677C8]" />
              )}
              <span>{isEdit ? 'Save Property Changes' : 'Create Property'}</span>
            </button>
          </>
        }
      />

      {/* Quick Section Jump Navigation */}
      <div className={`${adminCardCls} p-3 flex flex-wrap items-center gap-2`}>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#708198] px-2">
          Jump to Section:
        </span>
        {[
          { href: '#section-overview', label: '01 Identity & Offers' },
          { href: '#section-location', label: '02 Location & Sizing' },
          { href: '#section-media', label: '03 Media, Before/After & Brochure' },
          { href: '#section-amenities', label: '04 Amenities, Specs & SEO' },
        ].map((sec) => (
          <a
            key={sec.href}
            href={sec.href}
            className="px-3 py-1.5 rounded-xl bg-[#F4F7FB] hover:bg-[#1677C8]/10 border border-[#E4EAF1] hover:border-[#1677C8]/40 text-[12px] font-semibold text-[#12345A] transition-colors"
          >
            {sec.label}
          </a>
        ))}
      </div>

      {feedbackBanner && (
        <div
          role={feedbackBanner.type === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-[13px] flex items-center gap-2.5 ${
            feedbackBanner.type === 'err'
              ? 'bg-[#DC4C4C]/8 border-[#DC4C4C]/30 text-[#992222]'
              : 'bg-[#16A36A]/8 border-[#16A36A]/30 text-[#172B42]'
          }`}
        >
          {feedbackBanner.type === 'err' ? (
            <AlertCircle className="w-4 h-4 shrink-0 text-[#DC4C4C]" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A36A]" />
          )}
          <span className="font-medium">{feedbackBanner.text}</span>
        </div>
      )}

      {/* 1. Core Details */}
      <section
        id="section-overview"
        className={`${adminCardCls} p-6 sm:p-7 space-y-5 scroll-mt-24`}
      >
        <div className="flex items-center gap-3 border-b border-[#E4EAF1] pb-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1677C8]/12 text-[12px] font-bold text-[#1677C8]">
            01
          </span>
          <h2 className="admin-section-heading text-lg sm:text-xl text-[#172B42]">
            Project Identity &amp; Overview
          </h2>
        </div>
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

        <div className="mt-4 rounded-2xl border border-[#E6A23C]/35 bg-[#E6A23C]/8 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#9A5E08]">
                Land Card Tag &amp; Property Offer (Optional)
              </p>
              <p className="text-[12px] text-[#708198] mt-0.5">
                Add a short highlight badge (e.g. &ldquo;Offer Land&rdquo;, &ldquo;Special Offer&rdquo;, &ldquo;Limited Plots&rdquo;) shown on land showcase cards, plus optional detailed offer copy displayed when clicked.
              </p>
            </div>
            <AdminBadge variant="warning">Optional Marketing Offer</AdminBadge>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
                Small Card Tag / Offer Badge
              </label>
              <input
                type="text"
                maxLength={60}
                value={form.offerTag}
                onChange={(e) => setForm((p) => ({ ...p, offerTag: e.target.value }))}
                placeholder="e.g. Offer Land / 10% Off"
                className={inputCls}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
                Offer Description (Shown on Land Click)
              </label>
              <input
                type="text"
                maxLength={600}
                value={form.offerDetails}
                onChange={(e) => setForm((p) => ({ ...p, offerDetails: e.target.value }))}
                placeholder="e.g. Early-bird launch offer: ₹500/Sq.Yd instant discount + free registration support."
                className={inputCls}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Location & Land Sizing */}
      <section
        id="section-location"
        className={`${adminCardCls} p-6 sm:p-7 space-y-5 scroll-mt-24`}
      >
        <div className="flex items-center gap-3 border-b border-[#E4EAF1] pb-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1677C8]/12 text-[12px] font-bold text-[#1677C8]">
            02
          </span>
          <h2 className="admin-section-heading text-lg sm:text-xl text-[#172B42]">
            Location, Area &amp; Plot Summary
          </h2>
        </div>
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

      {/* 3. Cover Image, Project Development Gallery & Before/After */}
      <section
        id="section-media"
        className={`${adminCardCls} p-6 sm:p-7 space-y-6 scroll-mt-24`}
      >
        <div className="flex items-center gap-3 border-b border-[#E4EAF1] pb-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1677C8]/12 text-[12px] font-bold text-[#1677C8]">
            03
          </span>
          <h2 className="admin-section-heading text-lg sm:text-xl text-[#172B42]">
            Property Cover, Project Development Photos &amp; Media
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 space-y-2.5">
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
          </div>

          <div className="lg:col-span-6 space-y-3 pt-1 lg:pt-7">
            <label className="block text-[12px] font-semibold text-[#1C2733]">
              Upload, Pick from Library, or Enter Cover URL
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={form.heroImage}
                onChange={(e) => setForm((p) => ({ ...p, heroImage: e.target.value }))}
                className={`${inputCls} flex-1 min-w-[180px]`}
              />
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1677C8] hover:bg-[#12345A] text-white text-[12px] font-semibold whitespace-nowrap cursor-pointer rounded-xl transition-colors">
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
                className="px-3.5 py-2 border border-[#E4EAF1] bg-white hover:border-[#1677C8] text-[#12345A] hover:bg-[#F4F7FB] text-[12px] font-semibold whitespace-nowrap cursor-pointer rounded-xl transition-colors"
              >
                <ImageIcon className="w-3.5 h-3.5 inline mr-1" />
                Library
              </button>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
                Cover Image Caption
              </label>
              <input
                type="text"
                placeholder="Cover image caption shown below hero and in Project Development"
                value={form.heroImageCaption}
                onChange={(e) => setForm((p) => ({ ...p, heroImageCaption: e.target.value }))}
                className={inputCls}
              />
            </div>
            <p className="text-[11.5px] leading-relaxed text-[#55565A]">
              This cover image appears at the top of the property page and as the first slide in Project Development &amp; View All Photos.
            </p>
          </div>
        </div>

        {/* Gallery & Project Development Photos */}
        <div className="pt-4 border-t border-[#E2E8EF] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="admin-ui-subheading text-[13px] text-[#1C2733]">
                Project Development &amp; Property Photo Gallery ({gallery.length})
              </h3>
              <p className="text-[11px] text-[#55565A]">
                Upload photos and captions displayed in the Project Development carousel and View All Photos gallery. Reorder or promote any photo to Main Cover.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#12345A] hover:bg-[#0B2545] text-white text-[12px] font-semibold cursor-pointer rounded-xl transition-colors">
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#F4F7FB] border border-[#E4EAF1] hover:border-[#1677C8] text-[#12345A] text-[12px] font-semibold cursor-pointer rounded-xl transition-colors"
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#F4F7FB] border border-[#E4EAF1] hover:border-[#1677C8] text-[#12345A] text-[12px] font-semibold cursor-pointer rounded-xl transition-colors"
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
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-red-200 text-red-700 text-[11px] font-semibold cursor-pointer rounded-lg"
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
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1677C8] hover:bg-[#12345A] text-white text-[11.5px] font-semibold cursor-pointer rounded-xl transition-colors">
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
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E4EAF1] bg-white text-[#12345A] hover:border-[#1677C8] text-[11.5px] font-semibold cursor-pointer rounded-xl"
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
                              className="px-2.5 py-1.5 border border-red-200 text-red-700 text-[11.5px] font-semibold cursor-pointer rounded-xl"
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
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#12345A] hover:bg-[#0B2545] text-white text-[12px] font-semibold rounded-xl cursor-pointer transition-colors">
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
                    className="px-3 py-2 bg-white border border-red-200 text-red-700 text-[12px] font-semibold rounded-xl cursor-pointer"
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

      {/* 4. Amenities, Infrastructure, Location Highlights & Approvals */}
      <section
        id="section-amenities"
        className={`${adminCardCls} p-6 sm:p-7 space-y-6 scroll-mt-24`}
      >
        <div className="flex items-center gap-3 border-b border-[#E4EAF1] pb-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1677C8]/12 text-[12px] font-bold text-[#1677C8]">
            04
          </span>
          <h2 className="admin-section-heading text-lg sm:text-xl text-[#172B42]">
            Amenities, Infrastructure, Location Highlights &amp; SEO
          </h2>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label className="block text-[12px] font-semibold text-[#1C2733]">
                Amenities Section Cards &amp; Icons
              </label>
              <p className="mt-0.5 text-[11px] text-[#55565A]">
                Pick any icon from the library or keep Auto Select. Changes can be edited anytime and appear immediately on the public property page.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const nextIdx = amenityItems.length;
                setAmenityItems((prev) => [...prev, { label: '', icon: 'auto' }]);
                setOpenIconPickerIdx(nextIdx);
              }}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1264A0] hover:text-[#173B70] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Amenity</span>
            </button>
          </div>

          {amenityItems.length === 0 ? (
            <div className="rounded border border-dashed border-[#D3DCE6] bg-[#F8FAFC] p-4 text-center">
              <p className="text-[12px] text-[#55565A]">
                No custom amenities added yet. Public pages will display the default layout provisions until you add amenities here.
              </p>
              <button
                type="button"
                onClick={() => {
                  setAmenityItems([{ label: '', icon: 'auto' }]);
                  setOpenIconPickerIdx(0);
                }}
                className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white border border-[#176BA0]/35 text-[#173B70] text-[12px] font-semibold hover:bg-[#DDF5FA] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add First Amenity</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {amenityItems.map((item, idx) => {
                const resolved = resolveAmenityIconComponent(item.icon, item.label);
                const ResolvedIcon = resolved.Icon;
                const autoPreview = resolveAmenityIconComponent('auto', item.label);
                const AutoPreviewIcon = autoPreview.Icon;
                const isPickerOpen = openIconPickerIdx === idx;
                return (
                  <div
                    key={idx}
                    data-testid={`amenity-row-${idx}`}
                    className="rounded-lg border border-[#E2E8EF] bg-[#FAFCFE] p-3 space-y-3"
                  >
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                      <button
                        type="button"
                        data-testid={`amenity-icon-picker-btn-${idx}`}
                        onClick={() => setOpenIconPickerIdx(isPickerOpen ? null : idx)}
                        title="Select or change amenity icon"
                        className={`shrink-0 inline-flex items-center gap-2.5 px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          isPickerOpen
                            ? 'bg-[#DDF5FA]/70 border-[#1264A0] text-[#173B70]'
                            : 'bg-white border-[#D3DCE6] hover:border-[#1264A0]/60 text-[#173B70]'
                        }`}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F5F7FA] border border-[#E2E8EF] text-[#173B70]">
                          <ResolvedIcon className="w-5 h-5 stroke-[1.75]" />
                        </span>
                        <span className="min-w-[86px]">
                          <span className="block text-[10px] font-bold uppercase tracking-wide text-[#1264A0]">
                            {resolved.isAuto ? 'Auto Icon' : 'Selected Icon'}
                          </span>
                          <span className="block text-[11px] font-medium text-[#1C2733] truncate max-w-[96px]">
                            {resolved.iconLabel}
                          </span>
                        </span>
                      </button>

                      <div className="flex-1 min-w-[200px]">
                        <input
                          type="text"
                          data-testid={`amenity-label-input-${idx}`}
                          value={item.label}
                          onChange={(e) => {
                            const val = e.target.value;
                            setAmenityItems((prev) =>
                              prev.map((row, rowIdx) =>
                                rowIdx === idx ? { ...row, label: val } : row
                              )
                            );
                          }}
                          placeholder="e.g. Completed paved internal road"
                          className={inputCls}
                        />
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setOpenIconPickerIdx(isPickerOpen ? null : idx)}
                          className="px-2.5 py-1.5 rounded border border-[#D3DCE6] bg-white text-[11px] font-semibold text-[#173B70] hover:bg-[#DDF5FA]/60 cursor-pointer"
                        >
                          {isPickerOpen ? 'Hide Icons' : 'Choose Icon'}
                        </button>
                        {!resolved.isAuto && (
                          <button
                            type="button"
                            onClick={() =>
                              setAmenityItems((prev) =>
                                prev.map((row, rowIdx) =>
                                  rowIdx === idx ? { ...row, icon: 'auto' } : row
                                )
                              )
                            }
                            title="Switch back to Auto Select"
                            className="px-2 py-1.5 rounded border border-[#1264A0]/30 bg-white text-[11px] font-semibold text-[#1264A0] hover:bg-[#DDF5FA] cursor-pointer"
                          >
                            Auto
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            setAmenityItems((prev) => {
                              const copy = [...prev];
                              const temp = copy[idx - 1];
                              copy[idx - 1] = copy[idx];
                              copy[idx] = temp;
                              return copy;
                            });
                            if (openIconPickerIdx === idx) setOpenIconPickerIdx(idx - 1);
                            else if (openIconPickerIdx === idx - 1) setOpenIconPickerIdx(idx);
                          }}
                          title="Move amenity up"
                          className="p-1.5 rounded border border-[#D3DCE6] bg-white text-[#55565A] hover:text-[#173B70] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === amenityItems.length - 1}
                          onClick={() => {
                            setAmenityItems((prev) => {
                              const copy = [...prev];
                              const temp = copy[idx + 1];
                              copy[idx + 1] = copy[idx];
                              copy[idx] = temp;
                              return copy;
                            });
                            if (openIconPickerIdx === idx) setOpenIconPickerIdx(idx + 1);
                            else if (openIconPickerIdx === idx + 1) setOpenIconPickerIdx(idx);
                          }}
                          title="Move amenity down"
                          className="p-1.5 rounded border border-[#D3DCE6] bg-white text-[#55565A] hover:text-[#173B70] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          data-testid={`amenity-delete-btn-${idx}`}
                          onClick={() => {
                            setAmenityItems((prev) => prev.filter((_, rowIdx) => rowIdx !== idx));
                            if (openIconPickerIdx === idx) setOpenIconPickerIdx(null);
                            else if (openIconPickerIdx !== null && openIconPickerIdx > idx) {
                              setOpenIconPickerIdx(openIconPickerIdx - 1);
                            }
                          }}
                          title="Remove amenity"
                          className="p-1.5 rounded border border-red-200 bg-white text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isPickerOpen && (
                      <div
                        data-testid={`amenity-icon-palette-${idx}`}
                        className="rounded-lg border border-[#D3DCE6] bg-white p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between border-b border-[#EEF2F6] pb-2">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-[#173B70]">
                            Select Icon for &ldquo;{item.label.trim() || `Amenity ${idx + 1}`}&rdquo;
                          </span>
                          <button
                            type="button"
                            onClick={() => setOpenIconPickerIdx(null)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#55565A] hover:text-[#173B70] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Done</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-11 gap-2">
                          <button
                            type="button"
                            data-testid={`amenity-icon-option-${idx}-auto`}
                            onClick={() =>
                              setAmenityItems((prev) =>
                                prev.map((row, rowIdx) =>
                                  rowIdx === idx ? { ...row, icon: 'auto' } : row
                                )
                              )
                            }
                            className={`flex flex-col items-center justify-center gap-1.5 rounded-lg border p-2 text-center transition-all cursor-pointer ${
                              item.icon === 'auto'
                                ? 'border-[#1264A0] bg-[#1264A0] text-white shadow-sm'
                                : 'border-[#E2E8EF] bg-[#F5F7FA] text-[#173B70] hover:border-[#1264A0]/50 hover:bg-[#DDF5FA]/50'
                            }`}
                          >
                            <div className="flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5" />
                              <AutoPreviewIcon className="w-4 h-4 stroke-[1.75]" />
                            </div>
                            <span className="text-[10px] font-semibold leading-tight">
                              Auto Select
                            </span>
                          </button>

                          {AMENITY_ICON_PALETTE.map((option) => {
                            const OptionIcon = option.Icon;
                            const isSelected = item.icon === option.key;
                            return (
                              <button
                                key={option.key}
                                type="button"
                                data-testid={`amenity-icon-option-${idx}-${option.key}`}
                                onClick={() =>
                                  setAmenityItems((prev) =>
                                    prev.map((row, rowIdx) =>
                                      rowIdx === idx ? { ...row, icon: option.key } : row
                                    )
                                  )
                                }
                                title={option.label}
                                className={`flex flex-col items-center justify-center gap-1.5 rounded-lg border p-2 text-center transition-all cursor-pointer ${
                                  isSelected
                                    ? 'border-[#1264A0] bg-[#1264A0] text-white shadow-sm'
                                    : 'border-[#E2E8EF] bg-white text-[#173B70] hover:border-[#1264A0]/50 hover:bg-[#DDF5FA]/40'
                                }`}
                              >
                                <OptionIcon className="w-5 h-5 stroke-[1.75]" />
                                <span className="text-[10px] font-medium leading-tight truncate w-full">
                                  {option.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Infrastructure */}
        <div className="space-y-2 pt-2 border-t border-[#E2E8EF]">
          <div className="flex items-center justify-between">
            <label className="text-[12px] font-semibold text-[#1C2733]">
              Engineering &amp; Site Specifications
            </label>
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
                placeholder="Item Title (e.g. Internal Road Finish)"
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

        {/* Location Highlights & Regional Corridor Photos */}
        <div className="pt-4 border-t border-[#E2E8EF] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="admin-ui-subheading text-[13px] text-[#1C2733]">
                Location Highlights &amp; Corridor Visuals ({connectivity.length} highlights ·{' '}
                {locationHighlightImages.length} photos)
              </h3>
              <p className="text-[11px] text-[#55565A]">
                Edit the Project Location Highlights bullets, corridor summary, and upload custom Location Highlight photos.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setConnectivity([...connectivity, { label: '', detail: '', verified: true }])
              }
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1264A0] cursor-pointer hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Location Highlight</span>
            </button>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
              Corridor / Map Anchor Summary Text
            </label>
            <input
              type="text"
              value={form.regionSummary}
              onChange={(e) => setForm((p) => ({ ...p, regionSummary: e.target.value }))}
              placeholder="e.g. Visakhapatnam Suburban Development Corridor"
              className={inputCls}
            />
          </div>

          <div className="space-y-2.5">
            {connectivity.map((row, idx) => (
              <div
                key={`connectivity-${idx}`}
                className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-[#F7F9FB] border border-[#E2E8EF] p-2.5 rounded"
              >
                <input
                  type="text"
                  placeholder="Highlight Title (e.g. Primary Market)"
                  value={row.label}
                  onChange={(e) => {
                    const next = [...connectivity];
                    next[idx] = { ...next[idx], label: e.target.value };
                    setConnectivity(next);
                  }}
                  className={`${inputCls} md:col-span-4`}
                />
                <input
                  type="text"
                  placeholder="Supporting Detail (optional)"
                  value={row.detail}
                  onChange={(e) => {
                    const next = [...connectivity];
                    next[idx] = { ...next[idx], detail: e.target.value };
                    setConnectivity(next);
                  }}
                  className={`${inputCls} md:col-span-6`}
                />
                <div className="flex justify-end gap-1 md:col-span-2">
                  <button
                    type="button"
                    title="Move Up"
                    disabled={idx === 0}
                    onClick={() => moveConnectivity(idx, -1)}
                    className="p-1.5 bg-white border border-[#E2E8EF] cursor-pointer disabled:opacity-40"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Move Down"
                    disabled={idx === connectivity.length - 1}
                    onClick={() => moveConnectivity(idx, 1)}
                    className="p-1.5 bg-white border border-[#E2E8EF] cursor-pointer disabled:opacity-40"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Remove Highlight"
                    onClick={() => setConnectivity(connectivity.filter((_, i) => i !== idx))}
                    className="p-1.5 bg-white border border-[#E2E8EF] text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Location Highlights Photo Grid Upload */}
          <div className="bg-[#F5F7FA] border border-[#E2E8EF] p-4 rounded-lg space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[12.5px] font-semibold text-[#1C2733]">
                  Location Highlights Visual Grid Photos ({locationHighlightImages.length})
                </p>
                <p className="text-[11px] text-[#55565A]">
                  Upload photos shown on the right-hand visual grid in Location Highlights (leave empty to show default Vizag corridor grid).
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#12345A] hover:bg-[#0B2545] text-white text-[12px] font-semibold cursor-pointer rounded-xl transition-colors">
                  {uploadingLocationImgs ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{uploadingLocationImgs ? 'Uploading...' : 'Upload Location Photos'}</span>
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={handleMultiLocationImageUpload}
                    disabled={uploadingLocationImgs}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setPickerTarget({ kind: 'locationHighlight' })}
                  className="inline-flex items-center gap-1 px-3.5 py-2 bg-white border border-[#E4EAF1] hover:border-[#1677C8] text-[#12345A] text-[12px] font-semibold cursor-pointer rounded-xl"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add from Library</span>
                </button>
              </div>
            </div>

            {locationHighlightImages.length > 0 && (
              <div className="space-y-2">
                {locationHighlightImages.map((img, i) => (
                  <div
                    key={`${img.url}-${i}`}
                    className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-2.5 bg-white border border-[#E2E8EF] rounded"
                  >
                    <div className="md:col-span-2 w-24 md:w-full h-14 overflow-hidden rounded border border-[#E2E8EF]">
                      <img src={img.url} alt={img.label || 'Location view'} className="w-full h-full object-cover" />
                    </div>
                    <input
                      type="text"
                      value={img.label}
                      placeholder="Tile caption (e.g. Coastal Corridor View)"
                      onChange={(e) => {
                        const next = [...locationHighlightImages];
                        next[i] = { ...next[i], label: e.target.value };
                        setLocationHighlightImages(next);
                      }}
                      className={`${inputCls} md:col-span-8`}
                    />
                    <div className="flex justify-end gap-1 md:col-span-2">
                      <button
                        type="button"
                        title="Move Up"
                        disabled={i === 0}
                        onClick={() => moveLocationHighlightImage(i, -1)}
                        className="p-1.5 bg-white border border-[#E2E8EF] cursor-pointer disabled:opacity-40"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Move Down"
                        disabled={i === locationHighlightImages.length - 1}
                        onClick={() => moveLocationHighlightImage(i, 1)}
                        className="p-1.5 bg-white border border-[#E2E8EF] cursor-pointer disabled:opacity-40"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Remove Photo"
                        onClick={() =>
                          setLocationHighlightImages(
                            locationHighlightImages.filter((_, idx) => idx !== i)
                          )
                        }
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
        </div>

        {/* Verified Approval Box */}
        <div className={`${adminSubCardCls} border-l-4 border-l-[#32A5E8] space-y-3`}>
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#12345A]">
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

      {/* Sticky Bottom Action Bar */}
      <div className="sticky bottom-3 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4EAF1] bg-white/95 backdrop-blur-md px-5 py-3.5 shadow-[0_18px_38px_-16px_rgba(11,37,69,0.35)]">
        <div className="text-[12.5px] text-[#708198]">
          {form.title ? (
            <>
              Editing <strong className="text-[#172B42]">{form.title}</strong>
            </>
          ) : (
            'Complete property fields and save changes to MongoDB.'
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isEdit && form.slug && (
            <a
              href={`/properties/${encodeURIComponent(form.slug)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`${adminBtnSecondaryCls} py-2`}
            >
              <span>Preview Live Page</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button type="submit" disabled={saving} className={adminBtnPrimaryCls}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>
              {saving
                ? 'Saving Property...'
                : isEdit
                  ? 'Save Property Changes'
                  : 'Create Property'}
            </span>
          </button>
        </div>
      </div>

      {/* Prominent Save / Error Popup Toast */}
      {toastPopup && (
        <div
          role={toastPopup.type === 'error' ? 'alert' : 'status'}
          className={`fixed top-20 right-5 z-[70] max-w-md rounded-2xl border p-4 shadow-2xl backdrop-blur-md transition-all ${
            toastPopup.type === 'success'
              ? 'border-[#16A36A]/45 bg-white text-[#172B42]'
              : 'border-[#DC4C4C]/45 bg-white text-[#992222]'
          }`}
        >
          <div className="flex items-start gap-3">
            {toastPopup.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 text-[#16A36A] mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 text-[#DC4C4C] mt-0.5" />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-[13.5px] font-bold">{toastPopup.title}</p>
              <p className="text-[12.5px] leading-snug opacity-90">{toastPopup.message}</p>
              {toastPopup.liveSlug && (
                <div className="pt-1">
                  <a
                    href={`/properties/${encodeURIComponent(toastPopup.liveSlug)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1677C8] hover:underline"
                  >
                    <span>Open Property Page</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToastPopup(null)}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 hover:bg-[#F4F7FB] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <MediaPickerModal
        open={Boolean(pickerTarget)}
        onClose={() => setPickerTarget(null)}
        multiple={
          pickerTarget?.kind === 'gallery' || pickerTarget?.kind === 'locationHighlight'
        }
        defaultCategory={
          pickerTarget?.kind === 'gallery' ||
          pickerTarget?.kind === 'locationHighlight' ||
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
          } else if (pickerTarget?.kind === 'locationHighlight') {
            setLocationHighlightImages((prev) => [
              ...prev,
              ...items.map((media, idx) => ({
                url: media.url,
                label: media.altText || form.location || 'Location Highlight View',
                order: prev.length + idx,
              })),
            ]);
          }
        }}
        onSelect={(media) => {
          if (!pickerTarget) return;
          if (pickerTarget.kind === 'hero') {
            setForm((p) => ({ ...p, heroImage: media.url }));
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
          } else if (pickerTarget.kind === 'locationHighlight') {
            setLocationHighlightImages((prev) => [
              ...prev,
              {
                url: media.url,
                label: media.altText || form.location || 'Location Highlight View',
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
