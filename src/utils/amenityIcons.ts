import type { LucideIcon } from 'lucide-react';
import {
  BadgeCheck,
  Building2,
  Camera,
  Car,
  CheckCircle2,
  Compass,
  Droplets,
  Home,
  Landmark,
  Layers,
  Lightbulb,
  MapPin,
  Route,
  Ruler,
  ShieldCheck,
  Sparkles,
  Sun,
  Trees,
  Waves,
  Wifi,
  Zap,
} from 'lucide-react';
import {
  AMENITY_ICON_OPTIONS,
  detectAmenityIconKey,
  normalizeAmenityIconKey,
  type AmenityIconKey,
  type ExplicitAmenityIconKey,
} from '../../lib/amenityIconKeys';

export const AMENITY_ICON_COMPONENTS: Record<ExplicitAmenityIconKey, LucideIcon> = {
  route: Route,
  compass: Compass,
  trees: Trees,
  lightbulb: Lightbulb,
  droplets: Droplets,
  shield: ShieldCheck,
  building: Building2,
  badge: BadgeCheck,
  sparkles: Sparkles,
  check: CheckCircle2,
  zap: Zap,
  sun: Sun,
  waves: Waves,
  wifi: Wifi,
  car: Car,
  camera: Camera,
  landmark: Landmark,
  home: Home,
  mappin: MapPin,
  layers: Layers,
  ruler: Ruler,
};

export const AMENITY_ICON_PALETTE = AMENITY_ICON_OPTIONS.map((opt) => ({
  ...opt,
  Icon: AMENITY_ICON_COMPONENTS[opt.key],
}));

export function resolveAmenityIconComponent(
  iconKey: AmenityIconKey | string | undefined,
  label: string
): {
  Icon: LucideIcon;
  resolvedKey: ExplicitAmenityIconKey;
  isAuto: boolean;
  iconLabel: string;
} {
  const normalized = normalizeAmenityIconKey(iconKey);
  const isAuto = normalized === 'auto';
  const resolvedKey = isAuto ? detectAmenityIconKey(label) : normalized;
  const optionMeta = AMENITY_ICON_OPTIONS.find((opt) => opt.key === resolvedKey);
  return {
    Icon: AMENITY_ICON_COMPONENTS[resolvedKey] || CheckCircle2,
    resolvedKey,
    isAuto,
    iconLabel: optionMeta?.label || 'General Verified',
  };
}
