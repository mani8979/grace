export const AMENITY_ICON_OPTIONS = [
  { key: 'route', label: 'Roads & Avenues' },
  { key: 'compass', label: 'Boundary / Survey' },
  { key: 'trees', label: 'Park & Greenery' },
  { key: 'lightbulb', label: 'Street Lighting' },
  { key: 'droplets', label: 'Water & Drainage' },
  { key: 'shield', label: 'Security & Gate Wall' },
  { key: 'building', label: 'Entrance Arch / Clubhouse' },
  { key: 'badge', label: 'VMRDA / DTCP Approval' },
  { key: 'sparkles', label: 'Lifestyle & Amenities' },
  { key: 'check', label: 'General Verified' },
  { key: 'zap', label: 'Electricity / Underground Power' },
  { key: 'sun', label: 'Solar / Daylight' },
  { key: 'waves', label: 'Rainwater / Water Body' },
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
}

const VALID_EXPLICIT_SET = new Set<string>(AMENITY_ICON_OPTIONS.map((opt) => opt.key));

export function normalizeAmenityIconKey(raw: unknown): AmenityIconKey {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'auto' || !s) return 'auto';
  return VALID_EXPLICIT_SET.has(s) ? (s as ExplicitAmenityIconKey) : 'auto';
}

export function detectAmenityIconKey(label: string): ExplicitAmenityIconKey {
  const lower = String(label || '').toLowerCase();
  if (/gate|portal|entrance|arch|club/.test(lower)) return 'building';
  if (/cctv|surveill|camera/.test(lower)) return 'camera';
  if (/secur|guard|compound|wall|fenc/.test(lower)) return 'shield';
  if (/vaasth?u|survey|demarc|corner|orient/.test(lower)) return 'compass';
  if (/perimeter/.test(lower)) return 'shield';
  if (/wifi|fiber|broadband|internet/.test(lower)) return 'wifi';
  if (/park.*car|parking|ev|charg/.test(lower)) return 'car';
  if (/park|green|tree|avenue\s*plant|plantation|landscape|garden|play/.test(lower)) return 'trees';
  if (/road|avenue|cc |concrete|black\s*top|footpath|walkway|kerb|track|jog/.test(lower)) return 'route';
  if (/solar/.test(lower)) return 'sun';
  if (/power|electric|transformer|substation/.test(lower)) return 'zap';
  if (/light|street|lamp/.test(lower)) return 'lightbulb';
  if (/rain|harvest|lake|pond/.test(lower)) return 'waves';
  if (/water|drain|storm|sump|overhead|sewage/.test(lower)) return 'droplets';
  if (/approv|vmrda|muda|dtcp|rera|clear|title|spot\s*reg|registr/.test(lower)) return 'badge';
  if (/community|recreation|wellness|hall|gym|fit/.test(lower)) return 'sparkles';
  return 'check';
}
