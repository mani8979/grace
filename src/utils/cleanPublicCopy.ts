/**
 * Sanitizes internal/editorial metadata strings strictly for public display.
 * MongoDB Atlas records and the Admin Dashboard remain completely untouched.
 */

const INTERNAL_PARAGRAPH_RE =
  /editable\s+(portfolio\s+record|sample\s+layout)|admin\s+dashboard|sample\s+development\s+concept|siteconfig\.ts/i;

const RAW_UPLOAD_FILENAME_RE =
  /^(?:whatsapp[\s._-]*image|img[\s._-]*\d+|screenshot|screen[\s._-]*shot|dscn?\d+|pxl[\s._-]?\d+|mvimg[\s._-]?\d+|photo[\s._-]?\d+|image(?:\s*\(\d+\))?|untitled|pasted[\s._-]image)/i;

const FILE_EXT_RE = /\.(?:jpe?g|png|webp|avif|gif|heic)$/i;

export function isRawUploadFilename(raw?: string | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  const withoutExt = trimmed.replace(FILE_EXT_RE, '').trim();
  if (FILE_EXT_RE.test(trimmed) && !/\s/.test(withoutExt)) return true;
  if (RAW_UPLOAD_FILENAME_RE.test(withoutExt)) return true;
  if (/\b20\d{2}[-.\s]\d{2}[-.\s]\d{2}\s+at\s+\d{1,2}[.:]\d{2}/i.test(withoutExt)) {
    return true;
  }
  return false;
}

export function cleanPublicCaption(raw?: string | null): string {
  if (!raw) return '';
  if (isRawUploadFilename(raw)) return '';
  let text = raw
    .replace(/^\s*illustrative\s+(visual|photography)\s*[:·—–-]\s*/i, '')
    .replace(/^\s*representative\s+/i, '')
    .replace(/\s+concept\s*$/i, '')
    .trim();
  if (!text || isRawUploadFilename(text)) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function cleanPublicText(raw?: string | null): string {
  if (!raw) return '';
  const text = raw
    .replace(/\s*\([^)]*(configurable|pending\s+confirmation|pending\s+update|editable\s+in)[^)]*\)/gi, '')
    .replace(/\s*Details\s+Coming\s+Soon\s*[—–-]\s*([^.]*)\s+pending\s+confirmation\.?/gi, '')
    .replace(/[^.]*once\s+supplied\s+by\s+grace\s+srk[^.]*\.?/gi, '')
    .replace(/^\s*Details\s+Coming\s+Soon\s*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return text;
}

export function cleanPublicPrice(raw?: string | null): string {
  if (!raw) return '';
  if (/coming\s*soon|pending|tbd|not\s*specified|n\/a/i.test(raw)) return '';
  return raw.trim();
}

export function cleanPublicOverview(paragraphs: string[]): string[] {
  return paragraphs
    .map((p) => cleanPublicText(p))
    .filter((p) => p.length > 0 && !INTERNAL_PARAGRAPH_RE.test(p));
}

export function isPlaceholderPlotRow(plotNo?: string | null): boolean {
  return !plotNo || /^\s*(pending\s*release|tbd|coming\s*soon)\s*$/i.test(plotNo);
}
