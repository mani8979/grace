import type { PropertyProject } from '../data/projects';

/**
 * Formats a property's full location string for clean public display.
 * Applies NFKC normalization so styled Unicode characters (e.g. mathematical bold)
 * render in the site's heading font rather than falling back to mismatched glyphs.
 */
export function formatPropertyLocation(
  property: Pick<
    Partial<PropertyProject>,
    'location' | 'corridorFilter' | 'locality' | 'city' | 'state'
  > | null | undefined
): string {
  if (!property) return 'Visakhapatnam, Andhra Pradesh';
  const raw =
    property.location ||
    property.corridorFilter ||
    [property.locality, property.city, property.state].filter(Boolean).join(', ') ||
    'Visakhapatnam, Andhra Pradesh';
  return raw.normalize('NFKC').replace(/\s+/g, ' ').trim();
}

/**
 * Formats the concise primary location / corridor name (e.g. "Bhogapuram",
 * "Sabbavaram", "Yelamanchili") highlighted above the land name.
 */
export function formatPropertyMainLocation(
  property: Pick<
    Partial<PropertyProject>,
    'corridorFilter' | 'location' | 'locality' | 'city' | 'state'
  > | null | undefined
): string {
  if (!property) return 'Visakhapatnam';
  const corridor = (property.corridorFilter || '')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim();
  if (corridor) return corridor;
  const full = formatPropertyLocation(property);
  const firstPart = full.split(',')[0]?.trim();
  return firstPart || full;
}

/**
 * Formats a property/land name cleanly for public display.
 */
export function formatPropertyTitle(
  property: Pick<Partial<PropertyProject>, 'title'> | null | undefined
): string {
  if (!property?.title) return '';
  return property.title.normalize('NFKC').replace(/\s+/g, ' ').trim();
}
