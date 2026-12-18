/**
 * International E.164 phone helpers for Indian & NRI callers (+91).
 */

export function normalizeIndianPhoneE164(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  // Convert 00 international dial prefix (e.g. 0091...) to +
  const withPlus = trimmed.startsWith('00') ? `+${trimmed.slice(2)}` : trimmed;

  if (withPlus.startsWith('+')) {
    const digits = withPlus.slice(1).replace(/\D/g, '');
    if (!digits) return null;
    return `+${digits}`;
  }

  const digits = withPlus.replace(/\D/g, '');
  if (!digits) return null;

  // 10-digit Indian mobile or STD+number without leading zero -> +91XXXXXXXXXX
  if (digits.length === 10) {
    return `+91${digits}`;
  }

  // 11-digit Indian trunk format starting with 0 -> +91XXXXXXXXXX
  if (digits.length === 11 && digits.startsWith('0')) {
    return `+91${digits.slice(1)}`;
  }

  // 12 digits already starting with 91 -> +91XXXXXXXXXX
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+${digits}`;
  }

  return digits.length < 10 ? `+91${digits}` : `+${digits}`;
}

export function buildTelHref(raw: string | null | undefined): string | null {
  const e164 = normalizeIndianPhoneE164(raw);
  return e164 ? `tel:${e164}` : null;
}

export function formatIndianPhoneDisplay(raw: string | null | undefined): string {
  const e164 = normalizeIndianPhoneE164(raw);
  if (!e164) return '';
  if (/^\+91\d{10}$/.test(e164)) {
    const subscriber = e164.slice(3);
    return `+91 ${subscriber.slice(0, 5)} ${subscriber.slice(5)}`;
  }
  return e164;
}

export function normalizeWhatsAppDigits(raw: string | null | undefined): string | null {
  const e164 = normalizeIndianPhoneE164(raw);
  return e164 ? e164.replace(/\D/g, '') : null;
}
