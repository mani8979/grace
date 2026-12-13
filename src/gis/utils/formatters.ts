import { PLOT_STATUS_META, StatusMetaItem } from '../mapConfig';

export function formatINR(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || amount === '') return 'Price on Request';
  const num = Number(amount);
  if (!Number.isFinite(num)) return 'Price on Request';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatINRCompact(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || amount === '') return 'Price on Request';
  const num = Number(amount);
  if (!Number.isFinite(num)) return 'Price on Request';
  if (num >= 10000000) {
    return `₹${(num / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
  }
  if (num >= 100000) {
    return `₹${(num / 100000).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')} L`;
  }
  return formatINR(num);
}

export function formatAreaSqYards(
  area: number | string | null | undefined,
  unit: string = 'sq. yd.'
): string {
  const num = Number(area);
  if (!Number.isFinite(num) || num <= 0) return 'Details Coming Soon';
  const suffix = unit === 'sq. ft.' ? 'Sq. Ft.' : 'Sq. Yards';
  return `${num.toLocaleString('en-IN')} ${suffix}`;
}

export function formatPricePerSqYard(
  price: number | null | undefined,
  area: number | null | undefined
): string {
  const p = Number(price);
  const a = Number(area);
  if (!Number.isFinite(p) || !Number.isFinite(a) || p <= 0 || a <= 0) return 'On Request';
  return `${formatINR(Math.round(p / a))}/sq.yd`;
}

export function getStatusMeta(status: string | null | undefined): StatusMetaItem {
  const normalized = String(status || 'available').toLowerCase().trim();
  return PLOT_STATUS_META[normalized] || PLOT_STATUS_META.available;
}

export function formatDistanceFeetAndMeters(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 ft (0 m)';
  const feet = meters / 0.3048;
  return `${feet.toFixed(1)} ft (${meters.toFixed(1)} m)`;
}

export function formatAreaSqYardsFromSqMeters(sqMeters: number): string {
  if (!Number.isFinite(sqMeters) || sqMeters <= 0) return '0 Sq. Yards';
  const sqYards = sqMeters / 0.83612736;
  const sqFeet = sqMeters / 0.09290304;
  return `${sqYards.toFixed(1)} Sq. Yards (${Math.round(sqFeet).toLocaleString('en-IN')} Sq. Ft)`;
}
