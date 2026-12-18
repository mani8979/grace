export interface SortablePlotOfferLike {
  isArchived?: boolean;
  availabilityStatus?: string;
  offerTag?: string | null;
  offerDetails?: string | null;
}

export interface SortablePropertyLike {
  offerTag?: string | null;
  offerDetails?: string | null;
  hasOffer?: boolean;
  displayOrder?: number | null;
  featured?: boolean;
  createdAt?: Date | string | number | null;
  plots?: SortablePlotOfferLike[];
}

export function hasPropertyOrPlotOffer(
  property: SortablePropertyLike,
  explicitHasOffer?: boolean
): boolean {
  if (typeof explicitHasOffer === 'boolean') return explicitHasOffer;
  if (property.hasOffer === true) return true;
  if ((property.offerTag || '').trim() || (property.offerDetails || '').trim()) {
    return true;
  }
  if (Array.isArray(property.plots)) {
    return property.plots.some(
      (pl) =>
        !pl?.isArchived &&
        pl?.availabilityStatus !== 'Blocked' &&
        Boolean((pl?.offerTag || '').trim() || (pl?.offerDetails || '').trim())
    );
  }
  return false;
}

export function normalizeDisplayOrder(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = typeof val === 'number' ? val : Number(String(val).trim());
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n);
  return rounded >= 1 ? Math.min(99999, rounded) : null;
}

function getCreatedAtMs(val: SortablePropertyLike['createdAt']): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'string' && val.trim()) {
    const ms = Date.parse(val);
    if (Number.isFinite(ms)) return ms;
  }
  return 0;
}

/**
 * Canonical website display sort:
 * 1. Properties with an active land offer or plot offer appear FIRST.
 * 2. Within offer properties and within normal properties, explicit displayOrder (1, 2, ...) ascends.
 * 3. Properties without an explicit displayOrder follow featured properties, oldest createdAt first.
 */
export function sortPropertiesOfferFirst<T extends SortablePropertyLike>(
  items: readonly T[],
  resolveHasOffer?: (item: T) => boolean
): T[] {
  return items
    .map((item, index) => ({
      item,
      index,
      offer: resolveHasOffer ? resolveHasOffer(item) : hasPropertyOrPlotOffer(item),
      order: normalizeDisplayOrder(item.displayOrder) ?? Number.MAX_SAFE_INTEGER,
      featured: Boolean(item.featured),
      createdMs: getCreatedAtMs(item.createdAt),
    }))
    .sort((a, b) => {
      if (a.offer !== b.offer) return a.offer ? -1 : 1;
      if (a.order !== b.order) return a.order - b.order;
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      if (a.createdMs !== b.createdMs) return a.createdMs - b.createdMs;
      return a.index - b.index;
    })
    .map((entry) => entry.item);
}
