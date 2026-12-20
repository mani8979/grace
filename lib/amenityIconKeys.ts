export const AMENITY_ICON_OPTIONS = [
  { key: 'route', label: 'CC / Avenue Roads' },
  { key: 'badge', label: 'Approvals & Registration' },
  { key: 'security_guard', label: '24x7 Security' },
  { key: 'lightbulb', label: 'Designer Street Light' },
  { key: 'entrance_gate', label: 'Entrance Gate / Arch' },
  { key: 'trees', label: 'Parks & Gardens' },
  { key: 'waves', label: 'Rain Water Harvesting' },
  { key: 'gym', label: 'Space for GYM' },
  { key: 'droplets', label: 'Drainage System' },
  { key: 'water_supply', label: 'Water Supply Tap' },
  { key: 'compound_wall', label: 'Compound Wall' },
  { key: 'shield', label: 'Security Shield' },
  { key: 'compass', label: '100% Vaasthu / Survey' },
  { key: 'check', label: 'Clear Title / Verified' },
  { key: 'building', label: 'Clubhouse / Complex' },
  { key: 'sparkles', label: 'Lifestyle & Amenities' },
  { key: 'zap', label: 'Electricity / Power' },
  { key: 'sun', label: 'Solar / Daylight' },
  { key: 'wifi', label: 'Fiber / Connectivity' },
  { key: 'car', label: 'Parking / Access Drive' },
  { key: 'camera', label: 'CCTV Surveillance' },
  { key: 'landmark', label: 'Civic Infrastructure' },
  { key: 'home', label: 'Residential Community' },
  { key: 'mappin', label: 'Corridor Location' },
  { key: 'layers', label: 'Plot Demarcation / Grid' },
  { key: 'ruler', label: 'Measurements & Layout' },
] as const;

export type ExplicitAmenityIconKey = (typeof AMENITY_ICON_OPTIONS)[number]['key'];
export type AmenityIconKey = 'auto' | ExplicitAmenityIconKey;

export interface AmenityItemConfig {
  label: string;
  icon: AmenityIconKey;
  imageUrl?: string;
}

const VALID_EXPLICIT_SET = new Set<string>(AMENITY_ICON_OPTIONS.map((opt) => opt.key));

export function normalizeAmenityIconKey(raw: unknown): AmenityIconKey {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'auto' || !s) return 'auto';
  return VALID_EXPLICIT_SET.has(s) ? (s as ExplicitAmenityIconKey) : 'auto';
}

export function detectAmenityIconKey(label: string): ExplicitAmenityIconKey {
  const lower = String(label || '').toLowerCase();
  if (/gate|portal|entrance|arch|guarded\s*comm/.test(lower)) return 'entrance_gate';
  if (/gym|fitness|workout|exercise|dumbbell|health\s*club/.test(lower)) return 'gym';
  if (/cctv|surveill|camera/.test(lower)) return 'camera';
  if (/24\s*x\s*7|security|guard|watchman/.test(lower)) return 'security_guard';
  if (/compound\s*wall|boundary\s*wall|precast\s*wall|wall|fenc|perimeter/.test(lower)) {
    return 'compound_wall';
  }
  if (/shield|secur|protect/.test(lower)) return 'shield';
  if (/vaasth?u|vastu|survey|demarc|corner|orient/.test(lower)) return 'compass';
  if (
    /road|avenue\s*road|cc\s*road|black\s*top|blacktop|footpath|walkway|kerb|track|jog|street\s*layout/.test(
      lower
    )
  ) {
    return 'route';
  }
  if (/light|street\s*lamp|lamp|lantern/.test(lower)) return 'lightbulb';
  if (/rain|harvest|lake|pond/.test(lower)) return 'waves';
  if (/water\s*supply|tap|drinking\s*water|overhead\s*tank|sump|pipeline|plumb/.test(lower)) {
    return 'water_supply';
  }
  if (/drain|storm|sewage|culvert|gutter|water/.test(lower)) return 'droplets';
  if (/park|garden|green|tree|avenue\s*plant|plantation|landscape|play|open[\s-]space/.test(lower)) {
    return 'trees';
  }
  if (/approv|hmda|vmrda|muda|dtcp|rera|spot\s*reg|registr/.test(lower)) return 'badge';
  if (/clear\s*title|title/.test(lower)) return 'check';
  if (/wifi|fiber|broadband|internet/.test(lower)) return 'wifi';
  if (/parking|car\b|ev\b|charg/.test(lower)) return 'car';
  if (/solar/.test(lower)) return 'sun';
  if (/power|electric|transformer|substation/.test(lower)) return 'zap';
  if (/club\s*house|clubhouse|building|complex/.test(lower)) return 'building';
  if (/community|recreation|wellness|hall/.test(lower)) return 'sparkles';
  return 'check';
}
