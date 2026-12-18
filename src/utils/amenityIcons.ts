import type { ComponentType } from 'react';
import {
  Building2,
  Camera,
  Car,
  CheckCircle2,
  Compass,
  Home,
  Landmark,
  Layers,
  MapPin,
  Ruler,
  ShieldCheck,
  Sparkles,
  Sun,
  Wifi,
  Zap,
} from 'lucide-react';
import {
  ApprovalSealSvg,
  CompoundWallSvg,
  DrainageSystemSvg,
  EntranceGateSvg,
  GymDumbbellSvg,
  ParkGardenSvg,
  RainWaterDropletSvg,
  RoadAvenueSvg,
  SecurityGuardSvg,
  StreetLightSvg,
  WaterTapSvg,
} from '../components/AmenityCustomIcons';
import {
  AMENITY_ICON_OPTIONS,
  detectAmenityIconKey,
  normalizeAmenityIconKey,
  type AmenityIconKey,
  type ExplicitAmenityIconKey,
} from '../../lib/amenityIconKeys';

export type AmenityIconComponent = ComponentType<{ className?: string }>;

export const AMENITY_ICON_COMPONENTS: Record<ExplicitAmenityIconKey, AmenityIconComponent> = {
  route: RoadAvenueSvg,
  badge: ApprovalSealSvg,
  security_guard: SecurityGuardSvg,
  lightbulb: StreetLightSvg,
  entrance_gate: EntranceGateSvg,
  trees: ParkGardenSvg,
  waves: RainWaterDropletSvg,
  gym: GymDumbbellSvg,
  droplets: DrainageSystemSvg,
  water_supply: WaterTapSvg,
  compound_wall: CompoundWallSvg,
  shield: ShieldCheck,
  compass: Compass,
  check: CheckCircle2,
  building: Building2,
  sparkles: Sparkles,
  zap: Zap,
  sun: Sun,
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
  Icon: AmenityIconComponent;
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
